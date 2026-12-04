import { h } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { MediaImage } from './MediaImage.js';

// 업로드 영역의 미리보기. 값이 없으면 안내 문구를 보여준다.
export function ImagePreview({ value = null, alt = '', kind = 'cover', emptyText = '이미지를 올려 주세요' } = {}) {
  const media = MediaImage({ ref: value, alt, kind });
  const el = h('div', { class: 'image-preview' },
    media,
    h('div', { class: 'image-preview__empty' }, icon('upload', 22), h('span', null, emptyText)));
  el.update = v => {
    media.setRef(v);
    el.classList.toggle('is-empty', !v);
  };
  el.update(value);
  return el;
}
