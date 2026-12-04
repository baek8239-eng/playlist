import { h } from '../utils/dom.js';
import { SceneMedia } from './SceneMedia.js';

// 투명 CD. 라벨에 이미지(또는 짧은 영상)를 넣고, setSpinning(true/false)로 회전을 켜고 끈다.
// 회전은 CSS animation-play-state 로 멈추므로 멈춘 각도에서 그대로 이어서 돈다.
export function CDDisc({ image = null, label = '', size = 'md', kind = 'cover' } = {}) {
  const media = SceneMedia({ value: image, className: 'cd__label-img' });
  let current = image;
  const print = h('span', { class: 'cd__print' }, label);
  const el = h('div', { class: `cd cd--${size}`, 'aria-hidden': 'true' },
    h('div', { class: 'cd__rotor' },
      h('div', { class: 'cd__grooves' }),
      label && print,
      h('div', { class: 'cd__label' }, media),
      h('div', { class: 'cd__hub' }),
      h('div', { class: 'cd__hole' })),
    h('div', { class: 'cd__shine' }));

  el.setSpinning = on => el.classList.toggle('is-spinning', !!on);
  el.setImage = ref => { if (ref === current) return; current = ref; media.setValue(ref); };
  el.setLabel = text => { print.textContent = text; };
  return el;
}
