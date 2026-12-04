import { h } from '../utils/dom.js';

let seq = 0;

// 확인 창. await confirmModal({...}) → true / false
export function confirmModal({ title, message, confirmLabel = '확인', cancelLabel = '취소', danger = false }) {
  return new Promise(resolve => {
    const id = `modal-${++seq}`;
    const prevFocus = document.activeElement;
    const cancelBtn = h('button', { type: 'button', class: 'btn btn--ghost', onclick: () => close(false) }, cancelLabel);
    const okBtn = h('button', { type: 'button', class: `btn ${danger ? 'btn--danger-solid' : 'btn--primary'}`, onclick: () => close(true) }, confirmLabel);
    const dialog = h('div', { class: 'modal', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': `${id}-t`, 'aria-describedby': `${id}-d` },
      h('h2', { class: 'modal__title', id: `${id}-t` }, title),
      h('p', { class: 'modal__text', id: `${id}-d` }, message),
      h('div', { class: 'modal__actions' }, cancelBtn, okBtn));
    const overlay = h('div', { class: 'modal-overlay', onclick: e => { if (e.target === overlay) close(false); } }, dialog);

    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(false); }
      if (e.key === 'Tab') {
        const order = [cancelBtn, okBtn];
        const i = order.indexOf(document.activeElement);
        e.preventDefault();
        order[(i + (e.shiftKey ? -1 : 1) + order.length) % order.length].focus();
      }
    }
    function close(result) {
      document.removeEventListener('keydown', onKey, true);
      overlay.remove();
      prevFocus?.focus?.();
      resolve(result);
    }

    document.getElementById('modal-root').append(overlay);
    document.addEventListener('keydown', onKey, true);
    (danger ? cancelBtn : okBtn).focus();
  });
}
