import { h } from '../utils/dom.js';
import { player } from '../player/playerStore.js';
import { MediaImage } from './MediaImage.js';
import { CDDisc } from './CDDisc.js';
import { PlayerControls } from './PlayerControls.js';

// 하단 미니 플레이어. 앱 전체에서 하나만 있고 페이지가 바뀌어도 유지된다.
// 재생 중인 앨범의 페이지에서는 큰 플레이어가 있으므로 숨긴다.
export function MiniPlayer() {
  const art = MediaImage({ kind: 'cover', className: 'mini__art' });
  const disc = CDDisc({ size: 'sm' });
  const title = h('span', { class: 'mini__title' });
  const sub = h('span', { class: 'mini__sub' });
  const fill = h('span', { class: 'mini__fill' });
  const link = h('a', { class: 'mini__link' },
    h('span', { class: 'mini__visual' }, h('span', { class: 'mini__disc' }, disc), art),
    h('span', { class: 'mini__meta' }, title, sub));

  const el = h('aside', { class: 'mini', 'aria-label': '미니 플레이어', hidden: true },
    link,
    PlayerControls({ variant: 'mini' }),
    h('span', { class: 'mini__bar', 'aria-hidden': 'true' }, fill));

  let lastKey = null;
  const update = (s, type) => {
    fill.style.width = `${s.duration ? (s.time / s.duration) * 100 : 0}%`;
    if (type === 'time') return;

    const a = s.album;
    const onOwnPage = a && location.hash === `#/album/${a.id}`;
    const show = !!a && !onOwnPage;
    el.hidden = !show;
    document.body.classList.toggle('has-mini', show);
    if (!a) { lastKey = null; return; }

    const key = `${a.id}|${a.coverImage}|${a.discImage}`;
    if (key !== lastKey) {
      lastKey = key;
      art.setRef(a.coverImage);
      disc.setImage(a.discImage || a.coverImage);
    }
    const song = a.tracks[0];
    title.textContent = a.characterName;
    sub.textContent = s.status === 'error' ? '재생할 수 없는 곡이에요' : '';
    sub.hidden = !sub.textContent;
    link.href = `#/album/${a.id}`;
    link.setAttribute('aria-label', `${song?.title || ''} — ${a.albumTitle} 앨범으로 이동`);
    el.classList.toggle('has-error', s.status === 'error');
    disc.setSpinning(s.status === 'playing' || s.status === 'loading');
  };
  update(player.state);
  player.subscribe(update);
  window.addEventListener('hashchange', () => update(player.state, 'route'));
  return el;
}
