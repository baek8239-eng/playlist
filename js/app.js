import { Header } from './components/Header.js';
import { MiniPlayer } from './components/MiniPlayer.js';
import { startRouter } from './router.js';
import { player } from './player/playerStore.js';
import { theme } from './theme.js';

theme.init();

const header = Header();
document.getElementById('header').append(header);
document.getElementById('mini-player-root').append(MiniPlayer());

startRouter(document.getElementById('view'), path => header.setActive(path));
player.restore();

// 스페이스바: 입력 중이 아닐 때 재생/일시정지
document.addEventListener('keydown', e => {
  if (e.code !== 'Space' || e.repeat) return;
  if (e.target.closest('input, textarea, button, a, [role="dialog"], [role="alertdialog"], [contenteditable]')) return;
  if (!player.state.album) return;
  e.preventDefault();
  player.toggle();
});
