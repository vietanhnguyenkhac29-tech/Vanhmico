/**
 * VANHMICO - Tích hợp các API miễn phí, không cần API key, hỗ trợ CORS
 * 1. MyMemory Translation API (https://api.mymemory.translated.net) -> dịch VI -> EN / JA
 * 2. Free Dictionary API (https://api.dictionaryapi.dev) -> phiên âm IPA & audio tiếng Anh
 *
 * Mọi kết quả đều được lưu đệm cục bộ (localStorage) để chạy nhanh & dùng lại được khi offline.
 * Luôn xử lý lỗi/timeout nhẹ nhàng — tuyệt đối không làm gián đoạn bài tập chính.
 */

const CACHE_KEY = 'vanhmico.api_cache.v1';
const MAX_CACHE_ENTRIES = 240;
const FETCH_TIMEOUT_MS = 5000;

function readCache() {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeCache(cache) {
  try {
    const keys = Object.keys(cache);
    if (keys.length > MAX_CACHE_ENTRIES) {
      const toRemove = keys.slice(0, keys.length - MAX_CACHE_ENTRIES);
      toRemove.forEach((k) => delete cache[k]);
    }
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Bỏ qua nhẹ nhàng nếu đầy bộ nhớ
  }
}

async function fetchJsonWithTimeout(url) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Dịch ngắn từ/câu tiếng Việt sang tiếng Anh hoặc tiếng Nhật bằng MyMemory Free API.
 * Trả về { ok, text, cached }.
 */
export async function translateVietnamese(text, targetLang) {
  const cleanText = String(text || '').trim();
  if (!cleanText || !['en', 'ja'].includes(targetLang)) {
    return { ok: false, text: cleanText };
  }

  const cacheKey = `tr:${targetLang}:${cleanText.toLowerCase()}`;
  const cache = readCache();
  if (cache[cacheKey]) {
    return { ok: true, text: cache[cacheKey], cached: true };
  }

  try {
    const langpair = encodeURIComponent(`vi|${targetLang}`);
    const q = encodeURIComponent(cleanText);
    const data = await fetchJsonWithTimeout(
      `https://api.mymemory.translated.net/get?q=${q}&langpair=${langpair}`
    );

    const translated = data?.responseData?.translatedText;
    if (typeof translated === 'string' && translated.trim() && !translated.includes('MYMEMORY WARNING')) {
      const result = translated.trim();
      cache[cacheKey] = result;
      writeCache(cache);
      return { ok: true, text: result, cached: false };
    }
    return { ok: false, text: cleanText };
  } catch {
    return { ok: false, text: cleanText, offline: true };
  }
}

/**
 * Tra phiên âm IPA tiếng Anh & đường dẫn audio chuẩn (nếu có) qua Free Dictionary API.
 * Chỉ gọi cho từ đơn tiếng Anh đơn giản để đạt độ chính xác cao.
 */
export async function lookupEnglishPhonetic(englishPhrase) {
  const word = String(englishPhrase || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z\s'-]/g, '')
    .split(/\s+/)[0];

  if (!word || word.length < 2 || String(englishPhrase).trim().includes(' ')) {
    return { ok: false, phonetic: '', audioUrl: null };
  }

  const cacheKey = `en:${word}`;
  const cache = readCache();
  if (cache[cacheKey]) {
    return { ok: true, ...cache[cacheKey], cached: true };
  }

  try {
    const data = await fetchJsonWithTimeout(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`
    );
    const entry = Array.isArray(data) ? data[0] : null;
    if (!entry) {
      return { ok: false, phonetic: '', audioUrl: null };
    }

    const phonetic =
      entry.phonetic ||
      (Array.isArray(entry.phonetics) ? entry.phonetics.find((p) => p?.text)?.text : '') ||
      '';

    let audioUrl = null;
    if (Array.isArray(entry.phonetics)) {
      const candidate = entry.phonetics.find((p) => typeof p?.audio === 'string' && p.audio.startsWith('https://api.dictionaryapi.dev/'));
      if (candidate) {
        audioUrl = candidate.audio;
      }
    }

    const payload = { phonetic, audioUrl };
    cache[cacheKey] = payload;
    writeCache(cache);
    return { ok: true, ...payload, cached: false };
  } catch {
    return { ok: false, phonetic: '', audioUrl: null, offline: true };
  }
}

/**
 * Xóa toàn bộ bộ nhớ đệm dịch/từ điển.
 */
export function clearApiCache() {
  try {
    window.localStorage.removeItem(CACHE_KEY);
  } catch {
    // Bỏ qua
  }
}
