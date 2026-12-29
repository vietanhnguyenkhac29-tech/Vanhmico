/**
 * VANHMICO - Hệ thống đa ngôn ngữ hoàn chỉnh (Tiếng Việt / English / 日本語)
 * Áp dụng đồng bộ cho giao diện, toàn bộ 156 bài tập, giải nghĩa, hướng dẫn,
 * phản hồi AI nhận diện tay và thông báo.
 */

export const LANG_META = Object.freeze({
  vi: { code: 'vi', speechLang: 'vi-VN', ttsLang: 'vi', label: 'Tiếng Việt', short: 'VI' },
  en: { code: 'en', speechLang: 'en-US', ttsLang: 'en', label: 'English', short: 'EN' },
  ja: { code: 'ja', speechLang: 'ja-JP', ttsLang: 'ja', label: '日本語', short: 'JA' }
});

import { UI_STRINGS } from './i18n-strings.js';

export { UI_STRINGS };

export function getLangMeta(lang) {
  return LANG_META[lang] || LANG_META.vi;
}

export function t(lang, key) {
  const dict = UI_STRINGS[lang] || UI_STRINGS.vi;
  return dict[key] ?? UI_STRINGS.vi[key] ?? key;
}

/**
 * Tải gói dịch đầy đủ cho 156 bài tập (EN / JA) chạy hoàn toàn offline.
 * Với Tiếng Việt ('vi') trả về null vì dữ liệu gốc vốn là Tiếng Việt.
 */
export async function loadLocalizedData(lang) {
  if (!lang || lang === 'vi' || !['en', 'ja'].includes(lang)) {
    return null;
  }
  try {
    const res = await fetch(`data/i18n/${lang}.json`, { cache: 'no-cache' });
    if (!res.ok) {
      return null;
    }
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Áp dụng các tùy chọn hiển thị & ngôn ngữ ngay lập tức lên thẻ <html>.
 */
export function applyDisplayPreferences(settings) {
  const root = document.documentElement;
  const lang = settings?.language && LANG_META[settings.language] ? settings.language : 'vi';
  root.setAttribute('lang', lang);
  root.dataset.fontScale = settings?.fontScale || 'normal';
  root.dataset.highContrast = settings?.highContrast ? 'true' : 'false';
  root.dataset.themeBg = settings?.showThemeBg === false ? 'off' : 'on';
  root.dataset.reduceMotion = settings?.reduceMotion ? 'true' : 'false';

  const titleKey = document.querySelector('title[data-i18n-title]')?.getAttribute('data-i18n-title');
  if (titleKey) {
    document.title = t(lang, titleKey);
  }

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key) {
      el.textContent = t(lang, key);
    }
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (key) {
      el.setAttribute('placeholder', t(lang, key));
    }
  });

  document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    const key = el.getAttribute('data-i18n-aria');
    if (key) {
      el.setAttribute('aria-label', t(lang, key));
    }
  });
}
