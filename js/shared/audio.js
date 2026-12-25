/**
 * VANHMICO - Phát âm mẫu (Audio Player + Web Speech API đa ngôn ngữ vi-VN / en-US / ja-JP)
 * Ưu tiên số 1: file thu âm giọng người thật (.mp3) khi bài học có trường audio.
 * Dự phòng: Web Speech API đúng ngôn ngữ đang chọn.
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

function pickVoiceForLang(speechLang = 'vi-VN') {
  const voices = cachedVoices.length > 0 ? cachedVoices : loadVoices();
  if (!voices.length) {
    return null;
  }
  const normalized = String(speechLang || 'vi-VN').toLowerCase();
  const base = normalized.split('-')[0];

  const exact = voices.find((v) => v.lang && v.lang.toLowerCase().replace('_', '-') === normalized);
  if (exact) {
    return exact;
  }
  const prefix = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(base));
  if (prefix) {
    return prefix;
  }
  return null;
}

function isAllowedRemoteAudioUrl(url) {
  return typeof url === 'string' && url.startsWith('https://api.dictionaryapi.dev/');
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
  return Boolean(pickVoiceForLang('vi-VN'));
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
    if (!isSafeLocalMediaUrl(url) && !isAllowedRemoteAudioUrl(url)) {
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

function speakWithTts(text, rate, token, speechLang = 'vi-VN') {
  return new Promise((resolve) => {
    if (!isSpeechSupported() || !text) {
      resolve({ source: 'none', ok: false });
      return;
    }

    try {
      const utterance = new SpeechSynthesisUtterance(String(text));
      utterance.lang = speechLang;
      utterance.rate = Math.min(Math.max(rate, 0.5), 1.3);
      utterance.pitch = 1.0;

      const matchedVoice = pickVoiceForLang(speechLang);
      if (matchedVoice) {
        utterance.voice = matchedVoice;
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
          hasVoice: Boolean(matchedVoice),
          stopped: token !== currentSpeakToken
        });
      };

      utterance.onend = () => done(true);
      utterance.onerror = () => done(false);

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
 * @param {string} options.text - Văn bản đọc dự phòng
 * @param {string|null} [options.audioUrl] - File .mp3 cục bộ hoặc Dictionary API
 * @param {number} [options.rate=1.0] - Tốc độ phát (0.5 -> 1.2)
 * @param {string} [options.lang='vi-VN'] - Mã ngôn ngữ Web Speech API
 */
export async function playSample({ text, audioUrl = null, rate = 1.0, lang = 'vi-VN' }) {
  stopAllAudio();
  const token = currentSpeakToken;

  if (audioUrl && (isSafeLocalMediaUrl(audioUrl) || isAllowedRemoteAudioUrl(audioUrl))) {
    try {
      const result = await playAudioFile(audioUrl, rate, token);
      return { ok: true, ...result };
    } catch {
      if (token !== currentSpeakToken) {
        return { ok: false, source: 'stopped', stopped: true };
      }
    }
  }

  return speakWithTts(text, rate, token, lang);
}

/**
 * Đọc tuần tự nhiều thẻ trên thanh ghép câu AAC, có callback đánh dấu thẻ đang đọc.
 */
export async function playSequence(items, { rate = 1.0, lang = 'vi-VN', onItemStart, onDone } = {}) {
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

    await speakWithTts(item.speakText || item.label, rate, token, lang);
  }

  if (typeof onDone === 'function') {
    onDone();
  }
}

registerCleanup(stopAllAudio);
