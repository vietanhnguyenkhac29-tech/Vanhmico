/**
 * VANHMICO - Điều khiển trang chủ (index.html)
 */

import { attachLongPress } from '../shared/long-press.js';
import { loadSettings, saveSettings, resetSettings } from '../shared/storage.js';
import { applyDisplayPreferences, t } from '../shared/i18n.js';
import { clearApiCache } from '../shared/free-apis.js';
import { registerServiceWorker, setupInstallPrompt } from '../shared/pwa.js';
import { showToast, trapModalFocus } from '../shared/dom.js';

const lockBtn = document.getElementById('companionLockBtn');
const modal = document.getElementById('companionModal');
const closeBtn = document.getElementById('closeCompanionModal');
const doneBtn = document.getElementById('doneCompanionModal');
const clearCacheBtn = document.getElementById('clearCacheBtn');
const resetBtn = document.getElementById('resetSettingsBtn');
const offlineStatusText = document.getElementById('offlineStatusText');
const installBar = document.getElementById('installBar');
const installPwaBtn = document.getElementById('installPwaBtn');

function parseSettingValue(raw, type) {
  if (type === 'number') {
    return Number(raw);
  }
  if (type === 'boolean') {
    return raw === 'true';
  }
  return raw;
}

function syncSettingButtons(settings) {
  const buttons = modal.querySelectorAll('[data-setting]');
  buttons.forEach((btn) => {
    const key = btn.dataset.setting;
    const value = parseSettingValue(btn.dataset.value, btn.dataset.type || 'number');
    const active = settings[key] === value;
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function openModal() {
  syncSettingButtons(loadSettings());
  modal.hidden = false;
  closeBtn.focus();
}

function closeModal() {
  modal.hidden = true;
  lockBtn.focus();
}

// Áp dụng cài đặt hiển thị & ngôn ngữ ngay khi vào trang
applyDisplayPreferences(loadSettings());

attachLongPress(lockBtn, {
  durationMs: 3000,
  onComplete: () => {
    showToast(t(loadSettings().language, 'toastCompanionOpen'));
    openModal();
  },
  onCancel: () => {
    showToast(t(loadSettings().language, 'toastHold3s'));
  }
});

modal.addEventListener('click', (event) => {
  if (event.target === modal) {
    closeModal();
    return;
  }

  const btn = event.target.closest('[data-setting]');
  if (!btn) {
    return;
  }

  const key = btn.dataset.setting;
  const value = parseSettingValue(btn.dataset.value, btn.dataset.type || 'number');
  const updated = saveSettings({ [key]: value });
  syncSettingButtons(updated);
  applyDisplayPreferences(updated);
  showToast(t(updated.language, 'toastSaved'));
});

closeBtn.addEventListener('click', closeModal);
doneBtn.addEventListener('click', closeModal);

document.addEventListener('keydown', (event) => {
  if (!modal.hidden) {
    if (event.key === 'Escape') {
      closeModal();
    } else {
      trapModalFocus(modal, event);
    }
  }
});

clearCacheBtn.addEventListener('click', () => {
  clearApiCache();
  showToast(t(loadSettings().language, 'toastCacheCleared'));
});

resetBtn.addEventListener('click', () => {
  const defaults = resetSettings();
  syncSettingButtons(defaults);
  applyDisplayPreferences(defaults);
  showToast(t(defaults.language, 'toastReset'));
});

registerServiceWorker(offlineStatusText);
setupInstallPrompt(installBar, installPwaBtn);
