// 전역 플레이어 상태 (앨범당 1곡). 페이지가 바뀌어도 이 모듈은 살아 있으므로 음악이 끊기지 않는다.
// 컴포넌트는 player.subscribe(fn)으로 변화를 받는다. fn(state, type)
//   type: 'track'(앨범 변경) | 'status'(재생 상태) | 'time'(재생 위치) | 'mode'(반복)
import { AudioEngine, YouTubeEngine } from './engines.js';
import { parseSource } from './sources.js';
import { resolveMedia } from '../store/mediaStore.js';
import { getAlbum } from '../store/albumRepository.js';

const SESSION_KEY = 'dear-music:session';

const state = {
  album: null,
  status: 'idle',   // idle | loading | playing | paused | error
  error: null,
  repeat: false,
  time: 0,
  duration: 0,
};

let active = null;
let loaded = false;
let token = 0;
const listeners = new Set();

function emit(type) {
  for (const fn of listeners) {
    try { fn(state, type); } catch (e) { console.error(e); }
  }
  if (type !== 'time') updateMediaSession();
}

const handlers = {
  playing() { state.status = 'playing'; state.error = null; emit('status'); },
  paused() { if (state.status === 'error') return; state.status = 'paused'; emit('status'); },
  loading() { if (state.status === 'playing' || state.status === 'loading') { state.status = 'loading'; emit('status'); } },
  ended() { onEnded(); },
  error(msg) { fail(msg); },
};

const audio = new AudioEngine(handlers);
const yt = new YouTubeEngine(handlers, () => document.getElementById('yt-host'));

function fail(msg) {
  state.status = 'error';
  state.error = msg;
  emit('status');
}

function stopEngines() {
  audio.stop();
  yt.stop();
  active = null;
  loaded = false;
}

async function start() {
  const my = ++token;
  stopEngines();
  Object.assign(state, { status: 'loading', error: null, time: 0, duration: 0 });
  emit('status');
  emit('time');

  const src = parseSource(state.album.tracks[0]?.musicUrl);
  if (src.kind === 'youtube') {
    active = yt; loaded = true;
    yt.load(src.id);
  } else if (src.kind === 'audio') {
    let url = src.url;
    if (src.ref) {
      url = await resolveMedia(src.ref);
      if (my !== token) return;
      if (!url) return fail('저장된 음악 파일을 찾을 수 없어요. 앨범을 수정해 파일을 다시 올려 주세요.');
    }
    active = audio; loaded = true;
    audio.load(url);
  } else {
    fail(src.reason || '재생할 수 없는 음악 링크예요.');
  }
}

function onEnded() {
  if (state.repeat && active) {
    active.seek(0);
    active.play();
    return;
  }
  state.status = 'paused';
  state.time = 0;
  emit('status');
  emit('time');
}

setInterval(() => {
  if (!active || !loaded) return;
  const t = active.time(), d = active.duration();
  if (Math.abs(t - state.time) > 0.05 || d !== state.duration) {
    state.time = t;
    state.duration = d;
    emit('time');
  }
}, 250);

function saveSession() {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ albumId: state.album?.id || null, repeat: state.repeat }));
  } catch { /* storage full */ }
}

function updateMediaSession() {
  if (!('mediaSession' in navigator)) return;
  const a = state.album, t = a?.tracks[0];
  navigator.mediaSession.metadata = t
    ? new MediaMetadata({ title: t.title, artist: t.artist || a.characterName, album: a.albumTitle })
    : null;
  navigator.mediaSession.playbackState = state.status === 'playing' ? 'playing' : (t ? 'paused' : 'none');
}

export const player = {
  state,

  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  get track() { return state.album?.tracks[0] || null; },
  isCurrent(albumId) { return state.album?.id === albumId; },
  get isPlaying() { return state.status === 'playing' || state.status === 'loading'; },

  playAlbum(album) {
    if (!album?.tracks?.length) return;
    if (state.album?.id === album.id) return this.toggle();
    state.album = album;
    saveSession();
    emit('track');
    start();
  },

  toggle() {
    if (!state.album) return;
    if (this.isPlaying) {
      active?.pause();
      state.status = 'paused';
      emit('status');
      return;
    }
    if (!loaded || state.status === 'error') start();
    else active.play();
  },

  seek(t) {
    if (!loaded || !active) return;
    active.seek(t);
    state.time = t;
    emit('time');
  },

  toggleRepeat() {
    state.repeat = !state.repeat;
    saveSession();
    emit('mode');
  },

  // 앨범이 수정되었을 때
  refreshAlbum(album) {
    if (state.album?.id !== album.id) return;
    const changed = album.tracks[0]?.musicUrl !== state.album.tracks[0]?.musicUrl;
    state.album = album;
    if (changed) {
      token++;
      stopEngines();
      Object.assign(state, { status: 'paused', time: 0, duration: 0, error: null });
    }
    saveSession();
    emit('track');
  },

  // 앨범이 삭제되었을 때
  removeAlbum(albumId) {
    if (state.album?.id !== albumId) return;
    token++;
    stopEngines();
    Object.assign(state, { album: null, status: 'idle', error: null, time: 0, duration: 0 });
    saveSession();
    emit('track');
  },

  // 새로고침 후 마지막 앨범을 일시정지 상태로 복원
  async restore() {
    let s;
    try { s = JSON.parse(localStorage.getItem(SESSION_KEY)) || {}; } catch { s = {}; }
    state.repeat = !!s.repeat;
    emit('mode');
    if (!s.albumId || state.album) return;
    const album = await getAlbum(s.albumId).catch(() => null);
    if (!album?.tracks.length || state.album) return;
    state.album = album;
    state.status = 'paused';
    emit('track');
  },
};

if ('mediaSession' in navigator) {
  const set = (action, fn) => { try { navigator.mediaSession.setActionHandler(action, fn); } catch { /* unsupported */ } };
  set('play', () => !player.isPlaying && player.toggle());
  set('pause', () => player.isPlaying && player.toggle());
}
