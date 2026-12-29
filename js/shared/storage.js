/**
 * VANHMICO - Lưu trữ cài đặt cục bộ an toàn (LocalStorage)
 * Tự xử lý ngoại lệ khi trình duyệt chặn cookie/storage hoặc đầy bộ nhớ.
 */

const STORAGE_KEY = 'vanhmico.settings.v1';

export const DEFAULT_SETTINGS = Object.freeze({
  pronounceSpeed: 1.0,
  signSpeed: 0.75,
  aacSpeed: 1.0,
  autoSpeakOnTap: true,
  lastPronounceLevel: 'am-don',
  lastSignGroup: 'all',
  // Cài đặt mở rộng mới
  language: 'vi',
  fontScale: 'normal',
  highContrast: false,
  showThemeBg: true,
  reduceMotion: false,
  enableLearningApi: true,
  voiceMode: 'ai',
  dailyReminderEnabled: false,
  dailyReminderTime: '09:00',
  showDailyEncouragement: true
});

function isValidNumber(value, allowed) {
  return typeof value === 'number' && Number.isFinite(value) && allowed.includes(value);
}

function isOneOf(value, allowed) {
  return typeof value === 'string' && allowed.includes(value);
}

function sanitizeSettings(raw) {
  const safe = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== 'object') {
    return safe;
  }

  if (isValidNumber(raw.pronounceSpeed, [0.6, 1.0])) {
    safe.pronounceSpeed = raw.pronounceSpeed;
  }
  if (isValidNumber(raw.signSpeed, [0.5, 0.75, 1.0])) {
    safe.signSpeed = raw.signSpeed;
  }
  if (isValidNumber(raw.aacSpeed, [0.75, 1.0])) {
    safe.aacSpeed = raw.aacSpeed;
  }
  if (typeof raw.autoSpeakOnTap === 'boolean') {
    safe.autoSpeakOnTap = raw.autoSpeakOnTap;
  }
  if (typeof raw.lastPronounceLevel === 'string' && raw.lastPronounceLevel.length <= 40) {
    safe.lastPronounceLevel = raw.lastPronounceLevel;
  }
  if (typeof raw.lastSignGroup === 'string' && raw.lastSignGroup.length <= 40) {
    safe.lastSignGroup = raw.lastSignGroup;
  }
  if (isOneOf(raw.language, ['vi', 'en', 'ja'])) {
    safe.language = raw.language;
  }
  if (isOneOf(raw.fontScale, ['normal', 'large', 'xlarge'])) {
    safe.fontScale = raw.fontScale;
  }
  if (typeof raw.highContrast === 'boolean') {
    safe.highContrast = raw.highContrast;
  }
  if (typeof raw.showThemeBg === 'boolean') {
    safe.showThemeBg = raw.showThemeBg;
  }
  if (typeof raw.reduceMotion === 'boolean') {
    safe.reduceMotion = raw.reduceMotion;
  }
  if (typeof raw.enableLearningApi === 'boolean') {
    safe.enableLearningApi = raw.enableLearningApi;
  }
  if (isOneOf(raw.voiceMode, ['ai', 'device'])) {
    safe.voiceMode = raw.voiceMode;
  }
  if (typeof raw.dailyReminderEnabled === 'boolean') {
    safe.dailyReminderEnabled = raw.dailyReminderEnabled;
  }
  if (typeof raw.dailyReminderTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.dailyReminderTime)) {
    safe.dailyReminderTime = raw.dailyReminderTime;
  }
  if (typeof raw.showDailyEncouragement === 'boolean') {
    safe.showDailyEncouragement = raw.showDailyEncouragement;
  }

  return safe;
}

export function loadSettings() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_SETTINGS };
    }
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(partial) {
  const merged = sanitizeSettings({
    ...loadSettings(),
    ...(partial && typeof partial === 'object' ? partial : {})
  });
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Bỏ qua nhẹ nhàng nếu trình duyệt ở chế độ hạn chế lưu trữ
  }
  return merged;
}

export function resetSettings() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Bỏ qua nhẹ nhàng
  }
  return { ...DEFAULT_SETTINGS };
}
