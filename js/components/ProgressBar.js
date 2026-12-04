import { h, onDispose } from '../utils/dom.js';
import { fmtTime } from '../utils/format.js';
import { player } from '../player/playerStore.js';

// 재생 진행 바 + 현재/전체 시간. 드래그하거나 키보드 화살표로 이동할 수 있다.
export function ProgressBar({ album = null, showTime = true } = {}) {
  const mine = () => !album || player.state.album?.id === album.id;
  const cur = h('span', { class: 'progress__time' }, '0:00');
  const dur = h('span', { class: 'progress__time progress__time--end' }, '0:00');
  const range = h('input', { type: 'range', class: 'progress__range', min: '0', max: '1000', step: '1', value: '0', 'aria-label': '재생 위치' });
  let dragging = false;

  const paint = v => range.style.setProperty('--p', `${v / 10}%`);

  range.addEventListener('input', () => {
    dragging = true;
    paint(range.value);
    cur.textContent = fmtTime((range.value / 1000) * player.state.duration);
  });
  range.addEventListener('change', () => {
    player.seek((range.value / 1000) * player.state.duration);
    dragging = false;
  });
  const release = () => setTimeout(() => { dragging = false; }, 60);
  range.addEventListener('pointerup', release);
  range.addEventListener('blur', release);

  const update = s => {
    if (dragging) return;
    const m = mine();
    const d = m ? s.duration : 0;
    const t = m ? s.time : 0;
    range.disabled = !d;
    const v = d ? Math.round((t / d) * 1000) : 0;
    range.value = String(v);
    paint(v);
    range.setAttribute('aria-valuetext', `${fmtTime(t)} / ${fmtTime(d)}`);
    cur.textContent = fmtTime(t);
    dur.textContent = fmtTime(d);
  };

  const el = showTime
    ? h('div', { class: 'progress' }, cur, range, dur)
    : h('div', { class: 'progress progress--bare' }, range);
  update(player.state);
  onDispose(el, player.subscribe(update));
  return el;
}
