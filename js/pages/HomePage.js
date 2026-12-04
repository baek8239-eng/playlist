import { h } from '../utils/dom.js';
import { listAlbums } from '../store/albumRepository.js';
import { AlbumGrid } from '../components/AlbumGrid.js';
import { EmptyState } from '../components/EmptyState.js';

export function HomePage() {
  const slot = h('div', { class: 'loading' }, '…');
  const el = h('div', { class: 'page page--home container' },
    h('section', { class: 'intro' },
      h('h1', { class: 'intro__copy' }, 'Every song reminds me of you.'),
      h('p', { class: 'intro__sub' }, '좋아하는 캐릭터에게, 노래 한 곡을 앨범으로 담아 건네 보세요.'),
      h('a', { class: 'btn btn--primary', href: '#/create' }, 'Create Album')),
    slot);

  listAlbums().then(albums => {
    if (!el.isConnected) return;
    slot.replaceWith(AlbumGrid({ albums }));
  }).catch(err => {
    console.error(err);
    slot.replaceWith(EmptyState({
      title: '앨범을 불러오지 못했어요',
      text: '브라우저 저장소에 접근할 수 없어요. 시크릿 모드라면 일반 창에서 열어 주세요.',
      tone: 'error',
    }));
  });
  return el;
}
