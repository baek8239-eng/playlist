// 화면 전체 색 테마
// 우선순위: 지금 보고 있는 페이지의 앨범 색 > 재생 중인 앨범 색 > 기본 색
import { player } from './player/playerStore.js';
import { deriveTheme } from './utils/palette.js';

let pagePalette; // undefined = 페이지가 지정하지 않음
const root = document.documentElement;

function apply(colors) {
  for (const [k, v] of Object.entries(deriveTheme(colors))) root.style.setProperty(k, v);
}
function refresh() {
  apply(pagePalette !== undefined ? pagePalette : player.state.album?.palette);
}

export const theme = {
  init() {
    player.subscribe((s, type) => { if (type === 'track') refresh(); });
    refresh();
  },
  setPage(colors) { pagePalette = colors || null; refresh(); },
  clearPage() { pagePalette = undefined; refresh(); },
};
