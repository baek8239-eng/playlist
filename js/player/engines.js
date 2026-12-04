// 재생 엔진: 실제 소리를 내는 부분. 상태 관리(playerStore)와 분리되어 있다.
// 두 엔진은 같은 모양의 인터페이스를 가진다: load / play / pause / stop / seek / time / duration
// handlers: { playing, paused, loading, ended, error(message) }

export class AudioEngine {
  constructor(handlers) {
    this.h = handlers;
    this.active = false;
    const a = (this.el = new Audio());
    a.preload = 'auto';
    a.addEventListener('playing', () => this.active && this.h.playing());
    a.addEventListener('pause', () => this.active && !a.ended && this.h.paused());
    a.addEventListener('waiting', () => this.active && this.h.loading());
    a.addEventListener('ended', () => this.active && this.h.ended());
    a.addEventListener('error', () => {
      if (!this.active || !a.getAttribute('src')) return;
      const code = a.error?.code;
      this.h.error(code === 2
        ? '음악 파일을 내려받지 못했어요. 인터넷 연결이나 주소를 확인해 주세요.'
        : '음악 파일을 찾을 수 없거나 재생할 수 없는 형식이에요.');
    });
  }
  load(url) { this.active = true; this.el.src = url; this.play(); }
  play() {
    this.el.play()?.catch(e => {
      if (!this.active) return;
      if (e.name === 'NotAllowedError') this.h.paused();
      else if (e.name === 'NotSupportedError') this.h.error('음악 파일을 찾을 수 없거나 재생할 수 없는 형식이에요.');
    });
  }
  pause() { this.el.pause(); }
  stop() {
    this.active = false;
    this.el.pause();
    this.el.removeAttribute('src');
    this.el.load();
  }
  seek(t) { this.el.currentTime = t; }
  time() { return this.el.currentTime || 0; }
  duration() { return isFinite(this.el.duration) ? this.el.duration : 0; }
}

// ---- YouTube IFrame Player API ----
let apiPromise = null;
function loadYouTubeAPI() {
  return (apiPromise ||= new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { apiPromise = null; reject(new Error('YouTube API load failed')); };
    document.head.append(s);
  }));
}

const YT_ERRORS = {
  2: '유튜브 주소가 올바르지 않아요.',
  5: '이 브라우저에서 재생할 수 없는 유튜브 영상이에요.',
  100: '유튜브 영상을 찾을 수 없어요. 삭제되었거나 비공개 영상이에요.',
  101: '영상 주인이 다른 사이트에서의 재생을 막아 둔 유튜브 영상이에요.',
  150: '영상 주인이 다른 사이트에서의 재생을 막아 둔 유튜브 영상이에요.',
  153: '유튜브 재생 정보를 확인하지 못했어요. 실행.bat 으로 사이트를 열어 주세요.',
};

export class YouTubeEngine {
  constructor(handlers, getHost) {
    this.h = handlers;
    this.getHost = getHost;
    this.active = false;
    this.token = 0;
    this.player = null;
    this.ready = null;
  }
  ensure() {
    if (this.ready) return this.ready;
    this.ready = loadYouTubeAPI().then(YT => new Promise(resolve => {
      const mount = document.createElement('div');
      this.getHost().append(mount);
      this.player = new YT.Player(mount, {
        width: 200, height: 200,
        playerVars: { playsinline: 1, controls: 0, disablekb: 1, rel: 0, fs: 0, iv_load_policy: 3 },
        events: {
          onReady: () => resolve(),
          onStateChange: e => this.onState(e.data),
          onError: e => this.active && this.h.error(YT_ERRORS[e.data] || '유튜브 영상을 재생할 수 없어요.'),
        },
      });
    }));
    this.ready.catch(() => { this.ready = null; });
    return this.ready;
  }
  onState(s) {
    if (!this.active) return;
    if (s === 1) this.h.playing();
    else if (s === 2) this.h.paused();
    else if (s === 3) this.h.loading();
    else if (s === 0) this.h.ended();
  }
  async load(videoId) {
    this.active = true;
    const my = ++this.token;
    try { await this.ensure(); }
    catch { if (my === this.token) this.h.error('YouTube 플레이어를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'); return; }
    if (my !== this.token || !this.active) return;
    this.player.loadVideoById(videoId);
  }
  play() { this.player?.playVideo(); }
  pause() { this.player?.pauseVideo(); }
  stop() {
    this.active = false;
    this.token++;
    try { this.player?.stopVideo(); } catch { /* not ready */ }
  }
  seek(t) { this.player?.seekTo(t, true); }
  time() { return this.player?.getCurrentTime?.() || 0; }
  duration() { return this.player?.getDuration?.() || 0; }
}
