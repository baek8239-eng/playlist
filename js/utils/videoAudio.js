// 영상 저장에 넣을 소리를 준비한다.
//  - MP3 파일 / MP3 주소: 파일을 직접 디코딩해서 조용히(스피커로 내보내지 않고) 녹음용 소리 트랙을 만든다.
//  - YouTube: 브라우저 보안상 사이트가 소리를 직접 꺼낼 수 없어서,
//    "탭 공유"(getDisplayMedia)로 이 탭에서 나는 소리를 녹음한다. 공유 창에서 '탭 오디오 공유'를 켜야 한다.
// mode: 초(숫자) 또는 'full'(곡 전체)
// 결과: { track, seconds(실제 녹음 길이), start(), stop() } 또는 null(소리 없이 저장)
import { parseSource } from '../player/sources.js';
import { resolveMedia } from '../store/mediaStore.js';
import { player } from '../player/playerStore.js';

const FADE = 0.35; // 시작·끝을 살짝 페이드해서 반복 재생 때 '툭' 끊기지 않게

// 지금 이 앨범을 듣고 있었다면 그 위치부터, 아니면 처음부터
function startOffset(album, duration, length) {
  const s = player.state;
  let t = s.album?.id === album.id ? s.time || 0 : 0;
  if (duration && t + length > duration) t = Math.max(0, duration - length);
  return t;
}

async function fileAudio(album, src, mode) {
  const url = src.ref ? await resolveMedia(src.ref) : src.url;
  if (!url) throw new Error('음악 파일을 찾을 수 없어요.');
  let data;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    data = await res.arrayBuffer();
  } catch {
    // 다른 사이트의 MP3 주소는 그 사이트가 허용하지 않으면 읽을 수 없다
    throw new Error('이 음악 주소는 다른 사이트 파일이라 소리를 가져올 수 없어요. MP3 파일을 직접 올리면 소리도 함께 저장돼요.');
  }
  const ctx = new AudioContext();
  await ctx.resume().catch(() => {});
  const buffer = await ctx.decodeAudioData(data);
  const dest = ctx.createMediaStreamDestination();
  const gain = ctx.createGain();
  gain.connect(dest);
  const full = mode === 'full';
  const length = full ? buffer.duration : Math.min(mode, buffer.duration);
  const offset = full ? 0 : startOffset(album, buffer.duration, length);
  let node = null;

  return {
    track: dest.stream.getAudioTracks()[0],
    seconds: length,
    start() {
      node = ctx.createBufferSource();
      node.buffer = buffer;
      node.connect(gain);
      const t0 = ctx.currentTime;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(1, t0 + FADE);
      gain.gain.setValueAtTime(1, t0 + length - FADE);
      gain.gain.linearRampToValueAtTime(0, t0 + length);
      node.start(t0, offset);
    },
    stop() {
      try { node?.stop(); } catch { /* 이미 멈춤 */ }
      ctx.close().catch(() => {});
    },
  };
}

// 재생이 실제로 시작될 때까지 기다린다 (최대 8초)
function waitPlaying() {
  return new Promise(resolve => {
    if (player.state.status === 'playing') return resolve(true);
    const timer = setTimeout(() => { off(); resolve(false); }, 8000);
    const off = player.subscribe(s => {
      if (s.status === 'playing') { clearTimeout(timer); off(); resolve(true); }
      if (s.status === 'error') { clearTimeout(timer); off(); resolve(false); }
    });
  });
}

// 곡 길이를 알게 될 때까지 잠깐 기다린다 (최대 4초)
async function waitDuration() {
  for (let i = 0; i < 40 && !(player.state.duration > 0); i++) await new Promise(r => setTimeout(r, 100));
  return player.state.duration || 0;
}

async function tabAudio(album, mode) {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    throw new Error('이 브라우저는 탭 소리 녹음을 지원하지 않아요. 크롬이나 엣지에서 시도해 주세요.');
  }
  let stream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: { suppressLocalAudioPlayback: false },
      preferCurrentTab: true,
      selfBrowserSurface: 'include',
      systemAudio: 'exclude',
    });
  } catch {
    throw new Error('탭 공유를 취소해서 소리 없이 저장했어요.');
  }
  stream.getVideoTracks().forEach(t => t.stop()); // 화면은 필요 없고 소리만 쓴다
  const track = stream.getAudioTracks()[0];
  if (!track) throw new Error("'탭 오디오 공유'가 꺼져 있어서 소리 없이 저장했어요.");

  // 이 앨범 노래가 재생 중이 아니면 틀어 준다
  if (player.state.album?.id !== album.id) player.playAlbum(album);
  else if (player.state.status !== 'playing' && player.state.status !== 'loading') player.toggle();
  if (!(await waitPlaying())) {
    track.stop();
    throw new Error('노래를 재생하지 못해서 소리 없이 저장했어요.');
  }
  // 곡 전체면 처음부터, 정해진 길이면 남은 시간이 모자랄 때 앞으로 당긴다
  const duration = await waitDuration();
  let seconds = mode === 'full' ? duration || 30 : mode;
  if (mode === 'full') player.seek(0);
  else if (duration) {
    seconds = Math.min(seconds, duration);
    if (player.state.time + seconds > duration) player.seek(Math.max(0, duration - seconds));
  }
  return { track, seconds, start() {}, stop() { track.stop(); } };
}

// 앨범 노래의 종류를 알려 준다: 'file' | 'youtube' | null
export function audioKind(album) {
  const src = parseSource(album.tracks?.[0]?.musicUrl);
  if (src.kind === 'audio') return 'file';
  if (src.kind === 'youtube') return 'youtube';
  return null;
}

// 소리 없이 저장할 때 '곡 전체' 길이: 듣고 있던 곡이면 그 길이, 모르면 null
export function knownDuration(album) {
  const s = player.state;
  return s.album?.id === album.id && s.duration > 0 ? s.duration : null;
}

export async function prepareVideoAudio(album, mode) {
  const src = parseSource(album.tracks?.[0]?.musicUrl);
  if (src.kind === 'audio') return fileAudio(album, src, mode);
  if (src.kind === 'youtube') return tabAudio(album, mode);
  return null;
}
