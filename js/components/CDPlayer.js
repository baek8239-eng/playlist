import { h, onDispose } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { discStyle } from '../utils/palette.js';
import { player } from '../player/playerStore.js';
import { CDDisc } from './CDDisc.js';
import { SceneMedia } from './SceneMedia.js';
import { ProgressBar } from './ProgressBar.js';
import { setDiscX } from '../store/albumRepository.js';
import { clampDiscX, deckX, slideDir, fadeCss } from '../utils/discLayout.js';

const SHUFFLE_KEY = 'dear-music:shuffle';
const loadShuffle = () => { try { return localStorage.getItem(SHUFFLE_KEY) === '1'; } catch { return false; } };
const saveShuffle = on => { try { localStorage.setItem(SHUFFLE_KEY, on ? '1' : '0'); } catch { /* 무시 */ } };

// 장면의 분위기 색 하나: 팔레트에서 색감이 가장 살아 있는 색을 골라 CD 가운데에 쓴다.
function moodTone(palette) {
  let best = null, score = -1;
  for (const hex of palette || []) {
    const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex);
    if (!m) continue;
    const [r, g, b] = m.slice(1).map(x => parseInt(x, 16) / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    let hue = 0;
    if (d) hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    const sc = s * (1 - Math.abs(l - 0.5));
    if (sc > score) { score = sc; best = { h: Math.round(((hue * 60) + 360) % 360), s, l }; }
  }
  if (!best) return 'hsl(215 30% 62%)';
  const s = Math.round(Math.min(Math.max(best.s, 0.25), 0.62) * 100);
  const l = Math.round(Math.min(Math.max(best.l, 0.5), 0.66) * 100);
  return `hsl(${best.h} ${s}% ${l}%)`;
}

// 앨범 페이지의 중심.
//  - 앨범 커버 이미지가 화면 전체에 깔린다.
//  - 왼쪽 가장자리에 반쯤 걸친 유리 CD 너머로 장면이 흐리게 비친다. CD 가운데는 따로 설정한 이미지(없으면 커버).
//  - 오른쪽 아래에 작은 재생 바 (진행선 / 셔플 · 이전 · 재생 · 다음 · 반복)
// all: 컬렉션 전체 (이전/다음/셔플에 사용)
export function CDPlayer({ album, all = [] }) {
  const mine = () => player.state.album?.id === album.id;
  const toggle = () => (mine() ? player.toggle() : player.playAlbum(album));
  let shuffle = loadShuffle();

  const others = all.filter(a => a.id !== album.id);
  const idx = all.findIndex(a => a.id === album.id);
  const neighbor = step => {
    if (!others.length) return null;
    if (shuffle) return others[Math.floor(Math.random() * others.length)];
    const n = all.length;
    return all[((idx < 0 ? 0 : idx) + step + n) % n];
  };
  const go = target => {
    if (!target) return;
    player.playAlbum(target);
    location.hash = `#/album/${target.id}`;
  };

  // CD 가운데 라벨: 따로 설정한 이미지(없으면 커버)
  const disc = CDDisc({ image: album.discImage || album.coverImage, size: 'lg' });
  disc.classList.add('cd--glass');

  // ---- 재생 바 ----
  const btn = (cls, label, ico, onclick) =>
    h('button', { type: 'button', class: `deck-btn ${cls}`, 'aria-label': label, title: label, onclick }, ico);

  const shuffleBtn = btn('deck-btn--toggle', '셔플', icon('shuffleThin', 17), () => {
    shuffle = !shuffle;
    saveShuffle(shuffle);
    paintShuffle();
  });
  const paintShuffle = () => {
    shuffleBtn.classList.toggle('is-on', shuffle);
    shuffleBtn.setAttribute('aria-pressed', String(shuffle));
    shuffleBtn.disabled = !others.length;
  };
  paintShuffle();

  const prevBtn = btn('', '이전', icon('prev', 17), () => {
    // 3초 넘게 들었으면 처음으로, 아니면 이전 앨범으로
    if (mine() && (player.state.time > 3 || !others.length)) { player.seek(0); return; }
    go(neighbor(-1));
  });
  const nextBtn = btn('', '다음', icon('next', 17), () => go(neighbor(1)));
  nextBtn.disabled = !others.length;
  const playBtn = btn('deck-btn--play', '재생', null, toggle);
  const repeatBtn = btn('deck-btn--toggle', '한 곡 반복', icon('repeatThin', 17), () => player.toggleRepeat());

  const deck = h('div', { class: 'deck' },
    ProgressBar({ album, showTime: false }),
    h('div', { class: 'deck__row' }, shuffleBtn, prevBtn, playBtn, nextBtn, repeatBtn));

  // ---- 화면 ----
  let discWrap;
  const screen = h('div', { class: 'screen', style: `${discStyle(album.palette)};--tone:${moodTone(album.palette)}` },
    h('div', { class: 'screen__bg', onclick: toggle },
      SceneMedia({ value: album.coverImage })),
    discWrap = h('div', {
      class: 'screen__disc', tabindex: '0', role: 'slider',
      'aria-label': 'CD 위치 (끌거나 좌우 방향키로 옮기기, 누르면 재생)',
      'aria-valuemin': '0', 'aria-valuemax': '100',
    },
      // CD에 비치는 부분: 같은 장면을 가우시안 블러로 흐려 CD 모양으로 잘라 둔다
      h('div', { class: 'screen__lens', 'aria-hidden': 'true' },
        SceneMedia({ value: album.coverImage, className: 'screen__lens-img' })),
      disc),
    deck);

  // ---- CD 위치: 끌어서 좌우로 옮기면 재생 바·투명 처리·렌즈가 따라온다 ----
  let discX = clampDiscX(album.discX);
  const bg = screen.querySelector('.screen__bg');
  const applyX = x => {
    discX = clampDiscX(x);
    screen.style.setProperty('--dx', discX.toFixed(4));
    screen.style.setProperty('--slide', String(slideDir(discX)));
    screen.style.setProperty('--deck-x', deckX(discX).toFixed(4));
    bg.style.setProperty('--fade', fadeCss(discX));
    discWrap.setAttribute('aria-valuenow', String(Math.round(discX * 100)));
    discWrap.setAttribute('aria-valuetext', `가로 ${Math.round(discX * 100)}%`);
  };
  applyX(discX);

  let saveTimer = 0;
  const persist = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      album.discX = discX;
      const saved = await setDiscX(album.id, discX).catch(() => null);
      if (saved) player.refreshAlbum(saved);
    }, 250);
  };

  let drag = null;
  discWrap.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    drag = { id: e.pointerId, startX: e.clientX, startDx: discX, moved: false, width: screen.getBoundingClientRect().width };
    discWrap.setPointerCapture(e.pointerId);
  });
  discWrap.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dxPx = e.clientX - drag.startX;
    if (!drag.moved && Math.abs(dxPx) < 5) return; // 살짝 떨린 건 클릭으로 본다
    if (!drag.moved) { drag.moved = true; screen.classList.add('is-dragging'); }
    applyX(drag.startDx + dxPx / drag.width);
  });
  const endDrag = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const moved = drag.moved;
    drag = null;
    screen.classList.remove('is-dragging');
    if (moved) persist();
    else if (e.type === 'pointerup') toggle(); // 끌지 않고 누르기만 했으면 재생/일시정지
  };
  discWrap.addEventListener('pointerup', endDrag);
  discWrap.addEventListener('pointercancel', endDrag);
  discWrap.addEventListener('keydown', e => {
    const step = e.shiftKey ? 0.1 : 0.02;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      applyX(discX + (e.key === 'ArrowRight' ? step : -step));
      persist();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      applyX(e.key === 'Home' ? 0 : 1);
      persist();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      toggle();
    }
  });

  const msg = h('p', { class: 'player__msg', role: 'alert', hidden: true });

  const el = h('section', { class: 'player', 'aria-label': `${album.albumTitle} 플레이어` },
    h('h1', { class: 'visually-hidden' }, album.albumTitle),
    screen,
    h('p', { class: 'player__char' }, album.characterName),
    msg);

  const update = (s, type) => {
    if (type === 'time') return;
    const m = mine();
    const playing = m && (s.status === 'playing' || s.status === 'loading');
    disc.setSpinning(playing);
    screen.classList.toggle('is-playing', playing);
    playBtn.replaceChildren(icon(playing ? 'pause' : 'playTri', 20));
    playBtn.setAttribute('aria-label', playing ? '일시정지' : '재생');
    playBtn.title = playing ? '일시정지' : '재생';
    playBtn.classList.toggle('is-loading', m && s.status === 'loading');
    repeatBtn.classList.toggle('is-on', s.repeat);
    repeatBtn.setAttribute('aria-pressed', String(s.repeat));
    el.classList.toggle('has-error', m && s.status === 'error');
    msg.textContent = m && s.status === 'error' ? s.error : '';
    msg.hidden = !msg.textContent;
  };
  update(player.state);
  onDispose(el, player.subscribe(update));
  return el;
}
