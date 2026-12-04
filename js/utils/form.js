import { h } from './dom.js';

let seq = 0;

// 라벨 + 입력 + 안내/오류 문구 묶음. input = 라벨이 가리킬 실제 입력 요소
export function Field({ label, control, input = control, required = false, optional = false, hint, error, className = '' }) {
  const id = input.id || (input.id = `f${++seq}`);
  const hintId = `${id}-hint`, errId = `${id}-err`;
  const describedBy = [hint && hintId, error && errId].filter(Boolean).join(' ');
  if (describedBy) input.setAttribute('aria-describedby', describedBy);
  if (error) input.setAttribute('aria-invalid', 'true');
  if (required) input.setAttribute('aria-required', 'true');

  return h('div', { class: `field ${error ? 'has-error' : ''} ${className}` },
    h('label', { class: 'field__label', htmlFor: id },
      label,
      required && h('span', { class: 'field__req', 'aria-hidden': 'true' }, ' *'),
      optional && h('span', { class: 'field__opt' }, ' 선택')),
    control,
    hint && h('p', { class: 'field__hint', id: hintId }, hint),
    error && h('p', { class: 'field__error', id: errId }, error));
}
