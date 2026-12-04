import { h } from '../utils/dom.js';
import { resolveMediaWithType } from '../store/mediaStore.js';
import { Placeholder } from './MediaImage.js';

// 가운데 장면: 이미지 또는 영상(소리 없이 반복 재생)을 그린다.
// value: 저장된 참조("media:<id>"), 저장 전 Blob, 외부 주소 중 하나
// onReady(node): 이미지가 그려지거나 영상 첫 프레임이 준비되면 호출 (색 뽑기 등에 사용)
export function SceneMedia({ value = null, className = '', onReady = null } = {}) {
  const el = h('div', { class: `media scene-media ${className}` });
  let tok = 0;

  el.setValue = async v => {
    const my = ++tok;
    const info = v ? await resolveMediaWithType(v).catch(() => null) : null;
    if (my !== tok) return;
    if (!info?.url) { el.replaceChildren(Placeholder('cover')); return; }

    let node;
    if (info.type.startsWith('video/')) {
      // 자동 재생이 허용되려면 src 를 넣기 전에 muted 여야 한다
      node = document.createElement('video');
      node.muted = true; node.defaultMuted = true; node.loop = true; node.autoplay = true; node.playsInline = true;
      node.setAttribute('muted', ''); node.setAttribute('playsinline', ''); node.setAttribute('aria-hidden', 'true');
      node.src = info.url;
      const kick = () => node.play().catch(() => {});
      node.addEventListener('canplay', kick, { once: true });
      if (onReady) node.addEventListener('loadeddata', () => my === tok && onReady(node), { once: true });
      // 탭이 다시 보이거나 화면에 붙은 뒤에도 멈춰 있으면 다시 시도
      requestAnimationFrame(kick);
    } else {
      node = h('img', { src: info.url, alt: '', draggable: 'false' });
      try { await node.decode(); } catch { if (my === tok) el.replaceChildren(Placeholder('cover')); return; }
    }
    if (my !== tok) return;
    node.classList.add('media__layer', 'is-in');
    el.replaceChildren(node);
    if (onReady && node.tagName === 'IMG') onReady(node);
  };

  el.setValue(value);
  return el;
}
