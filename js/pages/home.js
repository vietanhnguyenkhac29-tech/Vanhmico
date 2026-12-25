/**
 * VANHMICO - Điều khiển trang chủ (index.html)
 */

import { attachLongPress } from '../shared/long-press.js';
import { loadSettings, saveSettings, resetSettings } from '../shared/storage.js';
import { registerServiceWorker, setupInstallPrompt } from '../shared/pwa.js';
import { showToast } from '../shared/dom.js';

const lockBtn = document.getElementById('companionLockBtn');
const modal = document.getElementById('companionModal');
const closeBtn = document.getElementById('closeCompanionModal');
const doneBtn = document.getElementById('doneCompanionModal');
const resetBtn = document.getElementById('resetSettingsBtn');
const offlineStatusText = document.getElementById('offlineStatusText');
const installBar = document.getElementById('installBar');
const installPwaBtn = document.getElementById('installPwaBtn');

function syncSettingButtons(settings) {
  const buttons = modal.querySelectorAll('[data-setting]');
  buttons.forEach((btn) => {
    const key = btn.dataset.setting;
    const value = Number(btn.dataset.value);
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

attachLongPress(lockBtn, {
  durationMs: 3000,
  onComplete: () => {
    showToast('Đã mở Chế độ Người đồng hành');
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
  const value = Number(btn.dataset.value);
  const updated = saveSettings({ [key]: value });
  syncSettingButtons(updated);
  showToast('Đã lưu tốc độ mặc định');
});

closeBtn.addEventListener('click', closeModal);
doneBtn.addEventListener('click', closeModal);

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !modal.hidden) {
    closeModal();
  }
});

resetBtn.addEventListener('click', () => {
  const defaults = resetSettings();
  syncSettingButtons(defaults);
  showToast('Đã khôi phục cài đặt mặc định');
});

registerServiceWorker(offlineStatusText);
setupInstallPrompt(installBar, installPwaBtn);
