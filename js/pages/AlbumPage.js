import { h } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { getAlbum, listAlbums, ensurePalette } from '../store/albumRepository.js';
import { theme } from '../theme.js';
import { CDPlayer } from '../components/CDPlayer.js';
import { EmptyState } from '../components/EmptyState.js';
import { confirmAndDeleteAlbum, downloadScreenVideo } from '../actions.js';

export function AlbumPage(id) {
  const el = h('div', { class: 'page page--album container' }, h('div', { class: 'loading' }, '…'));

  Promise.all([getAlbum(id).then(ensurePalette), listAlbums().catch(() => [])]).then(([album, all]) => {
    if (!el.isConnected) return;
    if (!album) {
      el.replaceChildren(EmptyState({
        title: '앨범을 찾을 수 없어요',
        text: '지워졌거나 주소가 잘못되었어요.',
        action: h('a', { class: 'btn', href: '#/' }, '컬렉션으로'),
      }));
      return;
    }
    theme.setPage(album.palette);
    document.title = `${album.albumTitle} — DEAR, MUSIC`;

    const playerEl = CDPlayer({ album, all });
    const videoBtn = h('button', { type: 'button', class: 'text-btn',
      onclick: () => downloadScreenVideo(album, playerEl.querySelector('.screen'), videoBtn) },
      icon('download', 14), h('span', { class: 'text-btn__label' }, '영상 저장'));

    el.replaceChildren(
      h('a', { class: 'back-link', href: '#/' }, icon('back', 15), 'Collection'),
      playerEl,
      album.description && h('p', { class: 'album-note' }, album.description),
      h('div', { class: 'album-tools' },
        videoBtn,
        h('span', { 'aria-hidden': 'true' }, '·'),
        h('a', { class: 'text-btn', href: `#/album/${album.id}/edit` }, '수정'),
        h('span', { 'aria-hidden': 'true' }, '·'),
        h('button', { type: 'button', class: 'text-btn text-btn--danger', onclick: async () => {
          if (await confirmAndDeleteAlbum(album)) location.hash = '#/';
        } }, '삭제')));
  }).catch(err => {
    console.error(err);
    el.replaceChildren(EmptyState({ title: '앨범을 불러오지 못했어요', text: '잠시 후 다시 시도해 주세요.', tone: 'error' }));
  });

  return el;
}
