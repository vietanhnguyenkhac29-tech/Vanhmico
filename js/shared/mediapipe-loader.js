/**
 * VANHMICO - Bộ tải & bộ nhớ đệm MediaPipe dùng chung (Single Source of Truth)
 * Dùng cho: hand-tracker.js, mouth-tracker.js, aac-holistic-tracker.js
 * Hỗ trợ tải sẵn mô hình vào Cache Storage khi người dùng bấm "Tải AI Offline".
 */

export const MP_VERSION = '0.10.21';
export const MP_BUNDLE_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/vision_bundle.mjs`;
export const MP_WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`;
export const MP_FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
export const MP_HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export const AI_CACHE_NAME = 'vanhmico-ai-models-v1';

const WASM_FILENAMES = [
  'vision_wasm_internal.js',
  'vision_wasm_internal.wasm',
  'vision_wasm_nosimd_internal.js',
  'vision_wasm_nosimd_internal.wasm'
];

export function getOfflineAiAssetUrls() {
  return [
    MP_BUNDLE_URL,
    ...WASM_FILENAMES.map((name) => `${MP_WASM_URL}/${name}`),
    MP_FACE_MODEL_URL,
    MP_HAND_MODEL_URL
  ];
}

let cachedVisionModulePromise = null;
let cachedVisionResolverPromise = null;
const modelBlobUrlMap = new Map();

/**
 * Tải mô-đun @mediapipe/tasks-vision (tự dùng lại promise để tránh tải lặp).
 */
export async function loadVisionModule() {
  if (!cachedVisionModulePromise) {
    cachedVisionModulePromise = import(MP_BUNDLE_URL).catch((err) => {
      cachedVisionModulePromise = null;
      throw err;
    });
  }
  return cachedVisionModulePromise;
}

/**
 * Tạo hoặc tái sử dụng FilesetResolver WASM của MediaPipe.
 */
export async function createVisionResolver(FilesetResolver) {
  if (!cachedVisionResolverPromise) {
    cachedVisionResolverPromise = FilesetResolver.forVisionTasks(MP_WASM_URL).catch((err) => {
      cachedVisionResolverPromise = null;
      throw err;
    });
  }
  return cachedVisionResolverPromise;
}

/**
 * Nếu file mô hình .task đã nằm trong Cache Storage, trả về Object URL để nạp nhanh & offline.
 * Nếu chưa có hoặc môi trường không hỗ trợ Cache Storage, trả về URL gốc.
 */
export async function resolveModelAssetPath(modelUrl) {
  if (modelBlobUrlMap.has(modelUrl)) {
    return modelBlobUrlMap.get(modelUrl);
  }
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(AI_CACHE_NAME);
      const matched = await cache.match(modelUrl);
      if (matched) {
        const blob = await matched.blob();
        if (blob && blob.size > 0) {
          const objectUrl = URL.createObjectURL(blob);
          modelBlobUrlMap.set(modelUrl, objectUrl);
          return objectUrl;
        }
      }
    } catch {
      // Bỏ qua nhẹ nhàng và rơi về URL gốc
    }
  }
  return modelUrl;
}

/**
 * Giải phóng Object URL đã tạo nếu cần.
 */
export function releaseModelBlobUrls() {
  modelBlobUrlMap.forEach((blobUrl) => {
    try {
      URL.revokeObjectURL(blobUrl);
    } catch {
      // Bỏ qua
    }
  });
  modelBlobUrlMap.clear();
}

/**
 * Kiểm tra trạng thái bộ nhớ đệm ngoại tuyến của các mô hình AI.
 */
export async function getOfflineAiCacheStatus() {
  const urls = getOfflineAiAssetUrls();
  if (typeof caches === 'undefined') {
    return { supported: false, cachedCount: 0, totalCount: urls.length, ready: false };
  }
  try {
    const cache = await caches.open(AI_CACHE_NAME);
    let cachedCount = 0;
    for (const url of urls) {
      const hit = await cache.match(url);
      if (hit) {
        cachedCount += 1;
      }
    }
    return {
      supported: true,
      cachedCount,
      totalCount: urls.length,
      ready: cachedCount >= 2 && cachedCount === urls.length
    };
  } catch {
    return { supported: false, cachedCount: 0, totalCount: urls.length, ready: false };
  }
}

/**
 * Chủ động tải trước toàn bộ tệp JS/WASM/mô hình .task vào Cache Storage
 * để Gương soi AI hoạt động mượt cả khi mất mạng hoàn toàn.
 */
export async function precacheOfflineAiModels({ onProgress } = {}) {
  const urls = getOfflineAiAssetUrls();
  if (typeof caches === 'undefined') {
    return { ok: false, reason: 'unsupported', cachedCount: 0, totalCount: urls.length };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, reason: 'offline', cachedCount: 0, totalCount: urls.length };
  }

  const cache = await caches.open(AI_CACHE_NAME);
  let cachedCount = 0;
  let failedCount = 0;

  for (let i = 0; i < urls.length; i += 1) {
    const url = urls[i];
    if (typeof onProgress === 'function') {
      onProgress({ index: i + 1, total: urls.length, url, cachedCount });
    }
    try {
      const existing = await cache.match(url);
      if (existing) {
        cachedCount += 1;
        continue;
      }
      const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
      if (!res.ok) {
        failedCount += 1;
        continue;
      }
      await cache.put(url, res);
      cachedCount += 1;
    } catch {
      failedCount += 1;
    }
  }

  return {
    ok: cachedCount === urls.length,
    partial: cachedCount > 0 && failedCount > 0,
    cachedCount,
    failedCount,
    totalCount: urls.length
  };
}

/**
 * Xóa bộ nhớ đệm mô hình AI ngoại tuyến để giải phóng dung lượng máy.
 */
export async function clearOfflineAiCache() {
  releaseModelBlobUrls();
  if (typeof caches === 'undefined') {
    return false;
  }
  try {
    return await caches.delete(AI_CACHE_NAME);
  } catch {
    return false;
  }
}
