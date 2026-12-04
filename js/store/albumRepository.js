// 앨범 저장소 (현재: IndexedDB). 서버로 옮길 때는 이 파일의 함수들을 API 호출로 바꾸면 된다.
//
// Album { id, characterName, albumTitle, description, coverImage, discImage, discX, palette, favorite, tracks, createdAt, updatedAt }
//   discX     : 앨범 화면에서 CD 중심의 가로 위치 (0~1, 0 = 왼쪽 가장자리). 앨범 화면에서 CD를 끌어 정한다.
//   coverImage: 앨범 커버. 앨범 화면에서는 그대로 배경으로 깔린다.
//   discImage : CD 가운데(라벨)에 들어가는 이미지(또는 짧은 영상). 커버와 따로 저장되며, 없으면 커버를 쓴다.
// Track { id, title, artist, musicUrl, order }   ← 앨범당 1곡
//   coverImage / musicUrl(업로드한 파일)은 mediaStore의 참조 문자열("media:<id>")
//   palette 는 커버 이미지에서 뽑은 대표 색 목록 (#rrggbb[])
import { idb } from './db.js';
import { saveMedia, deleteMedia, isMediaRef, resolveMedia } from './mediaStore.js';
import { extractPalette } from '../utils/palette.js';
import { uid } from '../utils/format.js';

export const MAX_TRACKS = 1;

// 이전 버전의 scene(가운데 장면) 필드는 CD 안쪽 이미지로 옮겨 읽는다.
function normalize(album) {
  if (album && album.scene !== undefined) {
    if (!album.discImage && album.scene) album.discImage = album.scene;
    delete album.scene;
  }
  return album;
}

export async function listAlbums() {
  const all = (await idb.getAll('albums')).map(normalize);
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getAlbum(id) {
  return normalize(await idb.get('albums', id)) || null;
}

function mediaRefs(album) {
  // t.image 는 이전 버전(곡별 이미지) 데이터 정리용
  return [album.coverImage, album.discImage, album.scene, ...album.tracks.flatMap(t => [t.image, t.musicUrl])].filter(isMediaRef);
}

// 색 정보가 없는 앨범이면 커버에서 뽑아 저장해 둔다.
export async function ensurePalette(album) {
  if (!album || album.palette?.length || !album.coverImage) return album;
  try {
    const url = await resolveMedia(album.coverImage);
    album.palette = url ? await extractPalette(url) : null;
    if (album.palette) await idb.put('albums', album);
  } catch (e) { console.warn('palette', e); }
  return album;
}

// draft: { id?, characterName, albumTitle, description, coverImage(ref|Blob|null), discImage(ref|Blob|null), palette, song: { id?, title, artist, musicUrl, musicFile } }
export async function saveAlbum(draft) {
  const prev = draft.id ? await getAlbum(draft.id) : null;
  const created = [];
  const commit = async value => {
    if (value instanceof Blob) {
      const ref = await saveMedia(value);
      created.push(ref);
      return ref;
    }
    return value || null;
  };

  try {
    const now = Date.now();
    const s = draft.song;
    const album = {
      id: prev?.id || uid(),
      characterName: draft.characterName.trim(),
      albumTitle: draft.albumTitle.trim(),
      description: (draft.description || '').trim(),
      coverImage: await commit(draft.coverImage),
      discImage: await commit(draft.discImage),
      palette: draft.coverImage ? (draft.palette || null) : null,
      favorite: !!prev?.favorite,
      discX: prev?.discX ?? 0,
      tracks: [{
        id: s.id || uid(),
        title: s.title.trim(),
        artist: (s.artist || '').trim(),
        musicUrl: s.musicFile ? await commit(s.musicFile) : (s.musicUrl || '').trim(),
        order: 0,
      }],
      createdAt: prev?.createdAt || now,
      updatedAt: now,
    };
    await idb.put('albums', album);

    if (prev) {
      const keep = new Set(mediaRefs(album));
      await Promise.all(mediaRefs(prev).filter(r => !keep.has(r)).map(deleteMedia));
    }
    return album;
  } catch (err) {
    await Promise.all(created.map(deleteMedia)).catch(() => {});
    throw err;
  }
}

// 하트(좋아요) 표시만 바꾼다.
export async function setFavorite(id, on) {
  const album = await getAlbum(id);
  if (!album) return null;
  album.favorite = !!on;
  await idb.put("albums", album);
  return album;
}

// CD 위치만 바꾼다 (앨범 화면에서 CD를 끌어 놓을 때).
export async function setDiscX(id, x) {
  const album = await getAlbum(id);
  if (!album) return null;
  album.discX = Math.min(1, Math.max(0, +x || 0));
  await idb.put('albums', album);
  return album;
}

export async function deleteAlbum(id) {
  const album = await getAlbum(id);
  if (!album) return;
  await idb.delete('albums', id);
  await Promise.all(mediaRefs(album).map(deleteMedia));
}
