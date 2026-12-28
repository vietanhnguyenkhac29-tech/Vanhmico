/**
 * VANHMICO - Gương soi camera trước (getUserMedia, lật ngang bằng CSS)
 * Tự động tắt toàn bộ track camera khi rời trang / đóng tab.
 */

import { registerCleanup } from './cleanup.js';
import { t } from './i18n.js';
import { loadSettings } from './storage.js';

export function createMirrorController(videoEl, placeholderEl) {
  let stream = null;
  let isOpening = false;
  let unregisterCleanup = null;

  function isActive() {
    return Boolean(stream && stream.active);
  }

  function stop() {
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Bỏ qua
        }
      }
      stream = null;
    }

    if (videoEl) {
      try {
        videoEl.pause();
        videoEl.srcObject = null;
      } catch {
        // Bỏ qua
      }
      videoEl.hidden = true;
    }

    if (placeholderEl) {
      placeholderEl.hidden = false;
    }
  }

  async function start() {
    if (isActive()) {
      return { ok: true, alreadyActive: true };
    }
    if (isOpening) {
      return { ok: false, reason: 'busy' };
    }

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      return {
        ok: false,
        reason: 'unsupported',
        message: t(loadSettings().language, 'mirrorUnsupported')
      };
    }

    isOpening = true;
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 }
        },
        audio: false
      });

      stream = nextStream;

      if (videoEl) {
        videoEl.srcObject = stream;
        videoEl.hidden = false;
        await videoEl.play().catch(() => {});
      }
      if (placeholderEl) {
        placeholderEl.hidden = true;
      }

      if (!unregisterCleanup) {
        unregisterCleanup = registerCleanup(stop);
      }

      return { ok: true };
    } catch (err) {
      stop();
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        return {
          ok: false,
          reason: 'denied',
          message: t(loadSettings().language, 'mirrorDenied')
        };
      }
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        return {
          ok: false,
          reason: 'not-found',
          message: t(loadSettings().language, 'mirrorNotFound')
        };
      }
      return {
        ok: false,
        reason: 'error',
        message: t(loadSettings().language, 'mirrorError')
      };
    } finally {
      isOpening = false;
    }
  }

  async function toggle() {
    if (isActive()) {
      stop();
      return { ok: true, active: false };
    }
    const result = await start();
    return { ...result, active: result.ok };
  }

  function destroy() {
    stop();
    if (unregisterCleanup) {
      unregisterCleanup();
      unregisterCleanup = null;
    }
  }

  return {
    start,
    stop,
    toggle,
    isActive,
    destroy
  };
}
