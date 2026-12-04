// 작은 DOM 헬퍼: h('div', { class: 'x', onclick }, children...)
const PROPS = new Set(['value', 'checked', 'disabled', 'hidden', 'textContent', 'htmlFor', 'selected', 'multiple']);

export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style') typeof v === 'string' ? el.setAttribute('style', v) : Object.assign(el.style, v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (PROPS.has(k)) el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  return append(el, children);
}

export function append(el, children) {
  for (const c of [children].flat(Infinity)) {
    if (c == null || c === false || c === true) continue;
    el.append(c instanceof Node ? c : String(c));
  }
  return el;
}

// 컴포넌트 정리(구독 해제 등). 라우터가 페이지를 바꿀 때 dispose(view)를 호출한다.
export function onDispose(el, fn) {
  (el.__disposers ||= []).push(fn);
  el.setAttribute('data-disposable', '');
}

export function dispose(root) {
  const nodes = [root, ...root.querySelectorAll('[data-disposable]')];
  for (const n of nodes) {
    if (!n.__disposers) continue;
    for (const fn of n.__disposers) { try { fn(); } catch (e) { console.error(e); } }
    n.__disposers = null;
  }
}
