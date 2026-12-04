import { h, onDispose } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { player } from '../player/playerStore.js';

// 재생/일시정지 (+ full 에서는 한 곡 반복)
// album을 주면 그 앨범의 버튼이 된다 (다른 앨범이 재생 중이면 누를 때 이 앨범으로 바뀜)
export function PlayerControls({ album = null, variant = 'full' } = {}) {
  const mini = variant === 'mini';
  const mine = () => !album || player.state.album?.id === album.id;

  const playBtn = h('button', { type: 'button', class: 'ctrl ctrl--play', onclick: () => (mine() ? player.toggle() : player.playAlbum(album)) });
  const repeatBtn = !mini && h('button', { type: 'button', class: 'ctrl ctrl--repeat', onclick: () => player.toggleRepeat() }, icon('repeatOne', 18));

  const el = h('div', { class: `controls controls--${variant}` },
    !mini && h('span', { class: 'ctrl-spacer', 'aria-hidden': 'true' }),
    playBtn,
    repeatBtn);

  const update = (s, type) => {
    if (type === 'time') return;
    const playing = mine() && (s.status === 'playing' || s.status === 'loading');
    playBtn.replaceChildren(icon(playing ? 'pause' : 'play', mini ? 18 : 24));
    playBtn.setAttribute('aria-label', playing ? '일시정지' : '재생');
    playBtn.title = playing ? '일시정지' : '재생';
    playBtn.classList.toggle('is-loading', mine() && s.status === 'loading');
    playBtn.disabled = !album && !s.album;
    if (repeatBtn) {
      repeatBtn.classList.toggle('is-on', s.repeat);
      repeatBtn.setAttribute('aria-pressed', String(s.repeat));
      repeatBtn.setAttribute('aria-label', s.repeat ? '반복 재생 켜짐' : '반복 재생 꺼짐');
      repeatBtn.title = s.repeat ? '반복 재생 켜짐' : '반복 재생';
    }
  };
  update(player.state);
  onDispose(el, player.subscribe(update));
  return el;
}
