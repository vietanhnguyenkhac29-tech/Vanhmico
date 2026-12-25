/**
 * VANHMICO - Điều khiển trang Luyện phát âm (pronunciation.html)
 */

import { playSample, stopAllAudio, isSpeechSupported } from '../shared/audio.js';
import { createMirrorController } from '../shared/mirror.js';
import { createRecorderController } from '../shared/recorder.js';
import { loadSettings, saveSettings } from '../shared/storage.js';
import { applyDisplayPreferences, getLangMeta, t } from '../shared/i18n.js';
import { translateVietnamese, lookupEnglishPhonetic } from '../shared/free-apis.js';
import { createEl, fetchLocalJson, isSafeLocalMediaUrl, renderScienceNote, showToast } from '../shared/dom.js';
import { registerServiceWorker } from '../shared/pwa.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const levelTabsEl = document.getElementById('levelTabs');
const speedButtons = Array.from(document.querySelectorAll('[data-speed]'));
const lessonProgressEl = document.getElementById('lessonProgress');
const levelBadgeEl = document.getElementById('levelBadge');
const audioSourceHintEl = document.getElementById('audioSourceHint');
const lessonWordEl = document.getElementById('lessonWord');
const lessonSyllablesEl = document.getElementById('lessonSyllables');
const illustrationBoxEl = document.getElementById('illustrationBox');
const mouthVisualEl = document.getElementById('mouthVisual');
const lessonCueEl = document.getElementById('lessonCue');
const statusBannerEl = document.getElementById('statusBanner');
const scienceNoteContainerEl = document.getElementById('scienceNoteContainer');
const translationBoxEl = document.getElementById('translationBox');
const translatedWordEl = document.getElementById('translatedWord');
const translatedIpaEl = document.getElementById('translatedIpa');
const listenTranslatedBtn = document.getElementById('listenTranslatedBtn');

const practiceStageEl = document.getElementById('practiceStage');
const mirrorPanelEl = document.getElementById('mirrorPanel');
const mirrorVideoEl = document.getElementById('mirrorVideo');
const mirrorPlaceholderEl = document.getElementById('mirrorPlaceholder');
const mirrorToggleBtn = document.getElementById('mirrorToggleBtn');
const closeMirrorBtn = document.getElementById('closeMirrorBtn');

const listenBtn = document.getElementById('listenBtn');
const recordBtn = document.getElementById('recordBtn');
const recordBtnLabel = document.getElementById('recordBtnLabel');
const playbackBtn = document.getElementById('playbackBtn');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');

const settings = loadSettings();
applyDisplayPreferences(settings);
const activeLang = settings.language || 'vi';
const activeLangMeta = getLangMeta(activeLang);
let currentTranslation = { text: '', audioUrl: null };
let translationSeq = 0;

let levels = [];
let currentLevelIndex = 0;
let currentItemIndex = 0;
let currentSpeed = settings.pronounceSpeed || 1.0;

const mirror = createMirrorController(mirrorVideoEl, mirrorPlaceholderEl);
const recorder = createRecorderController({
  onStateChange: ({ state, hasRecording }) => {
    const recording = state === 'recording';
    recordBtn.classList.toggle('is-recording', recording);
    recordBtn.setAttribute('aria-pressed', recording ? 'true' : 'false');
    recordBtnLabel.textContent = recording ? t(activeLang, 'stopRecord') : t(activeLang, 'record');
    playbackBtn.disabled = recording || !hasRecording;

    if (recording) {
      setStatus('Đang lắng nghe giọng bạn... Nói xong bấm "Dừng thu" nhé!', 'warn');
    } else if (state === 'recorded') {
      setStatus('Thu âm xong rồi! Bạn bấm "Nghe lại" để nghe giọng của mình nhé.', 'success');
    } else if (state === 'playing') {
      setStatus('Đang phát lại giọng của bạn...', 'info');
    }
  }
});

function setStatus(message, variant = 'info') {
  if (!message) {
    statusBannerEl.hidden = true;
    return;
  }
  statusBannerEl.hidden = false;
  statusBannerEl.textContent = message;
  statusBannerEl.className = 'status-banner';
  if (variant === 'success') {
    statusBannerEl.classList.add('status-banner--success');
  } else if (variant === 'warn') {
    statusBannerEl.classList.add('status-banner--warn');
  }
}

/**
 * Tạo hình vẽ SVG cận cảnh khẩu hình miệng đơn giản, dễ nhìn (an toàn, không innerHTML).
 */
function buildMouthSvg(shape = 'neutral') {
  const shapes = {
    open: { outer: 'M18 42 Q56 10 94 42 Q56 78 18 42 Z', inner: { cx: 56, cy: 46, rx: 24, ry: 17 }, showTeeth: true, tongue: true },
    'round-wide': { outer: 'M32 42 Q56 12 80 42 Q56 74 32 42 Z', inner: { cx: 56, cy: 43, rx: 17, ry: 17 }, showTeeth: false, tongue: true },
    round: { outer: 'M38 42 Q56 18 74 42 Q56 68 38 42 Z', inner: { cx: 56, cy: 42, rx: 12, ry: 12 }, showTeeth: false, tongue: false },
    pucker: { outer: 'M42 42 Q56 26 70 42 Q56 58 42 42 Z', inner: { cx: 56, cy: 42, rx: 7, ry: 7 }, showTeeth: false, tongue: false },
    smile: { outer: 'M14 38 Q56 26 98 38 Q56 64 14 38 Z', inner: { cx: 56, cy: 43, rx: 28, ry: 8 }, showTeeth: true, tongue: false },
    wide: { outer: 'M16 40 Q56 18 96 40 Q56 68 16 40 Z', inner: { cx: 56, cy: 43, rx: 26, ry: 11 }, showTeeth: true, tongue: true },
    'closed-lip': { outer: 'M18 42 Q56 32 94 42 Q56 52 18 42 Z', inner: null, showTeeth: false, tongue: false },
    neutral: { outer: 'M24 42 Q56 26 88 42 Q56 60 24 42 Z', inner: { cx: 56, cy: 43, rx: 18, ry: 7 }, showTeeth: false, tongue: false }
  };

  const cfg = shapes[shape] || shapes.neutral;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 112 82');
  svg.setAttribute('class', 'mouth-svg');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Minh họa khẩu hình miệng');

  const faceBg = document.createElementNS(SVG_NS, 'rect');
  faceBg.setAttribute('x', '4');
  faceBg.setAttribute('y', '4');
  faceBg.setAttribute('width', '104');
  faceBg.setAttribute('height', '74');
  faceBg.setAttribute('rx', '24');
  faceBg.setAttribute('fill', '#f9dfd0');
  faceBg.setAttribute('stroke', '#e0b9a3');
  faceBg.setAttribute('stroke-width', '2');
  svg.appendChild(faceBg);

  const lips = document.createElementNS(SVG_NS, 'path');
  lips.setAttribute('d', cfg.outer);
  lips.setAttribute('fill', '#d9767a');
  lips.setAttribute('stroke', '#a2474c');
  lips.setAttribute('stroke-width', '2.5');
  lips.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(lips);

  if (cfg.inner) {
    const cavity = document.createElementNS(SVG_NS, 'ellipse');
    cavity.setAttribute('cx', String(cfg.inner.cx));
    cavity.setAttribute('cy', String(cfg.inner.cy));
    cavity.setAttribute('rx', String(cfg.inner.rx));
    cavity.setAttribute('ry', String(cfg.inner.ry));
    cavity.setAttribute('fill', '#592028');
    cavity.setAttribute('class', 'mouth-inner');
    svg.appendChild(cavity);

    if (cfg.showTeeth) {
      const teeth = document.createElementNS(SVG_NS, 'rect');
      teeth.setAttribute('x', String(cfg.inner.cx - Math.max(10, cfg.inner.rx - 5)));
      teeth.setAttribute('y', String(cfg.inner.cy - cfg.inner.ry + 2));
      teeth.setAttribute('width', String(Math.max(20, (cfg.inner.rx - 5) * 2)));
      teeth.setAttribute('height', '6');
      teeth.setAttribute('rx', '3');
      teeth.setAttribute('fill', '#fffdf8');
      svg.appendChild(teeth);
    }

    if (cfg.tongue) {
      const tongue = document.createElementNS(SVG_NS, 'ellipse');
      tongue.setAttribute('cx', String(cfg.inner.cx));
      tongue.setAttribute('cy', String(cfg.inner.cy + Math.max(4, cfg.inner.ry - 5)));
      tongue.setAttribute('rx', String(Math.max(8, cfg.inner.rx - 6)));
      tongue.setAttribute('ry', '6');
      tongue.setAttribute('fill', '#e4858d');
      svg.appendChild(tongue);
    }
  } else {
    const line = document.createElementNS(SVG_NS, 'path');
    line.setAttribute('d', 'M22 42 Q56 44 90 42');
    line.setAttribute('stroke', '#8c373d');
    line.setAttribute('stroke-width', '2.5');
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke-linecap', 'round');
    svg.appendChild(line);
  }

  return svg;
}

function getCurrentLevel() {
  return levels[currentLevelIndex] || null;
}

function getCurrentItem() {
  const level = getCurrentLevel();
  if (!level || !Array.isArray(level.items)) {
    return null;
  }
  return level.items[currentItemIndex] || null;
}

function renderSpeedButtons() {
  speedButtons.forEach((btn) => {
    const val = Number(btn.dataset.speed);
    btn.setAttribute('aria-pressed', val === currentSpeed ? 'true' : 'false');
  });
}

function renderLevelTabs() {
  levelTabsEl.replaceChildren();
  levels.forEach((level, index) => {
    const tab = createEl('button', {
      type: 'button',
      className: 'level-tab',
      role: 'tab',
      'aria-selected': index === currentLevelIndex ? 'true' : 'false',
      text: level.title
    });
    tab.addEventListener('click', () => {
      if (index === currentLevelIndex) {
        return;
      }
      stopAllAudio();
      recorder.clearRecording();
      currentLevelIndex = index;
      currentItemIndex = 0;
      saveSettings({ lastPronounceLevel: level.id });
      renderLevelTabs();
      renderCurrentLesson();
    });
    levelTabsEl.appendChild(tab);
  });
}

function renderIllustration(item) {
  illustrationBoxEl.replaceChildren();
  if (item.image && isSafeLocalMediaUrl(item.image)) {
    const img = createEl('img', {
      className: 'visual-box__img',
      src: item.image,
      alt: `Hình minh họa cho ${item.text}`
    });
    illustrationBoxEl.appendChild(img);
  } else {
    illustrationBoxEl.appendChild(
      createEl('span', { className: 'visual-box__emoji', 'aria-hidden': 'true', text: item.emoji || '💬' })
    );
  }
  illustrationBoxEl.appendChild(createEl('span', { className: 'visual-box__caption', text: 'Hình minh họa' }));
}

function renderMouthVisual(item) {
  mouthVisualEl.replaceChildren();
  if (item.video && isSafeLocalMediaUrl(item.video)) {
    const video = createEl('video', {
      className: 'visual-box__video',
      src: item.video,
      loop: true,
      muted: true,
      playsInline: true,
      autoplay: true
    });
    video.playbackRate = currentSpeed;
    mouthVisualEl.appendChild(video);
  } else {
    mouthVisualEl.appendChild(buildMouthSvg(item.mouthShape));
  }
}

function renderCurrentLesson() {
  const level = getCurrentLevel();
  const item = getCurrentItem();
  if (!level || !item) {
    return;
  }

  levelBadgeEl.textContent = level.shortTitle || level.title;
  lessonProgressEl.textContent = `${currentItemIndex + 1} / ${level.items.length}`;
  lessonWordEl.textContent = item.text;

  if (item.syllables && item.syllables !== item.text) {
    lessonSyllablesEl.textContent = item.syllables;
    lessonSyllablesEl.hidden = false;
  } else {
    lessonSyllablesEl.hidden = true;
  }

  lessonCueEl.textContent = item.cue || '';
  audioSourceHintEl.textContent = item.audio
    ? 'Giọng thu âm mẫu'
    : (isSpeechSupported() ? 'Giọng đọc tiếng Việt (dự phòng)' : 'Chế độ xem khẩu hình');

  renderIllustration(item);
  renderMouthVisual(item);
  updateTranslation(item);
  setStatus('');

  prevBtn.disabled = currentItemIndex === 0;
  nextBtn.disabled = currentItemIndex >= level.items.length - 1;
}

async function updateTranslation(item) {
  const seq = ++translationSeq;
  currentTranslation = { text: '', audioUrl: null };

  if (!settings.enableLearningApi || activeLang === 'vi' || !item?.text) {
    translationBoxEl.hidden = true;
    return;
  }

  translationBoxEl.hidden = false;
  translatedWordEl.textContent = `Đang dịch sang ${activeLangMeta.label}...`;
  translatedIpaEl.textContent = '';

  const tr = await translateVietnamese(item.speakText || item.text, activeLang);
  if (seq !== translationSeq) {
    return;
  }

  if (!tr.ok) {
    translatedWordEl.textContent = `Chưa kết nối dịch (${activeLangMeta.short})`;
    translatedIpaEl.textContent = 'Cần mạng lần đầu để lưu đệm bản dịch.';
    return;
  }

  currentTranslation.text = tr.text;
  translatedWordEl.textContent = `${activeLangMeta.short}: ${tr.text}`;

  if (activeLang === 'en') {
    const dic = await lookupEnglishPhonetic(tr.text);
    if (seq !== translationSeq) {
      return;
    }
    if (dic.ok) {
      currentTranslation.audioUrl = dic.audioUrl || null;
      translatedIpaEl.textContent = dic.phonetic
        ? `IPA: ${dic.phonetic}`
        : (tr.cached ? 'Đã lưu đệm offline' : 'Nguồn: MyMemory');
      return;
    }
  }

  translatedIpaEl.textContent = tr.cached ? 'Đã lưu đệm offline' : 'Nguồn: MyMemory Free API';
}

async function handleListen() {
  const item = getCurrentItem();
  if (!item) {
    return;
  }
  if (recorder.isRecording()) {
    recorder.stopRecording();
  }

  const svg = mouthVisualEl.querySelector('.mouth-svg');
  if (svg) {
    svg.classList.add('is-speaking');
  }
  setStatus(`Đang đọc mẫu "${item.text}" (${currentSpeed}x)...`, 'info');

  const result = await playSample({
    text: item.speakText || item.text,
    audioUrl: item.audio,
    rate: currentSpeed
  });

  if (svg) {
    svg.classList.remove('is-speaking');
  }

  if (result.source === 'none') {
    setStatus('Thiết bị chưa có giọng đọc tự động. Người đồng hành hãy đọc mẫu thật chậm cùng người tập nhé!', 'warn');
  } else if (!result.stopped) {
    setStatus('Tới lượt bạn rồi! Bấm "Thu âm" và nói theo nhé.', 'success');
  }
}

async function handleRecordToggle() {
  stopAllAudio();
  if (recorder.isRecording()) {
    recorder.stopRecording();
    return;
  }

  const res = await recorder.startRecording(12);
  if (!res.ok) {
    setStatus(res.message, 'warn');
    showToast(res.message);
  }
}

async function handlePlayback() {
  stopAllAudio();
  const res = await recorder.playRecording();
  if (!res.ok && res.message) {
    showToast(res.message);
  }
}

function setMirrorUi(open) {
  mirrorPanelEl.hidden = !open;
  practiceStageEl.classList.toggle('is-mirror-open', open);
  mirrorToggleBtn.setAttribute('aria-pressed', open ? 'true' : 'false');
  mirrorToggleBtn.classList.toggle('big-btn--active', open);
}

async function handleToggleMirror() {
  const res = await mirror.toggle();
  if (!res.ok) {
    setMirrorUi(false);
    setStatus(res.message, 'warn');
    showToast(res.message);
    return;
  }
  setMirrorUi(res.active);
  if (res.active) {
    showToast('Đã bật Gương soi — Hình ảnh chỉ ở trên máy bạn');
  }
}

speedButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    currentSpeed = Number(btn.dataset.speed);
    saveSettings({ pronounceSpeed: currentSpeed });
    renderSpeedButtons();

    const video = mouthVisualEl.querySelector('video');
    if (video) {
      video.playbackRate = currentSpeed;
    }
    showToast(currentSpeed < 1 ? 'Chế độ đọc chậm (0.6x)' : 'Chế độ đọc thường (1.0x)');
  });
});

listenBtn.addEventListener('click', handleListen);
listenTranslatedBtn.addEventListener('click', async () => {
  if (!currentTranslation.text) {
    return;
  }
  await playSample({
    text: currentTranslation.text,
    audioUrl: currentTranslation.audioUrl,
    rate: currentSpeed,
    lang: activeLangMeta.speechLang
  });
});
recordBtn.addEventListener('click', handleRecordToggle);
playbackBtn.addEventListener('click', handlePlayback);
mirrorToggleBtn.addEventListener('click', handleToggleMirror);
closeMirrorBtn.addEventListener('click', () => {
  mirror.stop();
  setMirrorUi(false);
});

prevBtn.addEventListener('click', () => {
  if (currentItemIndex > 0) {
    stopAllAudio();
    recorder.clearRecording();
    currentItemIndex -= 1;
    renderCurrentLesson();
  }
});

nextBtn.addEventListener('click', () => {
  const level = getCurrentLevel();
  if (level && currentItemIndex < level.items.length - 1) {
    stopAllAudio();
    recorder.clearRecording();
    currentItemIndex += 1;
    renderCurrentLesson();
  }
});

async function init() {
  renderSpeedButtons();
  registerServiceWorker();

  try {
    const data = await fetchLocalJson('data/pronunciation.json');
    levels = Array.isArray(data.levels) ? data.levels : [];
    renderScienceNote(scienceNoteContainerEl, data.methodology);
    const savedIndex = levels.findIndex((lv) => lv.id === settings.lastPronounceLevel);
    currentLevelIndex = savedIndex >= 0 ? savedIndex : 0;
    renderLevelTabs();
    renderCurrentLesson();
  } catch {
    setStatus('Chưa tải được dữ liệu bài tập. Hãy mở trang qua máy chủ cục bộ (Live Server / localhost).', 'warn');
  }
}

init();
