// CD 위치에 따른 배치 계산. 앨범 화면과 영상 저장이 같은 규칙을 쓴다.
//   x: CD 중심의 가로 위치 (화면 너비 대비 0~1). 0 = 왼쪽 가장자리에 반쯤 걸침(기본), 1 = 오른쪽 가장자리.

export const DEFAULT_DISC_X = 0;

export const clampDiscX = x => Math.min(1, Math.max(0, Number.isFinite(+x) ? +x : DEFAULT_DISC_X));

// CD가 화면 왼쪽 절반에 있으면 재생 바는 오른쪽에, 오른쪽 절반에 있으면 왼쪽에 둔다.
// 기본 위치(x = 0)일 때 재생 바 가운데가 가로 3/4 지점에 오고, CD를 옮기면 같은 비율로 따라간다.
export function deckX(x) {
  x = clampDiscX(x);
  const pos = x <= 0.5 ? 0.75 + 0.25 * x : 0.25 * x;
  return Math.min(0.83, Math.max(0.17, pos));
}

// 재생 중 CD가 빠져나오는 방향: 화면 안쪽으로 (왼쪽에 있으면 오른쪽으로, 오른쪽에 있으면 왼쪽으로)
export const slideDir = x => (clampDiscX(x) <= 0.5 ? 1 : -1);

// 배경 투명 처리: CD 중심에서 멀어질수록 불투명해진다 [거리, 불투명도]
const FADE = [[0, 0.24], [0.18, 0.42], [0.38, 0.66], [0.6, 0.88], [0.8, 1]];

// [[위치(0~1, 범위 밖 가능), 불투명도], ...] 왼쪽에서 오른쪽 순
export function fadeStops(x) {
  x = clampDiscX(x);
  const left = [...FADE].reverse().map(([d, a]) => [x - d, a]);
  const right = FADE.slice(1).map(([d, a]) => [x + d, a]);
  return [...left, ...right];
}

export function fadeCss(x) {
  const stops = fadeStops(x).map(([p, a]) => `rgba(0,0,0,${a}) ${(p * 100).toFixed(1)}%`);
  return `linear-gradient(to right, ${stops.join(', ')})`;
}
