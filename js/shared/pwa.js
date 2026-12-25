/**
 * VANHMICO - Đăng ký Service Worker & hỗ trợ cài đặt PWA
 */

import { showToast } from './dom.js';

let deferredPrompt = null;

export function registerServiceWorker(statusEl) {
  if (!('serviceWorker' in navigator)) {
    if (statusEl) {
      statusEl.textContent = 'Trình duyệt này chưa hỗ trợ lưu offline tự động.';
    }
    return;
  }

  // Service Worker chỉ hoạt động trên http://localhost hoặc https://
  const isLocalhost = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
  if (window.location.protocol !== 'https:' && !isLocalhost) {
    if (statusEl) {
      statusEl.textContent = 'Hãy mở qua HTTPS hoặc localhost để bật chế độ offline.';
    }
    return;
  }

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then(() => {
        if (statusEl) {
          statusEl.textContent = 'Sẵn sàng dùng offline! Các trang và dữ liệu mặc định đã được lưu tạm trên thiết bị.';
        }
      })
      .catch(() => {
        if (statusEl) {
          statusEl.textContent = 'Chưa bật được chế độ offline lúc này.';
        }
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
    showToast('Đã cài VANHMICO ra màn hình chính!');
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
