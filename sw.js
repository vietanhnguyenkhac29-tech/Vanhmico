/**
 * VANHMICO - Service Worker hỗ trợ chạy Offline (PWA)
 * Chiến lược:
 * - Pre-cache toàn bộ khung ứng dụng (HTML, CSS, JS, JSON, Icons).
 * - Khi người dùng truy cập: ưu tiên cache để mở tức thì cả khi mất mạng,
 *   riêng file JSON/HTML dùng stale-while-revalidate để luôn cập nhật bản mới khi có mạng.
 */

const CACHE_VERSION = 'vanhmico-cache-v1.10.1';

const CORE_ASSETS = [
  './',
  './index.html',
  './pronunciation.html',
  './sign-language.html',
  './aac-board.html',
  './manifest.json',
  './css/theme.css',
  './css/base.css',
  './css/components.css',
  './css/home.css',
  './css/pronunciation.css',
  './css/sign-language.css',
  './css/aac-board.css',
  './js/shared/storage.js',
  './js/shared/i18n.js',
  './js/shared/i18n-strings.js',
  './js/shared/mediapipe-loader.js',
  './js/shared/daily-reminder.js',
  './js/shared/free-apis.js',
  './js/shared/cleanup.js',
  './js/shared/dom.js',
  './js/shared/audio.js',
  './js/shared/mirror.js',
  './js/shared/hand-tracker.js',
  './js/shared/mouth-tracker.js',
  './js/shared/aac-holistic-tracker.js',
  './js/shared/recorder.js',
  './js/shared/long-press.js',
  './js/shared/pwa.js',
  './js/pages/home.js',
  './js/pages/pronunciation.js',
  './js/pages/sign-language.js',
  './js/pages/aac-board.js',
  './js/pages/aac-backup.js',
  './js/pages/aac-db.js',
  './data/pronunciation.json',
  './data/sign-language.json',
  './data/aac-cards.json',
  './data/audio-manifest.json',
  './data/daily-reminders.json',
  './data/i18n/en.json',
  './data/i18n/ja.json',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/shenhe-avatar.jpg',
  './assets/images/shenhe-desktop.jpg',
  './assets/images/shenhe-mobile.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_VERSION)
          .map((oldKey) => caches.delete(oldKey))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  if (url.pathname.includes('/assets/showcase/')) {
    return;
  }

  // Điều hướng trang HTML: ưu tiên mạng nếu online, rơi về cache khi offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  // Tài nguyên tĩnh & JSON: Cache-first kèm làm mới ngầm (stale-while-revalidate)
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('./index.html');
      }
      return undefined;
    })
  );
});
