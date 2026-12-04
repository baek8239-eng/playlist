import { h } from '../utils/dom.js';
import { CDDisc } from './CDDisc.js';

export function EmptyState({ title, text, action, tone = 'default' }) {
  return h('div', { class: `empty empty--${tone}` },
    h('div', { class: 'empty__disc' }, CDDisc({ size: 'sm' })),
    h('p', { class: 'empty__title' }, title),
    text && h('p', { class: 'empty__text' }, text),
    action && h('div', { class: 'empty__action' }, action));
}
