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

// 여러 개 중 하나 고르는 창. await choiceModal({...}) → 고른 value / null(취소)
export function choiceModal({ title, message = '', options, cancelLabel = '취소' }) {
  return new Promise(resolve => {
    const id = `modal-${++seq}`;
    const prevFocus = document.activeElement;
    const choiceBtns = options.map(o =>
      h('button', { type: 'button', class: 'btn btn--ghost modal__choice', onclick: () => close(o.value) }, o.label));
    const cancelBtn = h('button', { type: 'button', class: 'btn btn--ghost', onclick: () => close(null) }, cancelLabel);
    const dialog = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': `${id}-t` },
      h('h2', { class: 'modal__title', id: `${id}-t` }, title),
      message ? h('p', { class: 'modal__text' }, message) : null,
      h('div', { class: 'modal__choices' }, ...choiceBtns),
      h('div', { class: 'modal__actions' }, cancelBtn));
    const overlay = h('div', { class: 'modal-overlay', onclick: e => { if (e.target === overlay) close(null); } }, dialog);
    const order = [...choiceBtns, cancelBtn];

    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(null); }
      if (e.key === 'Tab') {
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
    choiceBtns[0]?.focus();
  });
}
