import { fmtMB } from '../utils/format.js';

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const AUDIO_ACCEPT = 'audio/*,.mp3,.m4a,.aac,.wav,.ogg,.flac';
const AUDIO_EXT = /\.(mp3|m4a|aac|wav|ogg|oga|flac)$/i;
export const MAX_AUDIO_BYTES = 50 * 1024 * 1024;

export function validateImage(file) {
  if (!file) return '파일을 선택해 주세요.';
  if (!IMAGE_TYPES.includes(file.type)) return 'JPG, PNG, WEBP, GIF 이미지만 올릴 수 있어요.';
  if (file.size > MAX_IMAGE_BYTES) return `이미지는 10MB 이하만 올릴 수 있어요. (선택한 파일: ${fmtMB(file.size)})`;
  return null;
}

export function validateAudio(file) {
  if (!file) return '파일을 선택해 주세요.';
  if (!(file.type.startsWith('audio/') || AUDIO_EXT.test(file.name))) return 'MP3, M4A, WAV, OGG, FLAC 음악 파일만 올릴 수 있어요.';
  if (file.size > MAX_AUDIO_BYTES) return `음악 파일은 50MB 이하만 올릴 수 있어요. (선택한 파일: ${fmtMB(file.size)})`;
  return null;
}

// 가운데 장면(배경): 이미지 또는 짧은 영상. 커버와 따로 저장된다.
export const SCENE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v';
const VIDEO_EXT = /\.(mp4|webm|mov|m4v)$/i;
export const MAX_SCENE_BYTES = 60 * 1024 * 1024;
export const isVideoFile = file => file.type.startsWith('video/') || VIDEO_EXT.test(file.name || '');

export function validateScene(file) {
  if (!file) return '파일을 선택해 주세요.';
  if (isVideoFile(file)) {
    if (file.size > MAX_SCENE_BYTES) return `영상은 60MB 이하만 올릴 수 있어요. (선택한 파일: ${fmtMB(file.size)})`;
    return null;
  }
  return validateImage(file);
}

// 큰 이미지는 저장 전에 적당한 크기로 줄인다 (긴 변 1600px).
const MAX_SIDE = 1600;
export async function prepareImage(file) {
  if (file.type === 'image/gif') return file; // 움직이는 GIF는 그대로
  let bmp;
  try { bmp = await createImageBitmap(file); }
  catch { throw new Error('이미지를 읽을 수 없어요. 다른 파일을 선택해 주세요.'); }
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  if (scale === 1 && file.size <= 1.5 * 1024 * 1024) { bmp.close?.(); return file; }
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close?.();
  const type = file.type === 'image/png' || file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
  const blob = await new Promise(r => canvas.toBlob(r, type, 0.9));
  return blob || file;
}
