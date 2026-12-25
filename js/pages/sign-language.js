/**
 * VANHMICO - Điều khiển trang Ký hiệu tay (sign-language.html)
 * Tái sử dụng mirror.js, audio.js, storage.js, dom.js, cleanup.js.
 */

import { playSample, stopAllAudio } from '../shared/audio.js';
import { createMirrorController } from '../shared/mirror.js';
import { loadSettings, saveSettings } from '../shared/storage.js';
import { createEl, fetchLocalJson, isSafeLocalMediaUrl, showToast } from '../shared/dom.js';
import { registerCleanup } from '../shared/cleanup.js';
import { registerServiceWorker } from '../shared/pwa.js';

const groupChipsEl = document.getElementById('groupChips');
const speedButtons = Array.from(document.querySelectorAll('[data-speed]'));
const signProgressEl = document.getElementById('signProgress');
const statusBannerEl = document.getElementById('statusBanner');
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
const mirrorPlaceholderEl = document.getElementById('mirrorPlaceholder');
const mirrorToggleBtn = document.getElementById('mirrorToggleBtn');
const closeMirrorBtn = document.getElementById('closeMirrorBtn');

const settings = loadSettings();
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
  return found ? `${found.emoji} ${found.title}` : 'Ký hiệu';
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
      beat.textContent = `Nhịp ${stepIndex + 1}`;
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
    text: `↻ ${currentSpeed}x`
  });

  const avatar = createEl('div', { className: 'sign-avatar is-step-0' }, [
    createEl('span', { className: 'sign-avatar__emoji', 'aria-hidden': 'true', text: item.emoji || '✋' }),
    createEl('span', { className: 'sign-avatar__beat-label', text: 'Nhịp 1' })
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
    signTipEl.textContent = `Mẹo nhỏ: ${item.tip}`;
  } else {
    signTipEl.hidden = true;
  }

  prevSignBtn.disabled = currentIndex === 0;
  nextSignBtn.disabled = currentIndex >= filteredItems.length - 1;

  renderSignGrid();
  startLoopTimer();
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
      badge.textContent = `↻ ${currentSpeed}x`;
    }
    startLoopTimer();
    showToast(`Tốc độ lặp: ${currentSpeed}x`);
  });
});

speakSignBtn.addEventListener('click', async () => {
  const item = getCurrentItem();
  if (!item) {
    return;
  }
  await playSample({ text: item.label, audioUrl: item.audio || null, rate: Math.min(currentSpeed, 1.0) });
});

pauseLoopBtn.addEventListener('click', () => {
  loopPaused = !loopPaused;
  pauseLoopBtn.setAttribute('aria-pressed', loopPaused ? 'true' : 'false');
  pauseLoopLabel.textContent = loopPaused ? 'Tiếp tục' : 'Tạm dừng';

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
    setMirrorUi(false);
    setStatus(res.message, 'warn');
    showToast(res.message);
    return;
  }
  setMirrorUi(res.active);
});

closeMirrorBtn.addEventListener('click', () => {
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

registerCleanup(stopLoopTimer);

async function init() {
  renderSpeedButtons();
  registerServiceWorker();

  try {
    const data = await fetchLocalJson('data/sign-language.json');
    groups = Array.isArray(data.groups) ? data.groups : [];
    allItems = Array.isArray(data.items) ? data.items : [];
    if (!groups.some((g) => g.id === currentGroupId)) {
      currentGroupId = 'all';
    }
    applyFilter();
  } catch {
    setStatus('Chưa tải được dữ liệu ký hiệu tay. Hãy mở trang qua máy chủ cục bộ (Live Server / localhost).', 'warn');
  }
}

init();
