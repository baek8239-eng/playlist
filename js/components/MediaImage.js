import { h } from '../utils/dom.js';
import { resolveImage } from '../store/mediaStore.js';

// 이미지가 없을 때 보여주는 기본 플레이스홀더
export function Placeholder(kind = 'track') {
  return h('div', { class: `placeholder placeholder--${kind}`, 'aria-hidden': 'true' },
    h('span', { class: 'placeholder__disc' }));
}

// 저장된 이미지(참조 문자열) 또는 저장 전 Blob을 표시. fade=true 이면 바뀔 때 페이드 전환
export function MediaImage({ ref = null, alt = '', kind = 'track', fade = false, className = '' } = {}) {
  const el = h('div', { class: `media ${className}` });
  let tok = 0;
  let current;

  function swap(node) {
    node.classList.add('media__layer');
    if (!fade || !el.firstChild) {
      el.replaceChildren(node);
      node.classList.add('is-in');
      return;
    }
    const old = [...el.children];
    el.append(node);
    requestAnimationFrame(() => requestAnimationFrame(() => node.classList.add('is-in')));
    setTimeout(() => old.forEach(o => o.remove()), 520);
  }

  el.setRef = async value => {
    if (value === current && el.firstChild) return;
    current = value;
    const my = ++tok;
    const url = value ? await resolveImage(value).catch(() => null) : null;
    if (my !== tok) return;
    if (!url) return swap(Placeholder(kind));
    const img = h('img', { src: url, alt, draggable: 'false' });
    try { await img.decode(); } catch { if (my === tok) swap(Placeholder(kind)); return; }
    if (my === tok) swap(img);
  };

  el.setRef(ref);
  return el;
}
