/**
 * VANHMICO - Động cơ phát âm thanh AI rõ tự nhiên & đa ngôn ngữ (VI / EN / JA)
 * Thứ tự ưu tiên:
 * 1. File thu âm .mp3 cục bộ (nếu bài học có gán trường audio)
 * 2. AI Voice rõ mượt trực tuyến (khi voiceMode === 'ai' và có mạng)
 * 3. Smart Web Speech API ranking (ưu tiên giọng Natural/Neural/Online/Google/Linh,
 *    KHÔNG bao giờ lấy giọng tiếng Anh để đọc chữ tiếng Việt gây rè sai dấu!)
 */

import { registerCleanup } from './cleanup.js';
import { isSafeLocalMediaUrl } from './dom.js';
import { loadSettings } from './storage.js';

let activeAudio = null;
let resolveActiveAudio = null;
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

/**
 * Chấm điểm chất lượng giọng Web Speech để luôn chọn giọng rõ, tự nhiên nhất.
 */
function scoreVoice(voice, targetLang) {
  const vLang = (voice.lang || '').toLowerCase().replace('_', '-');
  const name = (voice.name || '').toLowerCase();
  const norm = targetLang.toLowerCase().replace('_', '-');
  const base = norm.split('-')[0];

  if (vLang !== norm && !vLang.startsWith(`${base}-`) && vLang !== base) {
    return -1;
  }

  let score = vLang === norm ? 20 : 10;
  if (/natural|neural|online/i.test(name)) score += 60;
  if (/hoaimy|namminh/i.test(name)) score += 50;
  if (/google/i.test(name)) score += 35;
  if (/linh|an|kyoko|haruka|samantha|ava|aria/i.test(name)) score += 28;
  if (voice.localService === false) score += 10;
  return score;
}

function pickBestVoice(speechLang = 'vi-VN') {
  const voices = cachedVoices.length > 0 ? cachedVoices : loadVoices();
  if (!voices.length) {
    return null;
  }

  let best = null;
  let bestScore = -1;
  for (const voice of voices) {
    const s = scoreVoice(voice, speechLang);
    if (s > bestScore) {
      bestScore = s;
      best = voice;
    }
  }
  return best;
}

function toShortTtsLang(speechLang = 'vi-VN') {
  const base = String(speechLang || 'vi-VN').toLowerCase().split('-')[0];
  if (base === 'en' || base === 'ja' || base === 'vi') {
    return base;
  }
  return 'vi';
}

function buildAiTtsUrl(text, speechLang, rate) {
  const tl = toShortTtsLang(speechLang);
  const q = encodeURIComponent(String(text || '').trim().slice(0, 180));
  const ttsSpeed = rate <= 0.78 ? '0.24' : '1';
  return `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${tl}&ttsspeed=${ttsSpeed}&q=${q}`;
}

function isAllowedRemoteAudioUrl(url) {
  return (
    typeof url === 'string' &&
    (url.startsWith('https://api.dictionaryapi.dev/') ||
      url.startsWith('https://translate.googleapis.com/translate_tts'))
  );
}

export function isSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

export function hasMatchingVoice(speechLang = 'vi-VN') {
  if (!isSpeechSupported()) {
    return false;
  }
  if (!voicesReady) {
    loadVoices();
  }
  return Boolean(pickBestVoice(speechLang));
}

export function stopAllAudio() {
  currentSpeakToken += 1;

  if (activeAudio) {
    const audio = activeAudio;
    activeAudio = null;
    try {
      audio.onended = null;
      audio.onerror = null;
      audio.onplaying = null;
      audio.pause();
      audio.currentTime = 0;
    } catch {
      // Bỏ qua
    }
  }

  if (typeof resolveActiveAudio === 'function') {
    const resolve = resolveActiveAudio;
    resolveActiveAudio = null;
    resolve({ source: 'stopped', stopped: true });
  }

  if (isSpeechSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Bỏ qua
    }
  }
}

function playAudioFile(url, rate, token, { timeoutMs = 4500, isAiTts = false } = {}) {
  return new Promise((resolve, reject) => {
    if (!isSafeLocalMediaUrl(url) && !isAllowedRemoteAudioUrl(url)) {
      reject(new Error('Đường dẫn âm thanh không hợp lệ'));
      return;
    }

    const audio = new Audio();
    if (isAiTts) {
      // HTMLAudioElement không có thuộc tính referrerPolicy chuẩn trên Chromium;
      // <meta name="referrer" content="no-referrer"> ở các trang HTML đảm bảo không gửi Referer
      // và KHÔNG đặt crossOrigin để phát MP3 trực tiếp ổn định.
    }
    audio.preload = 'auto';
    audio.src = url;
    // Với AI TTS có sẵn tham số ttsspeed=0.24 khi chậm nên giữ playbackRate tự nhiên tránh rè tiếng
    audio.playbackRate = isAiTts ? 1.0 : Math.min(Math.max(rate, 0.55), 1.4);
    if ('preservesPitch' in audio) {
      audio.preservesPitch = true;
    }
    activeAudio = audio;

    let settled = false;
    let loadTimer = null;

    const cleanup = () => {
      if (loadTimer) {
        window.clearTimeout(loadTimer);
        loadTimer = null;
      }
      audio.onended = null;
      audio.onerror = null;
      audio.onplaying = null;
      if (activeAudio === audio) {
        activeAudio = null;
      }
      if (resolveActiveAudio === settleStopped) {
        resolveActiveAudio = null;
      }
    };

    const settleStopped = (result) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result || { source: 'stopped', stopped: true });
    };

    resolveActiveAudio = settleStopped;

    const fail = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err || new Error('Không phát được âm thanh'));
    };

    loadTimer = window.setTimeout(() => {
      fail(new Error('Hết thời gian chờ âm thanh'));
    }, timeoutMs);

    audio.onplaying = () => {
      if (loadTimer) {
        window.clearTimeout(loadTimer);
        loadTimer = null;
      }
    };

    audio.onended = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({ source: isAiTts ? 'ai' : 'mp3', stopped: token !== currentSpeakToken });
    };

    audio.onerror = () => fail(new Error('Lỗi tải âm thanh'));

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch((err) => fail(err));
    }
  });
}

function speakWithTts(text, rate, token, speechLang = 'vi-VN') {
  return new Promise((resolve) => {
    const cleanText = String(text || '').trim();
    if (!isSpeechSupported() || !cleanText) {
      resolve({ source: 'none', ok: false });
      return;
    }

    const matchedVoice = pickBestVoice(speechLang);
    // Tuyệt đối không dùng giọng tiếng Anh đọc chữ tiếng Việt gây rè sai nghĩa!
    if (!matchedVoice && speechLang.toLowerCase().startsWith('vi')) {
      resolve({ source: 'none', ok: false, hasVoice: false });
      return;
    }

    try {
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = speechLang;
      utterance.rate = Math.min(Math.max(rate, 0.55), 1.25);
      utterance.pitch = 1.0;

      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }

      let settled = false;
      let maxWaitTimer = null;
      const done = (ok) => {
        if (settled) {
          return;
        }
        settled = true;
        if (maxWaitTimer) {
          window.clearTimeout(maxWaitTimer);
          maxWaitTimer = null;
        }
        resolve({
          source: 'tts',
          ok,
          hasVoice: Boolean(matchedVoice),
          stopped: token !== currentSpeakToken
        });
      };

      utterance.onend = () => done(true);
      utterance.onerror = () => done(false);

      const maxWait = Math.max(2500, cleanText.length * 260);
      maxWaitTimer = window.setTimeout(() => done(true), maxWait);

      window.speechSynthesis.speak(utterance);
    } catch {
      resolve({ source: 'none', ok: false });
    }
  });
}

let audioManifestPromise = null;

async function loadAudioManifest() {
  if (!audioManifestPromise) {
    audioManifestPromise = fetch('data/audio-manifest.json', { cache: 'no-cache' })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
  }
  return audioManifestPromise;
}

async function resolveManifestAudioUrl({ lang, moduleName, itemId }) {
  if (!moduleName || !itemId) {
    return null;
  }
  const manifest = await loadAudioManifest();
  const baseLang = toShortTtsLang(lang);
  const candidate = manifest?.packs?.[baseLang]?.[moduleName]?.[itemId];
  return typeof candidate === 'string' && isSafeLocalMediaUrl(candidate) ? candidate : null;
}

/**
 * Phát âm mẫu rõ ràng cho một từ/câu.
 * Thứ tự ưu tiên:
 * 1. Audio cục bộ (item.audio hoặc data/audio-manifest.json)
 * 2. AI Voice trực tuyến (khi bật chế độ AI và có mạng)
 * 3. Web Speech API tốt nhất trên thiết bị
 */
export async function playSample({ text, audioUrl = null, rate = 1.0, lang = 'vi-VN', moduleName = null, itemId = null }) {
  stopAllAudio();
  const token = currentSpeakToken;
  const cleanText = String(text || '').trim();
  const settings = loadSettings();
  const useAiVoice = settings.voiceMode !== 'device';

  const manifestUrl = audioUrl ? null : await resolveManifestAudioUrl({ lang, moduleName, itemId });
  const preferredUrl = audioUrl || manifestUrl;

  // 1. Ưu tiên file thu âm thật (.mp3) hoặc Dictionary API audio
  if (preferredUrl && (isSafeLocalMediaUrl(preferredUrl) || isAllowedRemoteAudioUrl(preferredUrl))) {
    try {
      const result = await playAudioFile(preferredUrl, rate, token);
      return { ok: !result.stopped, ...result };
    } catch {
      if (token !== currentSpeakToken) {
        return { ok: false, source: 'stopped', stopped: true };
      }
    }
  }

  let fallbackReason = null;

  // 2. AI Voice trực tuyến rõ mượt (khi bật chế độ AI Voice)
  if (useAiVoice && cleanText) {
    if (navigator.onLine === false) {
      fallbackReason = 'offline';
    } else {
      const aiUrl = buildAiTtsUrl(cleanText, lang, rate);
      try {
        const result = await playAudioFile(aiUrl, rate, token, { timeoutMs: 6000, isAiTts: true });
        return { ok: !result.stopped, ...result };
      } catch {
        if (token !== currentSpeakToken) {
          return { ok: false, source: 'stopped', stopped: true };
        }
        fallbackReason = 'ai_unavailable';
      }
    }
  }

  // 3. Dự phòng thông minh bằng giọng Natural/Online tốt nhất trên thiết bị
  const ttsResult = await speakWithTts(cleanText, rate, token, lang);
  if (!ttsResult.ok && !fallbackReason) {
    fallbackReason = 'no_voice';
  }
  return { ...ttsResult, fallbackReason };
}

/**
 * Đọc tuần tự nhiều thẻ trên thanh ghép câu AAC, có callback đánh dấu thẻ đang đọc.
 */
export async function playSequence(items, { rate = 1.0, lang = 'vi-VN', onItemStart, onDone, onFallback } = {}) {
  stopAllAudio();
  const token = currentSpeakToken;
  const settings = loadSettings();
  const useAiVoice = settings.voiceMode !== 'device';
  let notifiedFallback = false;

  for (let i = 0; i < items.length; i += 1) {
    if (token !== currentSpeakToken) {
      break;
    }
    const item = items[i];
    if (typeof onItemStart === 'function') {
      onItemStart(i, item);
    }

    const spokenText = String(item.speakText || item.label || '').trim();
    const manifestUrl = item.audio ? null : await resolveManifestAudioUrl({ lang, moduleName: 'aac', itemId: item.id });
    const preferredUrl = item.audio || manifestUrl;

    if (preferredUrl && isSafeLocalMediaUrl(preferredUrl)) {
      try {
        await playAudioFile(preferredUrl, rate, token);
        continue;
      } catch {
        if (token !== currentSpeakToken) break;
      }
    }

    if (useAiVoice && spokenText) {
      if (navigator.onLine === false) {
        if (!notifiedFallback && typeof onFallback === 'function') {
          notifiedFallback = true;
          onFallback('offline');
        }
      } else {
        const aiUrl = buildAiTtsUrl(spokenText, lang, rate);
        try {
          await playAudioFile(aiUrl, rate, token, { timeoutMs: 6000, isAiTts: true });
          continue;
        } catch {
          if (token !== currentSpeakToken) break;
          if (!notifiedFallback && typeof onFallback === 'function') {
            notifiedFallback = true;
            onFallback('ai_unavailable');
          }
        }
      }
    }

    await speakWithTts(spokenText, rate, token, lang);
  }

  if (typeof onDone === 'function') {
    onDone();
  }
}

registerCleanup(stopAllAudio);
