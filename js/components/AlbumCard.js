import { h } from '../utils/dom.js';
import { discStyle } from '../utils/palette.js';
import { MediaImage } from './MediaImage.js';
import { CDDisc } from './CDDisc.js';

// 커버(위) + 뒤로 살짝 빠져나온 CD(아래)
export function CDCase({ image = null, discImage = null, alt = '' } = {}) {
  const disc = CDDisc({ image: discImage || image, size: 'lg' });
  const el = h('div', { class: 'case' },
    h('div', { class: 'case__disc' }, disc),
    h('div', { class: 'case__cover' },
      MediaImage({ ref: image, kind: 'cover', alt }),
      h('span', { class: 'cover-gloss' })));
  el.disc = disc;
  return el;
}

// 컬렉션의 앨범 한 장 (제목·가수명 없이 캐릭터 이름만). 앨범 색으로 CD가 물든다.
export function AlbumCard({ album }) {
  const song = album.tracks[0];
  const cdCase = CDCase({ image: album.coverImage, discImage: album.discImage });
  const label = `${album.characterName}, ${album.albumTitle}${song ? ` — ${song.title}` : ''}`;
  const el = h('a', {
    class: 'album-card',
    href: `#/album/${album.id}`,
    style: discStyle(album.palette),
    dataset: { id: album.id },
    'aria-label': label,
    title: label,
  },
    cdCase,
    h('div', { class: 'album-card__meta' },
      h('p', { class: 'album-card__sub' }, album.characterName)));
  el.disc = cdCase.disc;
  return el;
}
