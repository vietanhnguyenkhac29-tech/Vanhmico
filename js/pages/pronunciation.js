/**
 * VANHMICO - Điều khiển trang Luyện phát âm (pronunciation.html)
 */

import { playSample, stopAllAudio, isSpeechSupported } from '../shared/audio.js';
import { createMirrorController } from '../shared/mirror.js';
import { createMouthTrackerController, evaluateMouthShape } from '../shared/mouth-tracker.js';
import { createRecorderController } from '../shared/recorder.js';
import { loadSettings, saveSettings } from '../shared/storage.js';
import { applyDisplayPreferences, getLangMeta, loadLocalizedData, t } from '../shared/i18n.js';
import { lookupEnglishPhonetic } from '../shared/free-apis.js';
import { createEl, fetchLocalJson, isSafeLocalMediaUrl, renderScienceNote, showToast } from '../shared/dom.js';
import { registerCleanup } from '../shared/cleanup.js';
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
const mouthCanvasEl = document.getElementById('mouthCanvas');
const mirrorPlaceholderEl = document.getElementById('mirrorPlaceholder');
const mirrorToggleBtn = document.getElementById('mirrorToggleBtn');
const mouthTrackToggleBtn = document.getElementById('mouthTrackToggleBtn');
const closeMirrorBtn = document.getElementById('closeMirrorBtn');
const mouthFeedbackBoxEl = document.getElementById('mouthFeedbackBox');
const mouthFaceBadgeEl = document.getElementById('mouthFaceBadge');
const mouthScoreTextEl = document.getElementById('mouthScoreText');
const mouthMeterFillEl = document.getElementById('mouthMeterFill');
const mouthFeedbackHintEl = document.getElementById('mouthFeedbackHint');
const mouthOpenValueEl = document.getElementById('mouthOpenValue');
const mouthWidthValueEl = document.getElementById('mouthWidthValue');
const mouthShapeValueEl = document.getElementById('mouthShapeValue');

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
let matchedHoldStart = 0;
let celebratedItemId = null;

function setMouthTrackBtnLabel(key) {
  const span = mouthTrackToggleBtn.querySelector('span');
  if (span) {
    span.setAttribute('data-i18n', key);
    span.textContent = t(activeLang, key);
  } else {
    mouthTrackToggleBtn.textContent = t(activeLang, key);
  }
}

function resetMouthFeedback() {
  mouthFaceBadgeEl.textContent = t(activeLang, 'noFaceDetected');
  mouthScoreTextEl.textContent = '0%';
  mouthMeterFillEl.style.width = '0%';
  mouthFeedbackBoxEl.classList.remove('is-matched');
  mouthFeedbackHintEl.textContent = t(activeLang, 'mouthStartHint');
  mouthOpenValueEl.textContent = '—';
  mouthWidthValueEl.textContent = '—';
  mouthShapeValueEl.textContent = '—';
  matchedHoldStart = 0;
}

function openLevelLabel(openLevel) {
  if (openLevel === 'closed') return t(activeLang, 'openClosed');
  if (openLevel === 'open') return t(activeLang, 'openWide');
  return t(activeLang, 'openSlightly');
}

function shapeStateLabel(shapeState) {
  if (shapeState === 'pucker') return t(activeLang, 'shapePucker');
  if (shapeState === 'round') return t(activeLang, 'shapeRound');
  if (shapeState === 'wide') return t(activeLang, 'shapeWide');
  if (shapeState === 'smile') return t(activeLang, 'shapeSmile');
  return t(activeLang, 'shapeNeutral');
}

const mouthTracker = createMouthTrackerController({
  videoEl: mirrorVideoEl,
  canvasEl: mouthCanvasEl,
  onStatusChange: ({ state, messageKey }) => {
    if (state === 'loading') {
      mouthFeedbackBoxEl.hidden = false;
      mouthFeedbackHintEl.textContent = t(activeLang, messageKey || 'mouthLoading');
      mouthTrackToggleBtn.disabled = true;
    } else if (state === 'running') {
      mouthTrackToggleBtn.disabled = false;
      mouthTrackToggleBtn.setAttribute('aria-pressed', 'true');
      mouthTrackToggleBtn.classList.add('big-btn--active');
      setMouthTrackBtnLabel('mouthTrackStopBtn');
      mouthCanvasEl.hidden = false;
      mouthFeedbackBoxEl.hidden = false;
      mouthFeedbackHintEl.textContent = t(activeLang, messageKey || 'mouthRunning');
    } else if (state === 'error') {
      mouthTrackToggleBtn.disabled = false;
      mouthTrackToggleBtn.setAttribute('aria-pressed', 'false');
      mouthTrackToggleBtn.classList.remove('big-btn--active');
      setMouthTrackBtnLabel('mouthTrackBtn');
      mouthCanvasEl.hidden = true;
      mouthFeedbackBoxEl.hidden = false;
      mouthFeedbackHintEl.textContent = t(activeLang, messageKey || 'mouthLoadError');
    }
  },
  onFrameResult: ({ faceDetected, mouthInfo, stopped }) => {
    if (stopped) {
      resetMouthFeedback();
      return;
    }

    mouthFaceBadgeEl.textContent = faceDetected
      ? t(activeLang, 'faceDetected')
      : t(activeLang, 'noFaceDetected');

    if (mouthInfo) {
      mouthOpenValueEl.textContent = openLevelLabel(mouthInfo.openLevel);
      mouthWidthValueEl.textContent = `${Math.round(mouthInfo.mwr * 100)}%`;
      mouthShapeValueEl.textContent = shapeStateLabel(mouthInfo.shapeState);
    } else {
      mouthOpenValueEl.textContent = '—';
      mouthWidthValueEl.textContent = '—';
      mouthShapeValueEl.textContent = '—';
    }

    const item = getCurrentItem();
    const evaluation = evaluateMouthShape(item?.mouthShape, mouthInfo, activeLang);
    mouthScoreTextEl.textContent = `${evaluation.score}%`;
    mouthMeterFillEl.style.width = `${evaluation.score}%`;
    mouthFeedbackHintEl.textContent = evaluation.hint;
    mouthFeedbackBoxEl.classList.toggle('is-matched', evaluation.matched);

    if (evaluation.matched && item) {
      const now = performance.now();
      if (!matchedHoldStart) {
        matchedHoldStart = now;
      } else if (now - matchedHoldStart >= 750 && celebratedItemId !== item.id) {
        celebratedItemId = item.id;
        showToast(`✓ ${item.text}`);
        if (navigator.vibrate) {
          try {
            navigator.vibrate(35);
          } catch {
            // Bỏ qua
          }
        }
      }
    } else {
      matchedHoldStart = 0;
    }
  }
});

function stopMouthTrackingUi() {
  mouthTracker.stop();
  mouthCanvasEl.hidden = true;
  mouthTrackToggleBtn.disabled = false;
  mouthTrackToggleBtn.setAttribute('aria-pressed', 'false');
  mouthTrackToggleBtn.classList.remove('big-btn--active');
  setMouthTrackBtnLabel('mouthTrackBtn');
  resetMouthFeedback();
}
const recorder = createRecorderController({
  onStateChange: ({ state, hasRecording }) => {
    const recording = state === 'recording';
    recordBtn.classList.toggle('is-recording', recording);
    recordBtn.setAttribute('aria-pressed', recording ? 'true' : 'false');
    recordBtnLabel.textContent = recording ? t(activeLang, 'stopRecord') : t(activeLang, 'record');
    playbackBtn.disabled = recording || !hasRecording;

    if (recording) {
      setStatus(t(activeLang, 'statusListening'), 'warn');
    } else if (state === 'recorded') {
      setStatus(t(activeLang, 'statusRecorded'), 'success');
    } else if (state === 'playing') {
      setStatus(t(activeLang, 'statusPlayingBack'), 'info');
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
  svg.setAttribute('aria-label', t(activeLang, 'mouthSvgAria'));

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
      alt: t(activeLang, 'illustrationAltFor').replace('{word}', item.text)
    });
    illustrationBoxEl.appendChild(img);
  } else {
    illustrationBoxEl.appendChild(
      createEl('span', { className: 'visual-box__emoji', 'aria-hidden': 'true', text: item.emoji || '💬' })
    );
  }
  illustrationBoxEl.appendChild(createEl('span', { className: 'visual-box__caption', text: t(activeLang, 'illustrationCaption') }));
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
  matchedHoldStart = 0;
  celebratedItemId = null;

  if (item.syllables && item.syllables !== item.text) {
    lessonSyllablesEl.textContent = item.syllables;
    lessonSyllablesEl.hidden = false;
  } else {
    lessonSyllablesEl.hidden = true;
  }

  lessonCueEl.textContent = item.cue || '';
  audioSourceHintEl.textContent = item.audio
    ? t(activeLang, 'voiceFileHint')
    : settings.voiceMode === 'device'
      ? (isSpeechSupported() ? t(activeLang, 'voiceDeviceHint') : t(activeLang, 'voiceNoneHint'))
      : t(activeLang, 'voiceAiHint');

  renderIllustration(item);
  renderMouthVisual(item);
  updatePhoneticHint(item);
  setStatus('');

  prevBtn.disabled = currentItemIndex === 0;
  nextBtn.disabled = currentItemIndex >= level.items.length - 1;
}

async function updatePhoneticHint(item) {
  const seq = ++translationSeq;
  currentTranslation = { text: '', audioUrl: null };

  // Toàn bộ bài tập EN / JA đã có sẵn nội dung bản địa hóa 100%.
  // Chỉ tra thêm phiên âm IPA khi ở chế độ English và bật API miễn phí.
  if (!settings.enableLearningApi || activeLang !== 'en' || !item?.text) {
    translationBoxEl.hidden = true;
    return;
  }

  const dic = await lookupEnglishPhonetic(item.speakText || item.text);
  if (seq !== translationSeq || !dic.ok || !dic.phonetic) {
    translationBoxEl.hidden = true;
    return;
  }

  currentTranslation.text = item.speakText || item.text;
  currentTranslation.audioUrl = dic.audioUrl || null;
  translatedWordEl.textContent = item.text;
  translatedIpaEl.textContent = `IPA: ${dic.phonetic}`;
  translationBoxEl.hidden = false;
}

async function handleListen() {
  const item = getCurrentItem();
  if (!item) {
    return;
  }
  if (recorder.isRecording()) {
    recorder.stopRecording();
  }
  recorder.stopPlayback();

  const svg = mouthVisualEl.querySelector('.mouth-svg');
  if (svg) {
    svg.classList.add('is-speaking');
  }
  setStatus(`${t(activeLang, 'statusSamplePlaying')} "${item.text}" (${currentSpeed}x)...`, 'info');

  const result = await playSample({
    text: item.speakText || item.text,
    audioUrl: item.audio,
    rate: currentSpeed,
    lang: activeLangMeta.speechLang,
    moduleName: 'pronunciation',
    itemId: item.id
  });

  if (svg) {
    svg.classList.remove('is-speaking');
  }

  if (result.source === 'none') {
    setStatus(t(activeLang, 'statusNoVoice'), 'warn');
  } else if (!result.stopped) {
    if (result.ok) {
      if (result.fallbackReason === 'offline') {
        setStatus(t(activeLang, 'toastVoiceFallbackOffline'), 'warn');
      } else if (result.fallbackReason === 'ai_unavailable') {
        setStatus(t(activeLang, 'toastVoiceFallbackAi'), 'warn');
      } else {
        setStatus(t(activeLang, 'statusYourTurn'), 'success');
      }
    } else {
      setStatus(t(activeLang, 'statusNoVoice'), 'warn');
    }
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
    stopMouthTrackingUi();
    mouthFeedbackBoxEl.hidden = true;
    setMirrorUi(false);
    setStatus(res.message, 'warn');
    return;
  }
  setMirrorUi(res.active);
  if (res.active) {
    mouthFeedbackBoxEl.hidden = false;
    resetMouthFeedback();
    showToast(t(activeLang, 'toastMirrorOn'));
  } else {
    stopMouthTrackingUi();
    mouthFeedbackBoxEl.hidden = true;
  }
}

mouthTrackToggleBtn.addEventListener('click', async () => {
  if (!mirror.isActive()) {
    const camRes = await mirror.start();
    if (!camRes.ok) {
      setStatus(camRes.message, 'warn');
      showToast(camRes.message);
      return;
    }
    setMirrorUi(true);
  }

  if (mouthTracker.isRunning()) {
    stopMouthTrackingUi();
    mouthFeedbackHintEl.textContent = t(activeLang, 'mouthPausedHint');
    return;
  }

  await mouthTracker.start();
});

speedButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    currentSpeed = Number(btn.dataset.speed);
    saveSettings({ pronounceSpeed: currentSpeed });
    renderSpeedButtons();

    const video = mouthVisualEl.querySelector('video');
    if (video) {
      video.playbackRate = currentSpeed;
    }
    showToast(currentSpeed < 1 ? t(activeLang, 'toastSpeedSlow') : t(activeLang, 'toastSpeedNormal'));
  });
});

listenBtn.addEventListener('click', handleListen);
listenTranslatedBtn.addEventListener('click', async () => {
  if (!currentTranslation.text) {
    return;
  }
  if (recorder.isRecording()) {
    recorder.stopRecording();
  }
  recorder.stopPlayback();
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
  stopMouthTrackingUi();
  mouthFeedbackBoxEl.hidden = true;
  mirror.stop();
  setMirrorUi(false);
});

registerCleanup((reason) => {
  stopMouthTrackingUi();
  mouthFeedbackBoxEl.hidden = true;
  mirror.stop();
  setMirrorUi(false);
  if (reason === 'unload') {
    mouthTracker.destroy();
  }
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

function applyPronunciationLocale(baseLevels, baseMethodology, bundle) {
  const loc = bundle?.pronunciation;
  if (!loc) {
    return { levels: baseLevels, methodology: baseMethodology };
  }
  const mergedLevels = baseLevels.map((lv) => {
    const lvLoc = loc.levels?.[lv.id];
    const mergedItems = (lv.items || []).map((item) => {
      const itLoc = loc.items?.[item.id];
      return itLoc ? { ...item, ...itLoc } : item;
    });
    return {
      ...lv,
      title: lvLoc?.title || lv.title,
      shortTitle: lvLoc?.shortTitle || lv.shortTitle,
      items: mergedItems
    };
  });
  return {
    levels: mergedLevels,
    methodology: loc.methodology || baseMethodology
  };
}

async function init() {
  renderSpeedButtons();
  registerServiceWorker();

  try {
    const [data, bundle] = await Promise.all([
      fetchLocalJson('data/pronunciation.json'),
      loadLocalizedData(activeLang)
    ]);
    const localized = applyPronunciationLocale(
      Array.isArray(data.levels) ? data.levels : [],
      data.methodology,
      bundle
    );
    levels = localized.levels;
    renderScienceNote(scienceNoteContainerEl, localized.methodology, {
      tipsHeading: t(activeLang, 'scienceTipsHeading'),
      sourcesHeading: t(activeLang, 'scienceSourcesHeading')
    });
    const savedIndex = levels.findIndex((lv) => lv.id === settings.lastPronounceLevel);
    currentLevelIndex = savedIndex >= 0 ? savedIndex : 0;
    renderLevelTabs();
    renderCurrentLesson();
  } catch {
    setStatus(t(activeLang, 'pronounceLoadError'), 'warn');
  }
}

init();
