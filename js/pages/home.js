/**
 * VANHMICO - Điều khiển trang chủ (index.html)
 */

import { attachLongPress } from '../shared/long-press.js';
import { loadSettings, saveSettings, resetSettings } from '../shared/storage.js';
import { applyDisplayPreferences } from '../shared/i18n.js';
import { clearApiCache } from '../shared/free-apis.js';
import { registerServiceWorker, setupInstallPrompt } from '../shared/pwa.js';
import { showToast } from '../shared/dom.js';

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
    showToast('Đã mở Cài đặt & Chế độ Người đồng hành');
    openModal();
  },
  onCancel: () => {
    showToast('Nhấn giữ đủ 3 giây để mở cài đặt nhé');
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
  showToast('Đã lưu cài đặt');
});

closeBtn.addEventListener('click', closeModal);
doneBtn.addEventListener('click', closeModal);

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !modal.hidden) {
    closeModal();
  }
});

clearCacheBtn.addEventListener('click', () => {
  clearApiCache();
  showToast('Đã xóa bộ nhớ đệm bản dịch');
});

resetBtn.addEventListener('click', () => {
  const defaults = resetSettings();
  syncSettingButtons(defaults);
  applyDisplayPreferences(defaults);
  showToast('Đã khôi phục cài đặt mặc định');
});

registerServiceWorker(offlineStatusText);
setupInstallPrompt(installBar, installPwaBtn);
