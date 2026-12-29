/**
 * VANHMICO - Điều khiển trang chủ (index.html)
 */

import { attachLongPress } from '../shared/long-press.js';
import { loadSettings, saveSettings, resetSettings } from '../shared/storage.js';
import { applyDisplayPreferences, t } from '../shared/i18n.js';
import { clearApiCache } from '../shared/free-apis.js';
import { registerServiceWorker, setupInstallPrompt } from '../shared/pwa.js';
import { showToast, trapModalFocus } from '../shared/dom.js';
import {
  clearOfflineAiCache,
  getOfflineAiCacheStatus,
  precacheOfflineAiModels
} from '../shared/mediapipe-loader.js';
import { downloadBackupFile, importBackupFile } from './aac-backup.js';
import {
  getNativeReminderEnabled,
  getTodayEncouragement,
  requestReminderPermission,
  sendTestReminderNotification,
  syncNativeReminder
} from '../shared/daily-reminder.js';

const lockBtn = document.getElementById('companionLockBtn');
const modal = document.getElementById('companionModal');
const closeBtn = document.getElementById('closeCompanionModal');
const doneBtn = document.getElementById('doneCompanionModal');
const clearCacheBtn = document.getElementById('clearCacheBtn');
const resetBtn = document.getElementById('resetSettingsBtn');
const offlineStatusText = document.getElementById('offlineStatusText');
const aiCacheStatusText = document.getElementById('aiCacheStatusText');
const precacheAiBtn = document.getElementById('precacheAiBtn');
const clearAiCacheBtn = document.getElementById('clearAiCacheBtn');
const exportBackupBtn = document.getElementById('exportBackupBtn');
const importBackupBtn = document.getElementById('importBackupBtn');
const importBackupInput = document.getElementById('importBackupInput');
const installBar = document.getElementById('installBar');
const installPwaBtn = document.getElementById('installPwaBtn');
const dailyCheerCard = document.getElementById('dailyCheerCard');
const dailyCheerTitle = document.getElementById('dailyCheerTitle');
const dailyCheerBody = document.getElementById('dailyCheerBody');
const shuffleDailyCheerBtn = document.getElementById('shuffleDailyCheerBtn');
const dailyReminderTimeInput = document.getElementById('dailyReminderTimeInput');
const testDailyReminderBtn = document.getElementById('testDailyReminderBtn');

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
  if (dailyReminderTimeInput && settings.dailyReminderTime) {
    dailyReminderTimeInput.value = settings.dailyReminderTime;
  }
}

async function renderDailyEncouragement(settings = loadSettings(), { forceShuffle = false } = {}) {
  if (!dailyCheerCard || !dailyCheerTitle || !dailyCheerBody) {
    return;
  }
  if (settings.showDailyEncouragement === false) {
    dailyCheerCard.hidden = true;
    return;
  }
  try {
    const msg = await getTodayEncouragement(settings.language || 'vi', { forceShuffle });
    if (!msg) {
      dailyCheerCard.hidden = true;
      return;
    }
    dailyCheerTitle.textContent = msg.title;
    dailyCheerBody.textContent = msg.body;
    dailyCheerCard.hidden = false;
  } catch {
    dailyCheerCard.hidden = true;
  }
}

async function refreshAiCacheStatus() {
  if (!aiCacheStatusText) {
    return;
  }
  const lang = loadSettings().language;
  const status = await getOfflineAiCacheStatus();
  if (!status.supported) {
    aiCacheStatusText.textContent = t(lang, 'aiCacheUnsupported');
    return;
  }
  if (status.ready) {
    aiCacheStatusText.textContent = t(lang, 'aiCacheStatusReady').replace('{total}', String(status.totalCount));
  } else if (status.cachedCount > 0) {
    aiCacheStatusText.textContent = t(lang, 'aiCacheStatusPartial')
      .replace('{done}', String(status.cachedCount))
      .replace('{total}', String(status.totalCount));
  } else {
    aiCacheStatusText.textContent = t(lang, 'aiCacheStatusEmpty');
  }
}

function openModal() {
  syncSettingButtons(loadSettings());
  modal.hidden = false;
  closeBtn.focus();
  refreshAiCacheStatus();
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
  refreshAiCacheStatus();

  if (key === 'language' || key === 'showDailyEncouragement') {
    renderDailyEncouragement(updated);
  }
  if (key === 'dailyReminderEnabled' || key === 'language') {
    if (key === 'dailyReminderEnabled' && value === true) {
      requestReminderPermission().finally(() => {
        syncNativeReminder(updated);
      });
      showToast(t(updated.language, 'dailyReminderEnabledToast'));
    } else if (key === 'dailyReminderEnabled' && value === false) {
      syncNativeReminder(updated);
      showToast(t(updated.language, 'dailyReminderDisabledToast'));
    } else {
      syncNativeReminder(updated);
      showToast(t(updated.language, 'toastSaved'));
    }
  } else {
    showToast(t(updated.language, 'toastSaved'));
  }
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
  refreshAiCacheStatus();
  renderDailyEncouragement(defaults);
  syncNativeReminder(defaults);
  showToast(t(defaults.language, 'toastReset'));
});

shuffleDailyCheerBtn?.addEventListener('click', () => {
  renderDailyEncouragement(loadSettings(), { forceShuffle: true });
});

dailyReminderTimeInput?.addEventListener('change', () => {
  const raw = dailyReminderTimeInput.value;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(raw)) {
    return;
  }
  const updated = saveSettings({ dailyReminderTime: raw });
  syncNativeReminder(updated);
  showToast(t(updated.language, 'toastSaved'));
});

testDailyReminderBtn?.addEventListener('click', async () => {
  const current = loadSettings();
  const lang = current.language || 'vi';
  testDailyReminderBtn.disabled = true;
  try {
    const res = await sendTestReminderNotification(lang);
    if (res.delivered === 'native') {
      showToast(t(lang, 'dailyReminderTestNativeToast'));
    } else if (res.delivered === 'web') {
      showToast(t(lang, 'dailyReminderTestWebToast'));
    } else if (res.delivered === 'denied') {
      showToast(t(lang, 'dailyReminderTestDeniedToast'));
    } else {
      showToast(`${res.message.title} — ${res.message.body}`);
    }
    if (dailyCheerCard && current.showDailyEncouragement !== false && res.message) {
      dailyCheerTitle.textContent = res.message.title;
      dailyCheerBody.textContent = res.message.body;
      dailyCheerCard.hidden = false;
    }
  } finally {
    testDailyReminderBtn.disabled = false;
  }
});

exportBackupBtn?.addEventListener('click', async () => {
  const lang = loadSettings().language;
  try {
    const res = await downloadBackupFile({ includeSettings: true });
    showToast(t(lang, 'toastBackupExported').replace('{n}', String(res.cardCount)));
  } catch {
    showToast(t(lang, 'toastBackupError'));
  }
});

importBackupBtn?.addEventListener('click', () => {
  importBackupInput?.click();
});

importBackupInput?.addEventListener('change', async () => {
  const file = importBackupInput.files?.[0];
  importBackupInput.value = '';
  if (!file) {
    return;
  }
  const lang = loadSettings().language;
  try {
    const res = await importBackupFile(file, { restoreSettings: true });
    if (!res.ok) {
      showToast(t(lang, 'toastBackupError'));
      return;
    }
    const current = res.settings || loadSettings();
    syncSettingButtons(current);
    applyDisplayPreferences(current);
    renderDailyEncouragement(current);
    syncNativeReminder(current);
    showToast(t(current.language, 'toastBackupImported').replace('{n}', String(res.cardCount)));
  } catch {
    showToast(t(lang, 'toastBackupError'));
  }
});

precacheAiBtn?.addEventListener('click', async () => {
  const lang = loadSettings().language;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    showToast(t(lang, 'aiCacheOffline'));
    return;
  }
  precacheAiBtn.disabled = true;
  try {
    const res = await precacheOfflineAiModels({
      onProgress: ({ index, total }) => {
        if (aiCacheStatusText) {
          aiCacheStatusText.textContent = t(lang, 'aiCacheDownloading')
            .replace('{done}', String(index))
            .replace('{total}', String(total));
        }
      }
    });
    if (res.ok) {
      showToast(t(lang, 'aiCacheDone'));
    } else if (res.reason === 'unsupported') {
      showToast(t(lang, 'aiCacheUnsupported'));
    } else if (res.reason === 'offline') {
      showToast(t(lang, 'aiCacheOffline'));
    }
  } finally {
    precacheAiBtn.disabled = false;
    await refreshAiCacheStatus();
  }
});

clearAiCacheBtn?.addEventListener('click', async () => {
  const lang = loadSettings().language;
  await clearOfflineAiCache();
  await refreshAiCacheStatus();
  showToast(t(lang, 'aiCacheCleared'));
});

const initialSettings = loadSettings();
const nativeEnabled = getNativeReminderEnabled();
const startupSettings = nativeEnabled !== null && nativeEnabled !== initialSettings.dailyReminderEnabled
  ? saveSettings({ dailyReminderEnabled: nativeEnabled })
  : initialSettings;
renderDailyEncouragement(startupSettings);
syncNativeReminder(startupSettings);
registerServiceWorker(offlineStatusText);
setupInstallPrompt(installBar, installPwaBtn);
