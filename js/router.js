// 해시 라우터 (#/, #/create, #/album/:id, #/album/:id/edit)
// 페이지 영역(#view)만 교체하므로 미니 플레이어와 재생 중인 음악은 그대로 유지된다.
import { h, dispose } from './utils/dom.js';
import { HomePage } from './pages/HomePage.js';
import { AlbumPage } from './pages/AlbumPage.js';
import { AlbumEditorPage } from './pages/AlbumEditorPage.js';
import { EmptyState } from './components/EmptyState.js';
import { theme } from './theme.js';

const routes = [
  [/^\/$/, () => HomePage()],
  [/^\/create$/, () => AlbumEditorPage()],
  [/^\/album\/([\w-]+)$/, m => AlbumPage(m[1])],
  [/^\/album\/([\w-]+)\/edit$/, m => AlbumEditorPage(m[1])],
];

let view = null;
let onRoute = null;

function NotFound() {
  return h('div', { class: 'page container' }, EmptyState({
    title: '페이지를 찾을 수 없어요',
    action: h('a', { class: 'btn', href: '#/' }, '컬렉션으로'),
  }));
}

function render({ keepScroll = false } = {}) {
  const path = (location.hash.replace(/^#/, '') || '/').split('?')[0];
  document.title = 'DEAR, MUSIC';
  theme.clearPage(); // 페이지가 따로 정하지 않으면 재생 중인 앨범 색을 따른다
  let page = null;
  for (const [re, make] of routes) {
    const m = path.match(re);
    if (m) { page = make(m); break; }
  }
  dispose(view);
  view.replaceChildren(page || NotFound());
  if (!keepScroll) window.scrollTo(0, 0);
  onRoute?.(path);
}

export function startRouter(el, cb) {
  view = el;
  onRoute = cb;
  window.addEventListener('hashchange', () => render());
  render();
}

export function refresh() {
  render({ keepScroll: true });
}
