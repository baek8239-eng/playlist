import { h } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { Field } from '../utils/form.js';
import { toast } from '../utils/toast.js';
import { extractPalette } from '../utils/palette.js';
import { saveAlbum } from '../store/albumRepository.js';
import { isMediaRef, getMediaInfo } from '../store/mediaStore.js';
import { AUDIO_ACCEPT, validateAudio, SCENE_ACCEPT, validateScene } from '../store/validation.js';
import { parseSource } from '../player/sources.js';
import { player } from '../player/playerStore.js';
import { theme } from '../theme.js';
import { CoverUploader } from './CoverUploader.js';
import { SceneMedia } from './SceneMedia.js';
import { confirmModal } from './ConfirmModal.js';

// 앨범 만들기 / 수정 (한 페이지). 왼쪽: 커버+CD 미리보기, 오른쪽: 정보 입력
export function AlbumForm({ album = null } = {}) {
  const isEdit = !!album;
  const t0 = album?.tracks[0];
  const draft = {
    id: album?.id,
    characterName: album?.characterName || '',
    albumTitle: album?.albumTitle || '',
    description: album?.description || '',
    coverImage: album?.coverImage || null,
    discImage: album?.discImage || null,
    palette: album?.palette || null,
    song: { id: t0?.id, title: t0?.title || '', artist: t0?.artist || '', musicUrl: t0?.musicUrl || '', musicFile: null },
  };
  let errors = {};
  let saving = false;
  let palTok = 0;

  theme.setPage(draft.palette);

  const uploader = CoverUploader({
    value: draft.coverImage,
    onChange: async v => {
      draft.coverImage = v;
      const my = ++palTok;
      const colors = v ? await extractPalette(v).catch(() => null) : null;
      if (my !== palTok) return;
      draft.palette = colors;
      theme.setPage(colors);
    },
  });

  const fields = h('div', { class: 'editor__fields' });
  const el = h('section', { class: 'editor' },
    h('header', { class: 'editor__head' },
      h('p', { class: 'eyebrow' }, isEdit ? 'Edit Album' : 'Create Album'),
      h('h1', { class: 'editor__title' }, isEdit ? '앨범 고쳐 쓰기' : '한 곡의 앨범 만들기')),
    h('div', { class: 'editor__grid' },
      h('div', { class: 'editor__visual' }, uploader),
      fields));

  // ---------- 음악 입력 ----------
  function MusicField() {
    const s = draft.song;
    const urlIn = h('input', {
      type: 'text', inputmode: 'url', autocomplete: 'off', spellcheck: 'false',
      value: isMediaRef(s.musicUrl) ? '' : s.musicUrl,
      placeholder: 'YouTube 링크 또는 MP3 주소',
      oninput: e => { s.musicUrl = e.target.value; renderInfo(); },
    });
    const fileIn = h('input', { type: 'file', accept: AUDIO_ACCEPT, class: 'visually-hidden', tabindex: '-1', 'aria-hidden': 'true' });
    const fileBtn = h('button', { type: 'button', class: 'btn btn--sm', onclick: () => fileIn.click() }, icon('music', 14), 'MP3 파일');
    const info = h('div', { class: 'source-info', 'aria-live': 'polite' });

    fileIn.addEventListener('change', () => {
      const f = fileIn.files[0];
      fileIn.value = '';
      if (!f) return;
      const problem = validateAudio(f);
      if (problem) { info.replaceChildren(h('span', { class: 'source-info__bad' }, icon('alert', 14), problem)); return; }
      s.musicFile = f;
      s.musicUrl = '';
      urlIn.value = '';
      renderInfo();
    });

    let tok = 0;
    async function renderInfo() {
      const my = ++tok;
      const hasFile = !!s.musicFile || isMediaRef(s.musicUrl);
      urlIn.disabled = hasFile;
      if (hasFile) {
        const name = s.musicFile ? s.musicFile.name : ((await getMediaInfo(s.musicUrl))?.name || '저장된 음악 파일');
        if (my !== tok) return;
        info.replaceChildren(
          h('span', { class: 'source-info__ok' }, icon('check', 14), `내 음악 파일 · ${name}`),
          h('button', { type: 'button', class: 'link-btn', onclick: () => {
            s.musicFile = null; s.musicUrl = ''; urlIn.value = ''; renderInfo(); urlIn.focus();
          } }, '빼기'));
        return;
      }
      const src = parseSource(s.musicUrl);
      if (src.kind === 'empty') info.replaceChildren(h('span', { class: 'source-info__hint' }, 'YouTube 링크나 MP3 주소를 붙여 넣거나, 내 MP3 파일을 골라 주세요.'));
      else if (src.kind === 'youtube') info.replaceChildren(h('span', { class: 'source-info__ok' }, icon('check', 14), 'YouTube 영상이에요'));
      else if (src.kind === 'audio') info.replaceChildren(h('span', { class: src.uncertain ? 'source-info__hint' : 'source-info__ok' }, icon(src.uncertain ? 'alert' : 'check', 14), src.label));
      else info.replaceChildren(h('span', { class: 'source-info__bad' }, icon('alert', 14), src.reason));
    }
    renderInfo();

    return [
      Field({ label: '음악', input: urlIn, required: true, error: errors.music,
        control: h('div', { class: 'input-row' }, urlIn, fileBtn) }),
      info, fileIn,
    ];
  }

  // ---------- CD 안쪽 이미지 (이미지·영상, 커버와 따로 저장) ----------
  function DiscImageField() {
    const fileIn = h("input", { type: "file", accept: SCENE_ACCEPT, class: "visually-hidden", tabindex: "-1", "aria-hidden": "true" });
    const preview = h("div", { class: "scene-pick__preview" });
    const info = h("div", { class: "source-info", "aria-live": "polite" });
    const pickBtn = h("button", { type: "button", class: "btn btn--sm", onclick: () => fileIn.click() }, icon("image", 14), "이미지 고르기");
    const clearBtn = h("button", { type: "button", class: "link-btn", onclick: () => { draft.discImage = null; paint(); uploader.setDiscImage(null); } }, "빼기");

    function paint(msg) {
      const v = draft.discImage;
      preview.replaceChildren(v ? SceneMedia({ value: v }) : h("span", { class: "scene-pick__empty" }, icon("image", 20)));
      preview.classList.toggle("is-empty", !v);
      clearBtn.hidden = !v;
      if (msg) info.replaceChildren(h("span", { class: "source-info__bad" }, icon("alert", 14), msg));
      else info.replaceChildren(h("span", { class: "source-info__hint" },
        v ? "CD 가운데에 이 이미지가 들어가요. 영상은 소리 없이 반복돼요." : "비워 두면 커버 이미지가 들어가요. 짧은 영상(MP4·WEBM)도 넣을 수 있어요."));
    }
    fileIn.addEventListener("change", () => {
      const f = fileIn.files[0];
      fileIn.value = "";
      if (!f) return;
      const problem = validateScene(f);
      if (problem) return paint(problem);
      draft.discImage = f;
      paint();
      uploader.setDiscImage(f);
    });
    paint();
    return [
      Field({ label: "CD 안쪽 이미지", optional: true, input: pickBtn,
        control: h("div", { class: "scene-pick" }, preview, h("div", { class: "scene-pick__actions" }, pickBtn, clearBtn)) }),
      info, fileIn,
    ];
  }

  // ---------- 입력 영역 ----------
  function renderFields() {
    const text = (key, obj, opts) => h('input', {
      type: 'text', autocomplete: 'off', value: obj[key], ...opts,
      oninput: e => { obj[key] = e.target.value; },
    });
    const desc = h('textarea', { rows: '4', maxlength: '300', placeholder: '이 노래가 그 아이에게 어떤 의미인지 적어 보세요.',
      oninput: e => { draft.description = e.target.value; } }, draft.description);

    fields.replaceChildren(
      h('fieldset', { class: 'editor__group' },
        h('legend', { class: 'editor__legend' }, 'Album'),
        Field({ label: '캐릭터 이름', required: true, error: errors.characterName,
          control: text('characterName', draft, { maxlength: '40', placeholder: '예: 유키' }) }),
        Field({ label: '앨범 제목', required: true, error: errors.albumTitle,
          control: text('albumTitle', draft, { maxlength: '60', placeholder: '예: 겨울에 남겨둔 노래' }) })),
      h('fieldset', { class: 'editor__group' },
        h('legend', { class: 'editor__legend' }, 'Song'),
        h('div', { class: 'editor__row' },
          Field({ label: '노래 제목', required: true, error: errors.title,
            control: text('title', draft.song, { maxlength: '80', placeholder: '노래 제목' }) }),
          Field({ label: '아티스트', control: text('artist', draft.song, { maxlength: '60', placeholder: '아티스트' }) })),
        ...MusicField()),
      h('fieldset', { class: 'editor__group' },
        h('legend', { class: 'editor__legend' }, 'Disc'),
        ...DiscImageField()),
      h('fieldset', { class: 'editor__group' },
        h('legend', { class: 'editor__legend' }, 'Note'),
        Field({ label: '앨범 소개', optional: true, control: desc })),
      h('div', { class: 'editor__actions' },
        h('button', { type: 'button', class: 'btn btn--ghost', onclick: cancel }, '취소'),
        h('button', { type: 'button', class: 'btn btn--primary', onclick: save, disabled: saving },
          saving ? '저장 중…' : (isEdit ? '수정 완료' : '앨범 만들기'))));
  }

  function validate() {
    const e = {};
    if (!draft.characterName.trim()) e.characterName = '캐릭터 이름을 입력해 주세요.';
    if (!draft.albumTitle.trim()) e.albumTitle = '앨범 제목을 입력해 주세요.';
    const s = draft.song;
    if (!s.title.trim()) e.title = '노래 제목을 입력해 주세요.';
    if (!s.musicFile && !s.musicUrl.trim()) e.music = '음악 링크를 넣거나 MP3 파일을 골라 주세요.';
    else if (!s.musicFile) {
      const src = parseSource(s.musicUrl);
      if (src.kind === 'unsupported' || src.kind === 'invalid') e.music = src.reason;
    }
    return Object.keys(e).length ? e : null;
  }

  async function cancel() {
    const ok = await confirmModal({
      title: isEdit ? '수정을 그만둘까요?' : '앨범 만들기를 그만둘까요?',
      message: '저장하지 않은 내용은 사라져요.',
      confirmLabel: '나가기', cancelLabel: '계속 쓰기',
    });
    if (ok) location.hash = isEdit ? `#/album/${album.id}` : '#/';
  }

  async function save() {
    const e = validate();
    if (e) {
      errors = e;
      renderFields();
      requestAnimationFrame(() => {
        const bad = fields.querySelector('[aria-invalid="true"]');
        bad?.focus({ preventScroll: true });
        bad?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      toast('빠진 항목이 있어요.', 'error');
      return;
    }
    errors = {};
    saving = true;
    renderFields();
    try {
      const saved = await saveAlbum(draft);
      player.refreshAlbum(saved);
      toast(isEdit ? '앨범을 고쳤어요.' : '새 앨범을 만들었어요.');
      location.hash = `#/album/${saved.id}`;
    } catch (err) {
      console.error(err);
      saving = false;
      renderFields();
      toast('저장하지 못했어요. 브라우저 저장 공간이 부족한지 확인해 주세요.', 'error');
    }
  }

  if (draft.discImage) uploader.setDiscImage(draft.discImage);
  renderFields();
  return el;
}
