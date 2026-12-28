/**
 * VANHMICO - Thu âm và nghe lại giọng người tập (MediaRecorder API)
 * Hỗ trợ đa nền tảng (Chrome, Edge, Firefox, Safari iOS/macOS).
 * Mọi bản thu chỉ lưu tạm trong RAM (Blob URL) và tự giải phóng khi rời trang.
 */

import { registerCleanup } from './cleanup.js';
import { t } from './i18n.js';
import { loadSettings } from './storage.js';

function pickSupportedMimeType() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus'
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

export function createRecorderController({ onStateChange } = {}) {
  let mediaRecorder = null;
  let micStream = null;
  let chunks = [];
  let recordedUrl = null;
  let playbackAudio = null;
  let resolvePlayback = null;
  let maxDurationTimer = null;

  function emit(state, extra = {}) {
    if (typeof onStateChange === 'function') {
      onStateChange({ state, hasRecording: Boolean(recordedUrl), ...extra });
    }
  }

  function isSupported() {
    return Boolean(
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      typeof MediaRecorder !== 'undefined'
    );
  }

  function stopMicStream() {
    if (micStream) {
      for (const track of micStream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Bỏ qua
        }
      }
      micStream = null;
    }
  }

  function stopPlayback() {
    if (playbackAudio) {
      const audio = playbackAudio;
      playbackAudio = null;
      try {
        audio.onended = null;
        audio.onerror = null;
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // Bỏ qua
      }
      if (typeof resolvePlayback === 'function') {
        const resolve = resolvePlayback;
        resolvePlayback = null;
        emit('recorded');
        resolve({ ok: false, stopped: true });
      }
    }
  }

  function clearRecording() {
    stopPlayback();
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
      recordedUrl = null;
    }
    emit('idle');
  }

  function stopRecording() {
    if (maxDurationTimer) {
      window.clearTimeout(maxDurationTimer);
      maxDurationTimer = null;
    }
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      try {
        mediaRecorder.stop();
      } catch {
        stopMicStream();
      }
    } else {
      stopMicStream();
    }
  }

  async function startRecording(maxSeconds = 12) {
    stopPlayback();

    if (!isSupported()) {
      return {
        ok: false,
        message: t(loadSettings().language, 'recorderUnsupported')
      };
    }

    if (mediaRecorder && mediaRecorder.state === 'recording') {
      return { ok: true, alreadyRecording: true };
    }

    try {
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: false
      });

      const mimeType = pickSupportedMimeType();
      const options = mimeType ? { mimeType } : undefined;
      mediaRecorder = new MediaRecorder(micStream, options);
      chunks = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        if (maxDurationTimer) {
          window.clearTimeout(maxDurationTimer);
          maxDurationTimer = null;
        }
        stopMicStream();

        if (chunks.length > 0) {
          if (recordedUrl) {
            URL.revokeObjectURL(recordedUrl);
          }
          const blob = new Blob(chunks, {
            type: mediaRecorder?.mimeType || mimeType || 'audio/webm'
          });
          recordedUrl = URL.createObjectURL(blob);
          emit('recorded');
        } else {
          emit('idle');
        }
        mediaRecorder = null;
      };

      mediaRecorder.onerror = () => {
        stopMicStream();
        mediaRecorder = null;
        emit('idle');
      };

      mediaRecorder.start();
      emit('recording');

      // Tự dừng sau maxSeconds để không giữ micro mãi nếu người tập quên bấm dừng
      maxDurationTimer = window.setTimeout(() => {
        stopRecording();
      }, maxSeconds * 1000);

      return { ok: true };
    } catch (err) {
      stopMicStream();
      mediaRecorder = null;
      emit('idle');
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        return {
          ok: false,
          message: t(loadSettings().language, 'recorderDenied')
        };
      }
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        return {
          ok: false,
          message: t(loadSettings().language, 'recorderNotFound')
        };
      }
      return {
        ok: false,
        message: t(loadSettings().language, 'recorderError')
      };
    }
  }

  function playRecording() {
    if (!recordedUrl) {
      return Promise.resolve({ ok: false, message: t(loadSettings().language, 'recorderNeedRecordFirst') });
    }
    stopPlayback();

    return new Promise((resolve) => {
      const audio = new Audio(recordedUrl);
      playbackAudio = audio;
      resolvePlayback = resolve;
      emit('playing');

      let settled = false;
      const finish = (ok) => {
        if (settled) {
          return;
        }
        settled = true;
        audio.onended = null;
        audio.onerror = null;
        if (playbackAudio === audio) {
          playbackAudio = null;
        }
        if (resolvePlayback === resolve) {
          resolvePlayback = null;
        }
        emit('recorded');
        resolve({ ok });
      };

      audio.onended = () => finish(true);
      audio.onerror = () => finish(false);

      audio.play().catch(() => finish(false));
    });
  }

  function isRecording() {
    return Boolean(mediaRecorder && mediaRecorder.state === 'recording');
  }

  function hasRecording() {
    return Boolean(recordedUrl);
  }

  function cleanupAll() {
    stopRecording();
    stopPlayback();
    stopMicStream();
  }

  registerCleanup(() => {
    cleanupAll();
  });

  return {
    isSupported,
    isRecording,
    hasRecording,
    startRecording,
    stopRecording,
    playRecording,
    stopPlayback,
    clearRecording,
    cleanupAll
  };
}
