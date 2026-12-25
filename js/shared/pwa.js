/**
 * VANHMICO - Đăng ký Service Worker & hỗ trợ cài đặt PWA
 */

import { showToast } from './dom.js';
import { t } from './i18n.js';
import { loadSettings } from './storage.js';

let deferredPrompt = null;

function setOfflineStatus(statusEl, key) {
  if (!statusEl) {
    return;
  }
  statusEl.setAttribute('data-i18n', key);
  statusEl.textContent = t(loadSettings().language, key);
}

export function registerServiceWorker(statusEl) {
  if (!('serviceWorker' in navigator)) {
    setOfflineStatus(statusEl, 'offlineUnsupported');
    return;
  }

  // Service Worker chỉ hoạt động trên http://localhost hoặc https://
  const isLocalhost = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
  if (window.location.protocol !== 'https:' && !isLocalhost) {
    setOfflineStatus(statusEl, 'offlineNeedHttps');
    return;
  }

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then(() => {
        setOfflineStatus(statusEl, 'offlineReady');
      })
      .catch(() => {
        setOfflineStatus(statusEl, 'offlineFailed');
      });
  });
}

export function setupInstallPrompt(barEl, buttonEl) {
  if (!barEl || !buttonEl) {
    return;
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    barEl.hidden = false;
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    barEl.hidden = true;
    showToast(t(loadSettings().language, 'toastInstalled'));
  });

  buttonEl.addEventListener('click', async () => {
    if (!deferredPrompt) {
      return;
    }
    deferredPrompt.prompt();
    try {
      await deferredPrompt.userChoice;
    } catch {
      // Bỏ qua
    }
    deferredPrompt = null;
    barEl.hidden = true;
  });
}
