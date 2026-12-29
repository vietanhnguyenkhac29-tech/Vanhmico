/**
 * VANHMICO - Daily AI Encouragement Reminder (Web/PWA + Android Native Bridge)
 * - Loads 90 gentle, encouraging messages from data/daily-reminders.json (VI / EN / JA)
 * - Picks one random message per calendar day without repeating until the full cycle is shown
 * - Syncs settings with Android native AlarmManager via window.VanhmicoNative when running in APK
 * - Gracefully supports Web Notification API + calm in-app card on iOS/desktop/other browsers
 */

const REMINDER_STATE_KEY = 'vanhmico.dailyReminder.v1';
const REMINDER_DATA_URL = './data/daily-reminders.json';

let cachedBank = null;

export function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseTimeHHMM(raw) {
  if (typeof raw !== 'string') {
    return { hour: 9, minute: 0, value: '09:00' };
  }
  const match = raw.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!match) {
    return { hour: 9, minute: 0, value: '09:00' };
  }
  return { hour: Number(match[1]), minute: Number(match[2]), value: `${match[1]}:${match[2]}` };
}

/**
 * Pure anti-repeat daily random picker (safe to unit-test in Node).
 * Returns { message, nextState }.
 */
export function pickDailyMessage(messages, state = null, dateKey = getLocalDateKey(), options = {}) {
  if (!Array.isArray(messages) || messages.length === 0) {
    return { message: null, nextState: { lastDate: dateKey, lastId: null, shownIds: [] } };
  }

  const safeState = state && typeof state === 'object' ? state : {};
  const validIds = new Set(messages.map((m) => m.id));
  const forceShuffle = Boolean(options.forceShuffle);
  const rng = typeof options.random === 'function' ? options.random : Math.random;

  // Reuse today's chosen message unless user explicitly taps "Another note"
  if (!forceShuffle && safeState.lastDate === dateKey && validIds.has(safeState.lastId)) {
    const existing = messages.find((m) => m.id === safeState.lastId);
    if (existing) {
      return {
        message: existing,
        nextState: {
          lastDate: dateKey,
          lastId: existing.id,
          shownIds: Array.isArray(safeState.shownIds)
            ? safeState.shownIds.filter((id) => validIds.has(id))
            : [existing.id]
        }
      };
    }
  }

  let shown = Array.isArray(safeState.shownIds)
    ? safeState.shownIds.filter((id) => validIds.has(id))
    : [];

  let candidates = messages.filter((m) => !shown.includes(m.id));
  if (candidates.length === 0) {
    // Completed full cycle — restart cleanly, avoiding immediate repeat of lastId if possible
    shown = [];
    candidates = messages.length > 1 && safeState.lastId
      ? messages.filter((m) => m.id !== safeState.lastId)
      : messages.slice();
  }

  const idx = Math.min(candidates.length - 1, Math.max(0, Math.floor(rng() * candidates.length)));
  const chosen = candidates[idx];
  const nextShown = [...shown, chosen.id];

  return {
    message: chosen,
    nextState: {
      lastDate: dateKey,
      lastId: chosen.id,
      shownIds: nextShown
    }
  };
}

function loadStateMap() {
  try {
    const raw = window.localStorage.getItem(REMINDER_STATE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveStateMap(map) {
  try {
    window.localStorage.setItem(REMINDER_STATE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors gently
  }
}

export async function loadReminderBank() {
  if (cachedBank) {
    return cachedBank;
  }
  const res = await fetch(REMINDER_DATA_URL, { cache: 'default' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const data = await res.json();
  cachedBank = data && data.messages ? data.messages : {};
  return cachedBank;
}

export async function getTodayEncouragement(lang = 'vi', { forceShuffle = false } = {}) {
  const bank = await loadReminderBank();
  const safeLang = bank[lang] ? lang : 'vi';
  const messages = Array.isArray(bank[safeLang]) ? bank[safeLang] : [];
  const stateMap = loadStateMap();
  const dateKey = getLocalDateKey();

  const { message, nextState } = pickDailyMessage(messages, stateMap[safeLang], dateKey, {
    forceShuffle
  });
  stateMap[safeLang] = nextState;
  saveStateMap(stateMap);
  return message;
}

export function hasNativeBridge() {
  return (
    typeof window !== 'undefined' &&
    window.VanhmicoNative &&
    typeof window.VanhmicoNative.setDailyReminder === 'function'
  );
}

export function getNativeReminderEnabled() {
  if (
    typeof window !== 'undefined' &&
    window.VanhmicoNative &&
    typeof window.VanhmicoNative.isDailyReminderEnabled === 'function'
  ) {
    try {
      return Boolean(window.VanhmicoNative.isDailyReminderEnabled());
    } catch {
      return null;
    }
  }
  return null;
}

export function isWebNotificationSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function syncNativeReminder(settings) {
  if (!hasNativeBridge() || !settings) {
    return false;
  }
  try {
    const { hour, minute } = parseTimeHHMM(settings.dailyReminderTime);
    window.VanhmicoNative.setDailyReminder(
      Boolean(settings.dailyReminderEnabled),
      hour,
      minute,
      settings.language || 'vi'
    );
    return true;
  } catch {
    return false;
  }
}

export async function requestReminderPermission() {
  if (hasNativeBridge()) {
    if (typeof window.VanhmicoNative.requestNotificationPermission === 'function') {
      try {
        window.VanhmicoNative.requestNotificationPermission();
      } catch {
        // Ignore bridge errors
      }
    }
    return 'native';
  }
  if (!isWebNotificationSupported()) {
    return 'unsupported';
  }
  try {
    if (Notification.permission === 'granted') {
      return 'granted';
    }
    if (Notification.permission === 'denied') {
      return 'denied';
    }
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return 'unsupported';
  }
}

export async function sendTestReminderNotification(lang = 'vi') {
  const msg = (await getTodayEncouragement(lang)) || {
    title: 'VANHMICO',
    body: 'Bạn đang làm rất tốt! Lúc nào thoải mái, vào luyện nhẹ cùng mình nhé.'
  };

  if (hasNativeBridge() && typeof window.VanhmicoNative.showTestNotification === 'function') {
    try {
      window.VanhmicoNative.showTestNotification(msg.title, msg.body);
      return { delivered: 'native', message: msg };
    } catch {
      return { delivered: 'fallback', message: msg };
    }
  }

  if (isWebNotificationSupported()) {
    try {
      let perm = Notification.permission;
      if (perm === 'default') {
        perm = await Notification.requestPermission();
      }
      if (perm === 'granted') {
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg && typeof reg.showNotification === 'function') {
            await reg.showNotification(msg.title, {
              body: msg.body,
              icon: './assets/icons/icon-192.png',
              badge: './assets/icons/icon-192.png',
              tag: 'vanhmico-daily-test'
            });
            return { delivered: 'web', message: msg };
          }
        }
        new Notification(msg.title, {
          body: msg.body,
          icon: './assets/icons/icon-192.png'
        });
        return { delivered: 'web', message: msg };
      }
      return { delivered: perm === 'denied' ? 'denied' : 'fallback', message: msg };
    } catch {
      return { delivered: 'fallback', message: msg };
    }
  }

  return { delivered: 'fallback', message: msg };
}
