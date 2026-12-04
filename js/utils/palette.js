// 이미지에서 대표 색을 뽑고, 그 색으로 화면 테마(배경·CD·버튼 색)를 만든다.

export const DEFAULT_COLORS = ['#DCE5EF', '#A9BDD2', '#B7B4C9', '#E8E5E0'];

const hexToRgb = hex => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const rgbToHex = rgb => '#' + rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return { h, s, l };
}

const hsl = (c, s, l, a = 1) =>
  `hsl(${c.h.toFixed(0)} ${(s * 100).toFixed(0)}% ${(l * 100).toFixed(0)}%${a < 1 ? ` / ${a}` : ''})`;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// 파스텔 채도: 거의 무채색인 이미지는 그대로 회색빛으로 둔다 (엉뚱한 색이 끼지 않게)
const pastelS = (c, lo, hi) => (c.s < 0.08 ? c.s : clamp(c.s, lo, hi));

// 이미지(Blob 또는 URL)에서 많이 쓰인 색을 최대 6개 뽑는다.
export async function extractPalette(source) {
  // source: 이미지 Blob/주소, 또는 이미 화면에 있는 <img>/<video> 요소(영상은 현재 프레임)
  const isEl = typeof HTMLElement !== "undefined" && source instanceof HTMLElement;
  const url = isEl ? null : (source instanceof Blob ? URL.createObjectURL(source) : source);
  try {
    let img = source;
    if (!isEl) { img = new Image(); img.src = url; await img.decode(); }
    const w = img.naturalWidth || img.videoWidth || img.width, hgt = img.naturalHeight || img.videoHeight || img.height;
    if (!w || !hgt) return null;
    const S = 72;
    const ratio = Math.min(1, S / Math.max(w, hgt));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * ratio));
    canvas.height = Math.max(1, Math.round(hgt * ratio));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

    const bins = new Map();
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 125) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      let e = bins.get(key);
      if (!e) bins.set(key, (e = { n: 0, r: 0, g: 0, b: 0 }));
      e.n++; e.r += r; e.g += g; e.b += b;
    }
    const sorted = [...bins.values()]
      .map(e => ({ n: e.n, rgb: [e.r / e.n, e.g / e.n, e.b / e.n] }))
      .sort((a, b) => b.n - a.n);

    const picked = [];
    for (const c of sorted) {
      if (picked.every(p => dist(p.rgb, c.rgb) > 52)) picked.push(c);
      if (picked.length === 6) break;
    }
    return picked.length ? picked.map(p => rgbToHex(p.rgb)) : null;
  } finally {
    if (source instanceof Blob) URL.revokeObjectURL(url);
  }
}

// 색 목록 → CSS 변수
export function deriveTheme(colors) {
  const all = (colors?.length ? colors : DEFAULT_COLORS).map(c => rgbToHsl(hexToRgb(c)));
  // 너무 하얗거나 까만 색은 배경 물감으로 쓰지 않는다
  const mid = all.filter(c => c.l > 0.1 && c.l < 0.93);
  const base = mid.length ? mid : all;
  const vividScore = c => c.s * (1 - Math.abs(c.l - 0.5) * 1.5);
  const vivid = [...base].sort((a, b) => vividScore(b) - vividScore(a))[0];
  const dom = base[0];
  const second = base[1] || vivid;
  const third = base[2] || dom;

  return {
    // 사이트 배경: 이미지 색의 색상(hue)만 가져와 채도는 낮추고 밝기는 높여 옅은 파스텔로.
    // 이미지가 어둡거나 아주 진해도 배경은 늘 투명하고 페일한 톤이 된다.
    '--bg-base': hsl(dom, Math.min(dom.s, 0.22), 0.968),
    '--bg-1': hsl(dom, pastelS(dom, 0.3, 0.5), 0.88, 0.62),
    '--bg-2': hsl(second, pastelS(second, 0.28, 0.48), 0.89, 0.58),
    '--bg-3': hsl(vivid, pastelS(vivid, 0.32, 0.52), 0.86, 0.55),
    '--accent': hsl(vivid, Math.min(vivid.s, 0.38), clamp(vivid.l, 0.32, 0.44)),
    '--ink': hsl(dom, Math.min(dom.s, 0.22), 0.19),
    '--disc-1': hsl(dom, Math.min(dom.s, 0.65), 0.84),
    '--disc-2': hsl(third, Math.min(third.s, 0.6), 0.9),
    '--disc-3': hsl(vivid, Math.min(vivid.s, 0.7), 0.8),
    '--glow': hsl(vivid, Math.min(vivid.s, 0.6), 0.4, 0.45),
  };
}

// 앨범 카드처럼 일부 요소에만 그 앨범의 색을 입힐 때 쓰는 인라인 style 문자열
export function discStyle(colors) {
  if (!colors?.length) return null;
  const t = deriveTheme(colors);
  return ['--disc-1', '--disc-2', '--disc-3', '--glow'].map(k => `${k}:${t[k]}`).join(';');
}
