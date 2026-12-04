// 앨범 화면(커버 배경 + 반쯤 걸친 유리 CD)을 영상 파일로 만든다.
// 화면에 보이는 모습을 캔버스에 다시 그려서 MediaRecorder로 녹화한다.
//  - 비율은 기기와 상관없이 항상 화면과 같은 1.42 : 1 (1420 × 1000)
//  - 길이는 고를 수 있고, CD가 정확히 몇 바퀴 돌고 끝나서 반복 재생해도 이어진다
//  - 소리: audio(videoAudio.js 가 만든 소리 트랙)를 주면 함께 녹음한다
import { resolveMediaWithType } from '../store/mediaStore.js';
import { clampDiscX, slideDir, fadeStops } from './discLayout.js';

export const VIDEO_W = 1420;
export const VIDEO_H = 1000;
const FPS = 30;
const TURN_SEC = 5.5;          // 화면의 CD 회전 속도와 같게
let TURNS = 2;
let TOTAL = Math.round(TURN_SEC * TURNS * FPS);
export const VIDEO_SECONDS = 11;

// 화면 CSS와 같은 배치 (--dh: 0.9). CD 가로 위치는 앨범의 discX, 재생 중처럼 안쪽으로 10% 빠져나온 모습
const D = VIDEO_H * 0.9;
const R = D / 2;
const CY = VIDEO_H / 2;
let CX = D * 0.1;
let DISC_X = 0;

function pickType(withAudio = false) {
  const types = withAudio
    ? ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/mp4', 'video/webm']
    : ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  return types.find(t => window.MediaRecorder?.isTypeSupported?.(t)) || '';
}

export function canRecordVideo() {
  return !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream && pickType());
}

async function loadSource(value) {
  if (!value) return null;
  const info = await resolveMediaWithType(value).catch(() => null);
  if (!info?.url) return null;
  if (info.type.startsWith('video/')) {
    const v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.crossOrigin = 'anonymous';
    v.src = info.url;
    await new Promise((res, rej) => {
      v.addEventListener('loadeddata', res, { once: true });
      v.addEventListener('error', rej, { once: true });
    });
    await v.play().catch(() => {});
    return { el: v, w: v.videoWidth, h: v.videoHeight, video: true };
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = info.url;
  await img.decode();
  return { el: img, w: img.naturalWidth, h: img.naturalHeight, video: false };
}

// object-fit: cover 로 (x, y, w, h) 칸에 그린다
function drawCover(ctx, src, x, y, w, h) {
  const s = Math.max(w / src.w, h / src.h);
  const dw = src.w * s, dh = src.h * s;
  ctx.drawImage(src.el, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function canvas(w = VIDEO_W, h = VIDEO_H) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// 움직이지 않는 부분(바탕·배경·그림자·렌즈·홈·테두리)은 한 번만 그린다
function paintStatic(cover, colors) {
  const c = canvas();
  const ctx = c.getContext('2d');

  // 왼쪽이 비칠 때 보이는 바탕 (앨범 색을 옅게)
  const base = ctx.createLinearGradient(0, 0, VIDEO_W, 0);
  base.addColorStop(0, colors.disc1);
  base.addColorStop(1, colors.disc2);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, VIDEO_W, VIDEO_H);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillRect(0, 0, VIDEO_W, VIDEO_H);

  // 커버 배경: CD가 걸치는 왼쪽은 살짝 투명
  if (cover) {
    const bg = canvas();
    const b = bg.getContext('2d');
    drawCover(b, cover, 0, 0, VIDEO_W, VIDEO_H);
    b.globalCompositeOperation = 'destination-in';
    // CD 위치를 중심으로 투명 → 불투명 (화면의 --fade 와 같은 값)
    const stops = fadeStops(DISC_X);
    const x0 = Math.min(0, stops[0][0]), x1 = Math.max(1, stops[stops.length - 1][0]);
    const m = b.createLinearGradient(x0 * VIDEO_W, 0, x1 * VIDEO_W, 0);
    for (const [p, a] of stops) m.addColorStop((p - x0) / (x1 - x0), `rgba(0,0,0,${a})`);
    b.fillStyle = m;
    b.fillRect(0, 0, VIDEO_W, VIDEO_H);
    ctx.drawImage(bg, 0, 0);
  }

  // CD 아래 그림자
  ctx.save();
  ctx.filter = 'blur(14px)';
  ctx.fillStyle = 'rgba(8,12,22,0.42)';
  ctx.beginPath();
  ctx.ellipse(CX + D * 0.035, CY + D * 0.03, D * 0.49, D * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 렌즈: CD 원 안에 커버를 가우시안 블러로
  ctx.save();
  ctx.beginPath();
  ctx.arc(CX, CY, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(0, 0, VIDEO_W, VIDEO_H);
  if (cover) {
    ctx.globalAlpha = 0.8;
    ctx.filter = 'blur(22px) brightness(1.08)';
    drawCover(ctx, cover, -40, -40, VIDEO_W + 80, VIDEO_H + 80);
    ctx.filter = 'none';
    ctx.globalAlpha = 1;
  }
  // 홈(동심원)
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1.6;
  for (let r = R * 0.4; r < R; r += 6) { ctx.beginPath(); ctx.arc(CX, CY, r, 0, Math.PI * 2); ctx.stroke(); }
  // 안쪽 빛
  const glow = ctx.createRadialGradient(CX, CY, R * 0.82, CX, CY, R);
  glow.addColorStop(0, 'rgba(255,255,255,0)');
  glow.addColorStop(1, 'rgba(255,255,255,0.22)');
  ctx.fillStyle = glow;
  ctx.fillRect(CX - R, CY - R, D, D);
  ctx.restore();
  return c;
}

// 회전하지 않는 빛 반사 (CSS .cd__shine 과 같은 모양)
function paintShine() {
  const c = canvas();
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.beginPath();
  ctx.arc(CX, CY, R, 0, Math.PI * 2);
  ctx.arc(CX, CY, R * 0.424, 0, Math.PI * 2, true);
  ctx.clip('evenodd');
  const g = ctx.createConicGradient((215 - 90) * Math.PI / 180, CX, CY);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.06, 'rgba(255,255,255,0)');
  g.addColorStop(0.11, 'rgba(255,255,255,.7)');
  g.addColorStop(0.18, 'rgba(255,255,255,0)');
  g.addColorStop(0.52, 'rgba(255,255,255,0)');
  g.addColorStop(0.58, 'rgba(255,255,255,.45)');
  g.addColorStop(0.66, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(CX - R, CY - R, D, D);
  const r2 = ctx.createRadialGradient(CX - R * 0.4, CY - R * 0.5, 0, CX - R * 0.4, CY - R * 0.5, R * 0.9);
  r2.addColorStop(0, 'rgba(255,255,255,.35)');
  r2.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = r2;
  ctx.fillRect(CX - R, CY - R, D, D);
  ctx.restore();
  return c;
}

function paintFrame(ctx, k, layers, discSrc, colors) {
  const angle = (k / TOTAL) * TURNS * Math.PI * 2;
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(layers.base, 0, 0);

  // 돌아가는 결 (원뿔 그라디언트)
  ctx.save();
  ctx.beginPath();
  ctx.arc(CX, CY, R, 0, Math.PI * 2);
  ctx.clip();
  const g = ctx.createConicGradient((20 - 90) * Math.PI / 180 + angle, CX, CY);
  [[0, .26], [.14, .06], [.26, .32], [.40, .08], [.55, .16], [.70, .30], [.84, .06], [1, .26]]
    .forEach(([at, a]) => g.addColorStop(at, `rgba(255,255,255,${a})`));
  ctx.fillStyle = g;
  ctx.fillRect(CX - R, CY - R, D, D);
  ctx.restore();

  // 테두리
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(CX, CY, R - 1.2, 0, Math.PI * 2); ctx.stroke();

  // 가운데 라벨 (함께 회전, 살짝 흐림)
  const LR = R * 0.38;
  ctx.save();
  ctx.beginPath();
  ctx.arc(CX, CY, LR, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = colors.tone;
  ctx.fillRect(CX - LR, CY - LR, LR * 2, LR * 2);
  if (discSrc) {
    ctx.translate(CX, CY);
    ctx.rotate(angle);
    ctx.filter = 'blur(6px)';
    const S = LR * 2 * 1.12;
    drawCover(ctx, discSrc, -S / 2, -S / 2, S, S);
    ctx.filter = 'none';
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(CX, CY, LR, 0, Math.PI * 2); ctx.stroke();

  // 허브 + 구멍
  const HR = R * 0.12;
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.beginPath(); ctx.arc(CX, CY, HR, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath(); ctx.arc(CX, CY, R * 0.04, 0, Math.PI * 2); ctx.stroke();

  // 반사광
  ctx.globalAlpha = 0.7;
  ctx.globalCompositeOperation = 'screen';
  ctx.drawImage(layers.shine, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

// album: 앨범 데이터, colors: { disc1, disc2, tone } (화면의 CSS 변수 값)
// audio: { track, start(), stop() } | null  — 있으면 소리도 함께 녹음
// onProgress(0~1) 로 진행률을 알려 준다. 결과: { blob, ext }
export async function recordScreenVideo({ album, colors, seconds = VIDEO_SECONDS, audio = null, onProgress }) {
  const type = pickType(!!audio);
  if (!type) throw new Error('이 브라우저는 영상 저장을 지원하지 않아요. 크롬이나 엣지에서 시도해 주세요.');

  // 길이에 맞춰 바퀴 수를 정하고, 회전 속도를 아주 조금 조정해 딱 맞게 끝낸다
  seconds = Math.max(1, seconds);
  TURNS = Math.max(1, Math.round(seconds / TURN_SEC));
  TOTAL = Math.max(1, Math.round(seconds * FPS));
  DISC_X = clampDiscX(album.discX);
  CX = DISC_X * VIDEO_W + slideDir(DISC_X) * D * 0.1;

  const [cover, discSrc] = await Promise.all([
    loadSource(album.coverImage).catch(() => null),
    loadSource(album.discImage || album.coverImage).catch(() => null),
  ]);
  const layers = { base: paintStatic(cover, colors), shine: paintShine() };

  const out = canvas();
  const ctx = out.getContext('2d');
  paintFrame(ctx, 0, layers, discSrc, colors);

  const stream = out.captureStream(0);
  const track = stream.getVideoTracks()[0];
  if (audio?.track) stream.addTrack(audio.track);
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: seconds <= 15 ? 8_000_000 : seconds <= 60 ? 5_000_000 : 3_500_000, audioBitsPerSecond: 192_000 });
  const chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const done = new Promise(res => { rec.onstop = res; });
  rec.start();
  audio?.start();

  // 프레임마다 정확한 각도로 그려서 한 장씩 넘긴다 (실제 시간 속도로 녹화됨)
  const t0 = performance.now();
  for (let k = 0; k < TOTAL; k++) {
    paintFrame(ctx, k, layers, discSrc, colors);
    track.requestFrame?.();
    onProgress?.(k / TOTAL);
    const wait = t0 + ((k + 1) * 1000) / FPS - performance.now();
    await new Promise(r => setTimeout(r, Math.max(0, wait)));
  }
  rec.stop();
  await done;
  track.stop();
  audio?.stop();
  if (discSrc?.video) discSrc.el.pause();
  if (cover?.video) cover.el.pause();
  onProgress?.(1);

  const mime = type.split(';')[0];
  return { blob: new Blob(chunks, { type: mime }), ext: mime === 'video/mp4' ? 'mp4' : 'webm' };
}
