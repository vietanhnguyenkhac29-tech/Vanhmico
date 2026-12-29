/**
 * VANHMICO - Điều khiển trang Ký hiệu tay (sign-language.html)
 * Tái sử dụng mirror.js, audio.js, storage.js, dom.js, cleanup.js.
 */

import { playSample, stopAllAudio } from '../shared/audio.js';
import { createMirrorController } from '../shared/mirror.js';
import { createHandTrackerController, evaluateHandPose } from '../shared/hand-tracker.js';
import { loadSettings, saveSettings } from '../shared/storage.js';
import { applyDisplayPreferences, getLangMeta, loadLocalizedData, t } from '../shared/i18n.js';
import { lookupEnglishPhonetic } from '../shared/free-apis.js';
import { createEl, fetchLocalJson, isSafeLocalMediaUrl, renderScienceNote, showToast } from '../shared/dom.js';
import { registerCleanup } from '../shared/cleanup.js';
import { registerServiceWorker } from '../shared/pwa.js';

const groupChipsEl = document.getElementById('groupChips');
const speedButtons = Array.from(document.querySelectorAll('[data-speed]'));
const signProgressEl = document.getElementById('signProgress');
const statusBannerEl = document.getElementById('statusBanner');
const scienceNoteContainerEl = document.getElementById('scienceNoteContainer');
const translationBoxEl = document.getElementById('translationBox');
const translatedWordEl = document.getElementById('translatedWord');
const translatedIpaEl = document.getElementById('translatedIpa');
const listenTranslatedBtn = document.getElementById('listenTranslatedBtn');
const signStageEl = document.getElementById('signStage');
const signGroupBadgeEl = document.getElementById('signGroupBadge');
const signTitleEl = document.getElementById('signTitle');
const signDemoFrameEl = document.getElementById('signDemoFrame');
const signStepsEl = document.getElementById('signSteps');
const signTipEl = document.getElementById('signTip');
const signGridEl = document.getElementById('signGrid');

const speakSignBtn = document.getElementById('speakSignBtn');
const pauseLoopBtn = document.getElementById('pauseLoopBtn');
const pauseLoopLabel = document.getElementById('pauseLoopLabel');
const prevSignBtn = document.getElementById('prevSignBtn');
const nextSignBtn = document.getElementById('nextSignBtn');

const mirrorPanelEl = document.getElementById('mirrorPanel');
const mirrorVideoEl = document.getElementById('mirrorVideo');
const handCanvasEl = document.getElementById('handCanvas');
const mirrorPlaceholderEl = document.getElementById('mirrorPlaceholder');
const mirrorToggleBtn = document.getElementById('mirrorToggleBtn');
const handTrackToggleBtn = document.getElementById('handTrackToggleBtn');
const handTrackLabel = handTrackToggleBtn.querySelector('span');
const closeMirrorBtn = document.getElementById('closeMirrorBtn');
const handFeedbackBoxEl = document.getElementById('handFeedbackBox');
const handCountBadgeEl = document.getElementById('handCountBadge');
const poseScoreTextEl = document.getElementById('poseScoreText');
const poseMeterFillEl = document.getElementById('poseMeterFill');
const handFeedbackHintEl = document.getElementById('handFeedbackHint');
const fingerPillEls = Array.from(document.querySelectorAll('[data-finger]'));

const settings = loadSettings();
applyDisplayPreferences(settings);
const activeLang = settings.language || 'vi';
const activeLangMeta = getLangMeta(activeLang);
let currentTranslation = { text: '', audioUrl: null };
let translationSeq = 0;

let groups = [];
let allItems = [];
let filteredItems = [];
let currentGroupId = settings.lastSignGroup || 'all';
let currentIndex = 0;
let currentSpeed = settings.signSpeed || 0.75; // Mặc định chậm 0.75x theo kế hoạch
let loopPaused = false;
let stepIndex = 0;
let loopTimer = null;

const mirror = createMirrorController(mirrorVideoEl, mirrorPlaceholderEl);
let matchedHoldStart = 0;
let celebratedItemId = null;

function setHandTrackLabel(text) {
  if (handTrackLabel) {
    handTrackLabel.textContent = text;
  } else {
    handTrackToggleBtn.textContent = text;
  }
}

function formatSpeedBadge(speed) {
  const n = Number(speed);
  return `↻ ${Number.isInteger(n) ? n.toFixed(1) : n}x`;
}

function resetHandFeedback() {
  handCountBadgeEl.textContent = t(activeLang, 'noHandDetected');
  poseScoreTextEl.textContent = '0%';
  poseMeterFillEl.style.width = '0%';
  handFeedbackBoxEl.classList.remove('is-matched');
  handFeedbackHintEl.textContent = t(activeLang, 'handStartHint');
  fingerPillEls.forEach((pill) => pill.classList.remove('is-open'));
  matchedHoldStart = 0;
}

const handTracker = createHandTrackerController({
  videoEl: mirrorVideoEl,
  canvasEl: handCanvasEl,
  onStatusChange: ({ state }) => {
    if (state === 'loading') {
      handFeedbackBoxEl.hidden = false;
      handFeedbackHintEl.textContent = t(activeLang, 'handLoadingMsg');
      handTrackToggleBtn.disabled = true;
    } else if (state === 'running') {
      handTrackToggleBtn.disabled = false;
      handTrackToggleBtn.setAttribute('aria-pressed', 'true');
      handTrackToggleBtn.classList.add('big-btn--active');
      setHandTrackLabel(t(activeLang, 'handTrackStopBtn'));
      handCanvasEl.hidden = false;
      handFeedbackBoxEl.hidden = false;
      handFeedbackHintEl.textContent = t(activeLang, 'handStartHint');
    } else if (state === 'error') {
      handTrackToggleBtn.disabled = false;
      handTrackToggleBtn.setAttribute('aria-pressed', 'false');
      handTrackToggleBtn.classList.remove('big-btn--active');
      setHandTrackLabel(t(activeLang, 'handTrackBtn'));
      handCanvasEl.hidden = true;
      handFeedbackBoxEl.hidden = false;
      handFeedbackHintEl.textContent = t(activeLang, 'handLoadErrorMsg');
    }
  },
  onFrameResult: ({ handCount, analyzedHands, isWaving, stopped }) => {
    if (stopped) {
      resetHandFeedback();
      return;
    }

    handCountBadgeEl.textContent = handCount === 0
      ? t(activeLang, 'noHandDetected')
      : handCount === 1
        ? t(activeLang, 'oneHandDetected')
        : t(activeLang, 'twoHandsDetected');

    const firstHand = analyzedHands[0] || null;
    fingerPillEls.forEach((pill) => {
      const key = pill.dataset.finger;
      pill.classList.toggle('is-open', Boolean(firstHand && firstHand.fingers[key]));
    });

    const item = getCurrentItem();
    const evaluation = evaluateHandPose(item?.handPose, analyzedHands, isWaving, activeLang);
    poseScoreTextEl.textContent = `${evaluation.score}%`;
    poseMeterFillEl.style.width = `${evaluation.score}%`;
    handFeedbackHintEl.textContent = evaluation.hint;
    handFeedbackBoxEl.classList.toggle('is-matched', evaluation.matched);

    if (evaluation.matched && item) {
      const now = performance.now();
      if (!matchedHoldStart) {
        matchedHoldStart = now;
      } else if (now - matchedHoldStart >= 750 && celebratedItemId !== item.id) {
        celebratedItemId = item.id;
        showToast(`✓ ${item.label}`);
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

function stopHandTrackingUi() {
  handTracker.stop();
  handCanvasEl.hidden = true;
  handTrackToggleBtn.disabled = false;
  handTrackToggleBtn.setAttribute('aria-pressed', 'false');
  handTrackToggleBtn.classList.remove('big-btn--active');
  setHandTrackLabel(t(activeLang, 'handTrackBtn'));
  resetHandFeedback();
}

function setStatus(message, variant = 'info') {
  if (!message) {
    statusBannerEl.hidden = true;
    return;
  }
  statusBannerEl.hidden = false;
  statusBannerEl.textContent = message;
  statusBannerEl.className = 'status-banner';
  if (variant === 'warn') {
    statusBannerEl.classList.add('status-banner--warn');
  } else if (variant === 'success') {
    statusBannerEl.classList.add('status-banner--success');
  }
}

function getGroupTitle(groupId) {
  const found = groups.find((g) => g.id === groupId);
  return found ? `${found.emoji} ${found.title}` : t(activeLang, 'signBadgeFallback');
}

function getCurrentItem() {
  return filteredItems[currentIndex] || null;
}

function stopLoopTimer() {
  if (loopTimer) {
    window.clearInterval(loopTimer);
    loopTimer = null;
  }
}

function startLoopTimer() {
  stopLoopTimer();
  const item = getCurrentItem();
  if (!item || loopPaused) {
    return;
  }

  const video = signDemoFrameEl.querySelector('video');
  if (video) {
    video.playbackRate = currentSpeed;
    video.play().catch(() => {});
  }

  const totalSteps = Math.max(2, (item.steps || []).length);
  const intervalMs = Math.round(1450 / currentSpeed);

  loopTimer = window.setInterval(() => {
    stepIndex = (stepIndex + 1) % totalSteps;
    highlightCurrentStep();
  }, intervalMs);
}

function highlightCurrentStep() {
  const avatar = signDemoFrameEl.querySelector('.sign-avatar');
  if (avatar) {
    avatar.classList.toggle('is-step-0', stepIndex % 2 === 0);
    avatar.classList.toggle('is-step-1', stepIndex % 2 === 1);
    const beat = avatar.querySelector('.sign-avatar__beat-label');
    if (beat) {
      beat.textContent = `${t(activeLang, 'beatLabel')} ${stepIndex + 1}`;
    }
  }

  const stepEls = signStepsEl.querySelectorAll('.sign-step');
  stepEls.forEach((el, idx) => {
    el.classList.toggle('is-active', idx === stepIndex);
  });
}

function renderSpeedButtons() {
  speedButtons.forEach((btn) => {
    const val = Number(btn.dataset.speed);
    btn.setAttribute('aria-pressed', val === currentSpeed ? 'true' : 'false');
  });
}

function renderGroupChips() {
  groupChipsEl.replaceChildren();
  groups.forEach((group) => {
    const chip = createEl('button', {
      type: 'button',
      className: 'group-chip',
      'aria-pressed': group.id === currentGroupId ? 'true' : 'false'
    }, [
      createEl('span', { 'aria-hidden': 'true', text: group.emoji }),
      createEl('span', { text: group.title })
    ]);

    chip.addEventListener('click', () => {
      currentGroupId = group.id;
      currentIndex = 0;
      saveSettings({ lastSignGroup: currentGroupId });
      applyFilter();
    });

    groupChipsEl.appendChild(chip);
  });
}

function renderDemoFrame(item) {
  signDemoFrameEl.replaceChildren();

  if (item.video && isSafeLocalMediaUrl(item.video)) {
    const video = createEl('video', {
      src: item.video,
      loop: true,
      muted: true,
      playsInline: true,
      autoplay: !loopPaused
    });
    video.playbackRate = currentSpeed;
    signDemoFrameEl.appendChild(video);
    return;
  }

  const badge = createEl('span', {
    className: 'sign-avatar__loop-badge',
    text: formatSpeedBadge(currentSpeed)
  });

  const avatar = createEl('div', { className: 'sign-avatar is-step-0' }, [
    createEl('span', { className: 'sign-avatar__emoji', 'aria-hidden': 'true', text: item.emoji || '✋' }),
    createEl('span', { className: 'sign-avatar__beat-label', text: `${t(activeLang, 'beatLabel')} 1` })
  ]);

  signDemoFrameEl.appendChild(badge);
  signDemoFrameEl.appendChild(avatar);
}

function renderCurrentSign() {
  const item = getCurrentItem();
  if (!item) {
    return;
  }

  stepIndex = 0;
  matchedHoldStart = 0;
  celebratedItemId = null;
  signGroupBadgeEl.textContent = getGroupTitle(item.group);
  signTitleEl.textContent = item.label;
  signProgressEl.textContent = `${currentIndex + 1} / ${filteredItems.length}`;

  renderDemoFrame(item);

  signStepsEl.replaceChildren();
  (item.steps || []).forEach((stepText, idx) => {
    const li = createEl('li', {
      className: idx === 0 ? 'sign-step is-active' : 'sign-step'
    }, [
      createEl('span', { className: 'sign-step__num', text: String(idx + 1) }),
      createEl('span', { text: stepText })
    ]);
    signStepsEl.appendChild(li);
  });

  if (item.tip) {
    signTipEl.hidden = false;
    signTipEl.textContent = `${t(activeLang, 'tipPrefix')} ${item.tip}`;
  } else {
    signTipEl.hidden = true;
  }

  prevSignBtn.disabled = currentIndex === 0;
  nextSignBtn.disabled = currentIndex >= filteredItems.length - 1;

  renderSignGrid();
  updateSignPhoneticHint(item);
  startLoopTimer();
}

async function updateSignPhoneticHint(item) {
  const seq = ++translationSeq;
  currentTranslation = { text: '', audioUrl: null };

  if (!settings.enableLearningApi || activeLang !== 'en' || !item?.label) {
    translationBoxEl.hidden = true;
    return;
  }

  const dic = await lookupEnglishPhonetic(item.label);
  if (seq !== translationSeq || !dic.ok || !dic.phonetic) {
    translationBoxEl.hidden = true;
    return;
  }

  currentTranslation.text = item.label;
  currentTranslation.audioUrl = dic.audioUrl || null;
  translatedWordEl.textContent = item.label;
  translatedIpaEl.textContent = `IPA: ${dic.phonetic}`;
  translationBoxEl.hidden = false;
}

function renderSignGrid() {
  signGridEl.replaceChildren();
  filteredItems.forEach((item, idx) => {
    const tile = createEl('button', {
      type: 'button',
      className: 'sign-tile',
      'aria-current': idx === currentIndex ? 'true' : 'false'
    }, [
      createEl('span', { className: 'sign-tile__emoji', 'aria-hidden': 'true', text: item.emoji || '✋' }),
      createEl('span', { text: item.label })
    ]);

    tile.addEventListener('click', () => {
      stopAllAudio();
      currentIndex = idx;
      renderCurrentSign();
      signStageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    signGridEl.appendChild(tile);
  });
}

function applyFilter() {
  if (currentGroupId === 'all') {
    filteredItems = allItems.slice();
  } else {
    filteredItems = allItems.filter((item) => item.group === currentGroupId);
  }
  if (filteredItems.length === 0) {
    filteredItems = allItems.slice();
    currentGroupId = 'all';
  }
  renderGroupChips();
  renderCurrentSign();
}

function setMirrorUi(open) {
  mirrorPanelEl.hidden = !open;
  signStageEl.classList.toggle('is-mirror-open', open);
  mirrorToggleBtn.setAttribute('aria-pressed', open ? 'true' : 'false');
  mirrorToggleBtn.classList.toggle('big-btn--active', open);
}

speedButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    currentSpeed = Number(btn.dataset.speed);
    saveSettings({ signSpeed: currentSpeed });
    renderSpeedButtons();

    const badge = signDemoFrameEl.querySelector('.sign-avatar__loop-badge');
    if (badge) {
      badge.textContent = formatSpeedBadge(currentSpeed);
    }
    startLoopTimer();
    showToast(`${t(activeLang, 'toastSignSpeed')} ${formatSpeedBadge(currentSpeed).replace('↻ ', '')}`);
  });
});

speakSignBtn.addEventListener('click', async () => {
  const item = getCurrentItem();
  if (!item) {
    return;
  }
  await playSample({
    text: item.label,
    audioUrl: item.audio || null,
    rate: Math.min(currentSpeed, 1.0),
    lang: activeLangMeta.speechLang,
    moduleName: 'signLanguage',
    itemId: item.id
  });
});

listenTranslatedBtn.addEventListener('click', async () => {
  if (!currentTranslation.text) {
    return;
  }
  await playSample({
    text: currentTranslation.text,
    audioUrl: currentTranslation.audioUrl,
    rate: Math.min(currentSpeed, 1.0),
    lang: activeLangMeta.speechLang
  });
});

pauseLoopBtn.addEventListener('click', () => {
  loopPaused = !loopPaused;
  pauseLoopBtn.setAttribute('aria-pressed', loopPaused ? 'true' : 'false');
  pauseLoopLabel.textContent = loopPaused ? t(activeLang, 'resume') : t(activeLang, 'pause');

  const video = signDemoFrameEl.querySelector('video');
  if (video) {
    if (loopPaused) {
      video.pause();
    } else {
      video.play().catch(() => {});
    }
  }

  if (loopPaused) {
    stopLoopTimer();
  } else {
    startLoopTimer();
  }
});

mirrorToggleBtn.addEventListener('click', async () => {
  const res = await mirror.toggle();
  if (!res.ok) {
    stopHandTrackingUi();
    handFeedbackBoxEl.hidden = true;
    setMirrorUi(false);
    setStatus(res.message, 'warn');
    return;
  }
  setMirrorUi(res.active);
  if (!res.active) {
    stopHandTrackingUi();
    handFeedbackBoxEl.hidden = true;
  } else {
    handFeedbackBoxEl.hidden = false;
    resetHandFeedback();
    handFeedbackHintEl.textContent = t(activeLang, 'handStartHint');
  }
});

handTrackToggleBtn.addEventListener('click', async () => {
  if (!mirror.isActive()) {
    const camRes = await mirror.start();
    if (!camRes.ok) {
      setStatus(camRes.message, 'warn');
      showToast(camRes.message);
      return;
    }
    setMirrorUi(true);
  }

  if (handTracker.isRunning()) {
    stopHandTrackingUi();
    handFeedbackHintEl.textContent = t(activeLang, 'handPausedHint');
    return;
  }

  await handTracker.start();
});

closeMirrorBtn.addEventListener('click', () => {
  stopHandTrackingUi();
  handFeedbackBoxEl.hidden = true;
  mirror.stop();
  setMirrorUi(false);
});

prevSignBtn.addEventListener('click', () => {
  if (currentIndex > 0) {
    stopAllAudio();
    currentIndex -= 1;
    renderCurrentSign();
  }
});

nextSignBtn.addEventListener('click', () => {
  if (currentIndex < filteredItems.length - 1) {
    stopAllAudio();
    currentIndex += 1;
    renderCurrentSign();
  }
});

registerCleanup((reason) => {
  stopLoopTimer();
  stopHandTrackingUi();
  handFeedbackBoxEl.hidden = true;
  mirror.stop();
  setMirrorUi(false);
  if (reason === 'unload') {
    handTracker.destroy();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !loopPaused && filteredItems.length > 0) {
    startLoopTimer();
  }
});

function applySignLocale(baseGroups, baseItems, baseMethodology, bundle) {
  const loc = bundle?.signLanguage;
  if (!loc) {
    return { groups: baseGroups, items: baseItems, methodology: baseMethodology };
  }
  const mergedGroups = baseGroups.map((g) => ({
    ...g,
    title: loc.groups?.[g.id] || g.title
  }));
  const mergedItems = baseItems.map((item) => {
    const itLoc = loc.items?.[item.id];
    return itLoc ? { ...item, ...itLoc } : item;
  });
  return {
    groups: mergedGroups,
    items: mergedItems,
    methodology: loc.methodology || baseMethodology
  };
}

async function init() {
  renderSpeedButtons();
  registerServiceWorker();

  try {
    const [data, bundle] = await Promise.all([
      fetchLocalJson('data/sign-language.json'),
      loadLocalizedData(activeLang)
    ]);
    const localized = applySignLocale(
      Array.isArray(data.groups) ? data.groups : [],
      Array.isArray(data.items) ? data.items : [],
      data.methodology,
      bundle
    );
    groups = localized.groups;
    allItems = localized.items;
    renderScienceNote(scienceNoteContainerEl, localized.methodology, {
      tipsHeading: t(activeLang, 'scienceTipsHeading'),
      sourcesHeading: t(activeLang, 'scienceSourcesHeading')
    });
    if (!groups.some((g) => g.id === currentGroupId)) {
      currentGroupId = 'all';
    }
    applyFilter();
  } catch {
    setStatus(t(activeLang, 'signLoadError'), 'warn');
  }
}

init();
