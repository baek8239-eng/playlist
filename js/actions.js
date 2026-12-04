// 여러 페이지에서 함께 쓰는 동작
import { deleteAlbum } from './store/albumRepository.js';
import { player } from './player/playerStore.js';
import { confirmModal, choiceModal } from './components/ConfirmModal.js';
import { toast } from './utils/toast.js';

const LENGTHS = [
  { label: '11초', value: 11 },
  { label: '30초', value: 30 },
  { label: '1분', value: 60 },
  { label: '곡 전체', value: 'full' },
];
function lengthText(s) {
  s = Math.round(s);
  if (s < 60) return `${s}초`;
  return `${Math.floor(s / 60)}분${s % 60 ? ` ${s % 60}초` : ''}`;
}

const safeName = s => (s || 'album').replace(/[\\/:*?"<>|]+/g, '').trim().slice(0, 60) || 'album';

// 앨범 화면(커버 배경 + 도는 CD)을 영상 파일로 저장한다.
// screenEl: 화면 요소 (CD 색을 그대로 가져오기 위해), btn: 진행률을 보여 줄 버튼
export async function downloadScreenVideo(album, screenEl, btn) {
  if (btn?.dataset.busy) return;
  const label = btn?.querySelector(".text-btn__label");
  const prevText = label?.textContent;
  try {
    const [{ recordScreenVideo, canRecordVideo }, { prepareVideoAudio, audioKind, knownDuration }] =
      await Promise.all([import("./utils/screenVideo.js"), import("./utils/videoAudio.js")]);
    if (!canRecordVideo()) { toast("이 브라우저는 영상 저장을 지원하지 않아요. 크롬이나 엣지에서 시도해 주세요.", "error"); return; }

    // 영상 길이 고르기
    const mode = await choiceModal({
      title: "영상 길이를 골라 주세요",
      message: "영상은 실제 시간만큼 녹화돼요. 만드는 동안 이 탭을 열어 두세요.",
      options: LENGTHS,
    });
    if (mode == null) return;

    // YouTube 노래는 탭 소리를 녹음해야 해서 먼저 안내한다
    if (audioKind(album) === "youtube") {
      const when = mode === "full" ? "노래가 처음부터 끝까지 재생되며 녹음돼요." : `노래가 지금 위치부터 ${lengthText(mode)} 동안 녹음돼요.`;
      const ok = await confirmModal({
        title: "소리도 함께 저장할까요?",
        message: `YouTube 소리는 브라우저의 탭 공유로 녹음해요. 다음 창에서 '이 탭'을 고르고 '탭 오디오도 공유'를 켠 뒤 공유를 눌러 주세요. ${when}`,
        confirmLabel: "소리와 함께 저장", cancelLabel: "소리 없이 저장",
      });
      if (!ok) album = { ...album, tracks: [] }; // 소리 없이
    }
    if (btn) { btn.dataset.busy = "1"; btn.setAttribute("aria-busy", "true"); }
    const cs = getComputedStyle(screenEl);
    const v = n => cs.getPropertyValue(n).trim();
    const colors = { disc1: v("--disc-1") || "#dce5ef", disc2: v("--disc-2") || "#e8e5e0", tone: v("--tone") || "#a9bdd2" };
    // 소리 준비 (실패하면 소리 없이 계속)
    let audio = null, audioNote = "";
    try { audio = await prepareVideoAudio(album, mode); }
    catch (err) { audioNote = err.message; }

    // 실제 길이: 소리가 있으면 소리 길이, 없으면 고른 길이 (곡 전체인데 길이를 모르면 30초)
    let seconds = audio?.seconds;
    if (!seconds) {
      seconds = mode === "full" ? knownDuration(album) : mode;
      if (!seconds) { seconds = 30; audioNote ||= "곡 길이를 알 수 없어서 30초로 저장했어요."; }
    }

    toast(`${audio ? "소리와 함께 영상을" : "영상을"} 만들고 있어요. ${lengthText(seconds)}쯤 걸려요.`);
    const { blob, ext } = await recordScreenVideo({
      album, colors, audio, seconds,
      onProgress: p => { if (label) label.textContent = `영상 만드는 중 ${Math.round(p * 100)}%`; },
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${safeName(album.albumTitle)}.${ext}`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    if (audioNote) toast(audioNote, "error");
    else toast(audio ? "소리와 함께 영상을 저장했어요." : "영상을 저장했어요.");
  } catch (e) {
    console.error(e);
    toast(e?.message?.includes("브라우저") ? e.message : "영상을 저장하지 못했어요.", "error");
  } finally {
    if (btn) { delete btn.dataset.busy; btn.removeAttribute("aria-busy"); }
    if (label) label.textContent = prevText;
  }
}

export async function confirmAndDeleteAlbum(album) {
  const ok = await confirmModal({
    title: `'${album.albumTitle}' 앨범을 지울까요?`,
    message: '커버 이미지와 노래 정보, 올려 둔 음악 파일이 모두 지워지며 되돌릴 수 없어요.',
    confirmLabel: '지우기', danger: true,
  });
  if (!ok) return false;
  try {
    player.removeAlbum(album.id);
    await deleteAlbum(album.id);
    toast('앨범을 지웠어요.');
    return true;
  } catch (e) {
    console.error(e);
    toast('지우지 못했어요. 다시 시도해 주세요.', 'error');
    return false;
  }
}
