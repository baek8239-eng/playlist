// 미디어 저장소
// 앨범 데이터에는 파일 자체가 아니라 "참조 문자열"만 저장한다.
//   "media:<id>"  → 이 브라우저의 IndexedDB에 저장된 파일(Blob)
//   "https://..." → 외부 주소 (나중에 서버/클라우드 업로드로 바꾸면 이 형태가 된다)
// 저장 방식을 바꿀 때는 이 파일의 saveMedia / resolveMedia / deleteMedia만 교체하면 된다.
import { idb } from './db.js';
import { uid } from '../utils/format.js';

const PREFIX = 'media:';
const urlCache = new Map();       // ref -> objectURL
const blobUrls = new WeakMap();   // 아직 저장 전인 Blob -> objectURL (미리보기용)

export const isMediaRef = ref => typeof ref === 'string' && ref.startsWith(PREFIX);

export async function saveMedia(blob) {
  const id = uid();
  await idb.put('media', {
    id, blob,
    type: blob.type,
    size: blob.size,
    name: blob.name || '',
    createdAt: Date.now(),
  });
  return PREFIX + id;
}

export async function resolveMedia(ref) {
  if (!ref) return null;
  if (!isMediaRef(ref)) return ref;
  if (urlCache.has(ref)) return urlCache.get(ref);
  const rec = await idb.get('media', ref.slice(PREFIX.length));
  if (!rec) return null;
  const url = URL.createObjectURL(rec.blob);
  urlCache.set(ref, url);
  return url;
}

// 저장된 참조 또는 저장 전 Blob 모두 표시용 URL로 바꿔준다.
export async function resolveImage(value) {
  if (value instanceof Blob) {
    let url = blobUrls.get(value);
    if (!url) { url = URL.createObjectURL(value); blobUrls.set(value, url); }
    return url;
  }
  return resolveMedia(value);
}

// 표시용 URL과 파일 종류(MIME)를 함께. 이미지/영상 중 무엇으로 그릴지 정할 때 쓴다.
export async function resolveMediaWithType(value) {
  if (!value) return null;
  if (value instanceof Blob) return { url: await resolveImage(value), type: value.type || '' };
  if (!isMediaRef(value)) {
    const type = /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(value) ? 'video/mp4' : 'image/*';
    return { url: value, type };
  }
  const rec = await idb.get('media', value.slice(PREFIX.length));
  if (!rec) return null;
  return { url: await resolveMedia(value), type: rec.type || '' };
}

// 저장된 파일(Blob) 자체를 꺼낸다. 파일로 내려받을 때 쓴다.
export async function getMediaBlob(ref) {
  if (!isMediaRef(ref)) return null;
  const rec = await idb.get('media', ref.slice(PREFIX.length));
  return rec ? { blob: rec.blob, name: rec.name, type: rec.type } : null;
}

export async function getMediaInfo(ref) {
  if (!isMediaRef(ref)) return null;
  const rec = await idb.get('media', ref.slice(PREFIX.length));
  return rec ? { name: rec.name, size: rec.size, type: rec.type } : null;
}

export async function deleteMedia(ref) {
  if (!isMediaRef(ref)) return;
  await idb.delete('media', ref.slice(PREFIX.length));
  const url = urlCache.get(ref);
  if (url) { URL.revokeObjectURL(url); urlCache.delete(ref); }
}
