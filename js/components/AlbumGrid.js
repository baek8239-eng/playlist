import { h, onDispose } from '../utils/dom.js';
import { player } from '../player/playerStore.js';
import { AlbumCard } from './AlbumCard.js';
import { EmptyState } from './EmptyState.js';

// 앨범 진열. 지금 재생 중인 앨범은 CD가 빠져나와 돈다.
export function AlbumGrid({ albums }) {
  if (!albums.length) {
    return EmptyState({
      title: '아직 담아 둔 노래가 없어요',
      text: '좋아하는 캐릭터의 이미지 한 장과 노래 한 곡으로 첫 번째 앨범을 만들어 보세요.',
    });
  }
  const cards = albums.map(album => AlbumCard({ album }));
  const el = h('div', { class: 'album-grid' }, cards);

  const update = (s, type) => {
    if (type === 'time') return;
    for (const card of cards) {
      const on = s.album?.id === card.dataset.id;
      const spinning = on && (s.status === 'playing' || s.status === 'loading');
      card.classList.toggle('is-playing', spinning);
      card.disc.setSpinning(spinning);
    }
  };
  update(player.state);
  onDispose(el, player.subscribe(update));
  return el;
}
