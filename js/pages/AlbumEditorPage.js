import { h } from '../utils/dom.js';
import { getAlbum, ensurePalette } from '../store/albumRepository.js';
import { AlbumForm } from '../components/AlbumForm.js';
import { EmptyState } from '../components/EmptyState.js';

// Create Album (id 없음) / Edit Album (id 있음)
export function AlbumEditorPage(id = null) {
  const el = h('div', { class: 'page page--editor container' });
  if (!id) {
    document.title = 'Create Album — DEAR, MUSIC';
    el.append(AlbumForm());
    return el;
  }
  el.append(h('div', { class: 'loading' }, '…'));
  getAlbum(id).then(ensurePalette).then(album => {
    if (!el.isConnected) return;
    if (!album) {
      el.replaceChildren(EmptyState({
        title: '앨범을 찾을 수 없어요',
        text: '지워졌거나 주소가 잘못되었어요.',
        action: h('a', { class: 'btn', href: '#/' }, '컬렉션으로'),
      }));
      return;
    }
    document.title = `Edit · ${album.albumTitle} — DEAR, MUSIC`;
    el.replaceChildren(AlbumForm({ album }));
  });
  return el;
}
