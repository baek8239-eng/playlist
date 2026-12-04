// 여러 페이지에서 함께 쓰는 동작
import { deleteAlbum } from './store/albumRepository.js';
import { player } from './player/playerStore.js';
import { confirmModal } from './components/ConfirmModal.js';
import { toast } from './utils/toast.js';

const safeName = s => (s || 'album').replace(/[\\/:*?"<>|]+/g, '').trim().slice(0, 60) || 'album';

// 앨범 화면(커버 배경 + 도는 CD)을 영상 파일로 저장한다.
// screenEl: 화면 요소 (CD 색을 그대로 가져오기 위해), btn: 진행률을 보여 줄 버튼
export async function downloadScreenVideo(album, screenEl, btn) {
  if (btn?.dataset.busy) return;
  const label = btn?.querySelector(".text-btn__label");
  const prevText = label?.textContent;
  try {
    const { recordScreenVideo, canRecordVideo } = await import("./utils/screenVideo.js");
    if (!canRecordVideo()) { toast("이 브라우저는 영상 저장을 지원하지 않아요. 크롬이나 엣지에서 시도해 주세요.", "error"); return; }
    if (btn) { btn.dataset.busy = "1"; btn.setAttribute("aria-busy", "true"); }
    const cs = getComputedStyle(screenEl);
    const v = n => cs.getPropertyValue(n).trim();
    const colors = { disc1: v("--disc-1") || "#dce5ef", disc2: v("--disc-2") || "#e8e5e0", tone: v("--tone") || "#a9bdd2" };
    toast("영상을 만들고 있어요. 10초쯤 걸려요.");
    const { blob, ext } = await recordScreenVideo({
      album, colors,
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
    toast("영상을 저장했어요.");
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
