import { h } from '../utils/dom.js';

export function Header() {
  const create = h('a', { class: 'site-nav__link', href: '#/create' }, 'Create Album');
  const el = h('div', { class: 'site-header container' },
    h('a', { class: 'logo', href: '#/', 'aria-label': 'DEAR, MUSIC 홈으로' },
      h('span', { class: 'logo__mark', 'aria-hidden': 'true' }),
      h('span', { class: 'logo__text' }, 'Dear, Music')),
    h('nav', { 'aria-label': '주요 메뉴' }, create));
  el.setActive = path => {
    if (path === '/create') create.setAttribute('aria-current', 'page');
    else create.removeAttribute('aria-current');
  };
  return el;
}
