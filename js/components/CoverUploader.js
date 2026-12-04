import { h } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { IMAGE_TYPES, validateImage, prepareImage } from '../store/validation.js';
import { ImagePreview } from './ImagePreview.js';
import { CDDisc } from './CDDisc.js';

// 앨범 커버 업로드. 올린 이미지가 그대로 커버 + CD 라벨이 되고, 미리보기로 바로 보인다.
// value: 저장된 참조 | Blob | null,  onChange(newValue)
export function CoverUploader({ value = null, onChange, label = '앨범 커버 이미지' } = {}) {
  let current = value;
  let discImage = null; // CD 안쪽에 따로 넣은 이미지 (없으면 커버)

  const input = h('input', { type: 'file', accept: IMAGE_TYPES.join(','), class: 'visually-hidden', tabindex: '-1', 'aria-hidden': 'true' });
  const disc = CDDisc({ image: value, size: 'lg' });
  disc.classList.add('cd--slow');
  const preview = ImagePreview({ value, alt: `${label} 미리보기`, kind: 'cover', emptyText: '이미지를 끌어다 놓거나 눌러서 선택하세요' });
  const drop = h('span', { class: 'stage__cover uploader__drop', onclick: () => input.click() }, preview, h('span', { class: 'cover-gloss' }));
  const stage = h('div', { class: 'stage stage--edit' }, h('span', { class: 'stage__disc' }, disc), drop);

  const pickText = h('span');
  const pickBtn = h('button', { type: 'button', class: 'btn btn--sm', onclick: () => input.click() }, icon('image', 15), pickText);
  const removeBtn = h('button', { type: 'button', class: 'btn btn--sm btn--ghost', onclick: () => set(null) }, icon('trash', 15), '삭제');
  const err = h('p', { class: 'field__error', role: 'alert' });

  const el = h('div', { class: 'uploader' },
    stage,
    h('div', { class: 'uploader__actions' }, pickBtn, removeBtn),
    h('p', { class: 'field__hint uploader__hint' }, 'JPG · PNG · WEBP · GIF, 10MB 이하'),
    err, input);

  function sync() {
    pickText.textContent = current ? '이미지 변경' : '이미지 선택';
    pickBtn.setAttribute('aria-label', `${label} ${current ? '변경' : '선택'}`);
    removeBtn.setAttribute('aria-label', `${label} 삭제`);
    removeBtn.hidden = !current;
    preview.update(current);
    disc.setImage(discImage || current);
    disc.setSpinning(!!(current || discImage));
    stage.classList.toggle('is-out', !!(current || discImage));
  }
  function set(v) {
    current = v;
    err.textContent = '';
    sync();
    onChange?.(v);
  }
  async function handle(file) {
    const problem = validateImage(file);
    if (problem) { err.textContent = problem; return; }
    el.classList.add('is-busy');
    try { set(await prepareImage(file)); }
    catch (e) { err.textContent = e.message; }
    finally { el.classList.remove('is-busy'); }
  }

  input.addEventListener('change', () => {
    const f = input.files[0];
    input.value = '';
    if (f) handle(f);
  });
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('is-drag'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('is-drag'));
  drop.addEventListener('drop', e => {
    e.preventDefault();
    drop.classList.remove('is-drag');
    const f = e.dataTransfer.files[0];
    if (f) handle(f);
  });

  el.setDiscImage = v => { discImage = v || null; sync(); };
  sync();
  return el;
}
