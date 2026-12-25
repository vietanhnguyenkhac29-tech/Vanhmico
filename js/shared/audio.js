/**
 * VANHMICO - Phát âm mẫu (Audio Player + Web Speech API vi-VN fallback)
 * Ưu tiên số 1: file thu âm giọng người thật (.mp3) khi bài học có trường audio.
 * Dự phòng: Web Speech API tiếng Việt (vi-VN).
 * Luôn dừng âm thanh khi rời trang.
 */

import { registerCleanup } from './cleanup.js';
import { isSafeLocalMediaUrl } from './dom.js';

let activeAudio = null;
let cachedVoices = [];
let voicesReady = false;
let currentSpeakToken = 0;

function loadVoices() {
  if (!('speechSynthesis' in window)) {
    return [];
  }
  try {
    cachedVoices = window.speechSynthesis.getVoices() || [];
    if (cachedVoices.length > 0) {
      voicesReady = true;
    }
  } catch {
    cachedVoices = [];
  }
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    loadVoices();
  });
}

function pickVietnameseVoice() {
  const voices = cachedVoices.length > 0 ? cachedVoices : loadVoices();
  if (!voices.length) {
    return null;
  }
  const exactVi = voices.find((v) => /^vi[-_]VN$/i.test(v.lang));
  if (exactVi) {
    return exactVi;
  }
  const anyVi = voices.find((v) => /^vi/i.test(v.lang));
  if (anyVi) {
    return anyVi;
  }
  return null;
}

export function isSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

export function hasVietnameseVoice() {
  if (!isSpeechSupported()) {
    return false;
  }
  if (!voicesReady) {
    loadVoices();
  }
  return Boolean(pickVietnameseVoice());
}

export function stopAllAudio() {
  currentSpeakToken += 1;

  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // Bỏ qua
    }
    activeAudio = null;
  }

  if (isSpeechSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Bỏ qua
    }
  }
}

function playAudioFile(url, rate, token) {
  return new Promise((resolve, reject) => {
    if (!isSafeLocalMediaUrl(url)) {
      reject(new Error('Đường dẫn âm thanh không hợp lệ'));
      return;
    }

    const audio = new Audio(url);
    audio.preload = 'auto';
    audio.playbackRate = Math.min(Math.max(rate, 0.5), 1.5);
    if ('preservesPitch' in audio) {
      audio.preservesPitch = true;
    }
    activeAudio = audio;

    const cleanup = () => {
      audio.onended = null;
      audio.onerror = null;
      if (activeAudio === audio) {
        activeAudio = null;
      }
    };

    audio.onended = () => {
      cleanup();
      resolve({ source: 'mp3', stopped: token !== currentSpeakToken });
    };

    audio.onerror = () => {
      cleanup();
      reject(new Error('Không phát được file âm thanh'));
    };

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch((err) => {
        cleanup();
        reject(err);
      });
    }
  });
}

function speakWithTts(text, rate, token) {
  return new Promise((resolve) => {
    if (!isSpeechSupported() || !text) {
      resolve({ source: 'none', ok: false });
      return;
    }

    try {
      const utterance = new SpeechSynthesisUtterance(String(text));
      utterance.lang = 'vi-VN';
      utterance.rate = Math.min(Math.max(rate, 0.5), 1.3);
      utterance.pitch = 1.0;

      const viVoice = pickVietnameseVoice();
      if (viVoice) {
        utterance.voice = viVoice;
      }

      let settled = false;
      const done = (ok) => {
        if (settled) {
          return;
        }
        settled = true;
        resolve({
          source: 'tts',
          ok,
          hasViVoice: Boolean(viVoice),
          stopped: token !== currentSpeakToken
        });
      };

      utterance.onend = () => done(true);
      utterance.onerror = () => done(false);

      // Dự phòng nếu trình duyệt không bắn sự kiện onend
      const maxWait = Math.max(2500, String(text).length * 240);
      window.setTimeout(() => done(true), maxWait);

      window.speechSynthesis.speak(utterance);
    } catch {
      resolve({ source: 'none', ok: false });
    }
  });
}

/**
 * Phát âm mẫu cho một từ/câu.
 * @param {object} options
 * @param {string} options.text - Văn bản tiếng Việt đọc dự phòng
 * @param {string|null} [options.audioUrl] - File .mp3 giọng người thật nếu có
 * @param {number} [options.rate=1.0] - Tốc độ phát (0.5 -> 1.2)
 */
export async function playSample({ text, audioUrl = null, rate = 1.0 }) {
  stopAllAudio();
  const token = currentSpeakToken;

  if (audioUrl && isSafeLocalMediaUrl(audioUrl)) {
    try {
      const result = await playAudioFile(audioUrl, rate, token);
      return { ok: true, ...result };
    } catch {
      // Nếu file .mp3 lỗi hoặc thiếu, tự chuyển sang Web Speech API
      if (token !== currentSpeakToken) {
        return { ok: false, source: 'stopped', stopped: true };
      }
    }
  }

  return speakWithTts(text, rate, token);
}

/**
 * Đọc tuần tự nhiều thẻ trên thanh ghép câu AAC, có callback đánh dấu thẻ đang đọc.
 */
export async function playSequence(items, { rate = 1.0, onItemStart, onDone } = {}) {
  stopAllAudio();
  const token = currentSpeakToken;

  for (let i = 0; i < items.length; i += 1) {
    if (token !== currentSpeakToken) {
      break;
    }
    const item = items[i];
    if (typeof onItemStart === 'function') {
      onItemStart(i, item);
    }

    if (item.audio && isSafeLocalMediaUrl(item.audio)) {
      try {
        await playAudioFile(item.audio, rate, token);
        continue;
      } catch {
        if (token !== currentSpeakToken) {
          break;
        }
      }
    }

    await speakWithTts(item.speakText || item.label, rate, token);
  }

  if (typeof onDone === 'function') {
    onDone();
  }
}

registerCleanup(stopAllAudio);
