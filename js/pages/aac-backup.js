/**
 * VANHMICO - Xuất / Nhập sao lưu dữ liệu cá nhân (Thẻ AAC tùy chỉnh + Cài đặt)
 * Hoàn toàn cục bộ, kiểm tra chặt chẽ cấu trúc & kích thước dữ liệu trước khi nhập.
 */

import { loadSettings, saveSettings } from '../shared/storage.js';
import { getAllCustomCards, replaceAllCustomCards } from './aac-db.js';

export const BACKUP_FORMAT = 'vanhmico-backup';
export const BACKUP_VERSION = 1;
const MAX_BACKUP_BYTES = 25 * 1024 * 1024; // 25MB
const MAX_CUSTOM_CARDS = 200;
const ALLOWED_CATEGORIES = ['cot-loi', 'nhu-cau', 'cam-xuc', 'suc-khoe', 'nguoi-than', 'noi-chon'];

function isSafeImageDataUrl(value) {
  if (value === null || value === undefined || value === '') {
    return true;
  }
  if (typeof value !== 'string') {
    return false;
  }
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value);
}

/**
 * Kiểm tra & làm sạch một thẻ AAC tùy chỉnh từ tệp sao lưu.
 */
export function sanitizeImportedCard(raw) {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const label = typeof raw.label === 'string' ? raw.label.trim().slice(0, 24) : '';
  if (!label) {
    return null;
  }
  const category = ALLOWED_CATEGORIES.includes(raw.category) ? raw.category : 'nhu-cau';
  const emoji = typeof raw.emoji === 'string' && raw.emoji.trim() ? raw.emoji.trim().slice(0, 6) : '⭐';
  const rawId = typeof raw.id === 'string' && raw.id.trim()
    ? raw.id.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
    : `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const id = rawId.startsWith('custom-') ? rawId : `custom-${rawId}`;
  const image = isSafeImageDataUrl(raw.image) && raw.image ? raw.image : null;
  const speakText = typeof raw.speakText === 'string' && raw.speakText.trim()
    ? raw.speakText.trim().slice(0, 40)
    : label.toLowerCase();
  const createdAt = typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
    ? raw.createdAt
    : Date.now();

  return {
    id,
    label,
    speakText,
    category,
    emoji,
    image,
    audio: null,
    isCustom: true,
    createdAt
  };
}

/**
 * Tạo đối tượng payload sao lưu chuẩn từ trạng thái hiện tại trên máy.
 */
export async function buildBackupPayload({ includeSettings = true } = {}) {
  let customCards = [];
  try {
    customCards = await getAllCustomCards();
  } catch {
    customCards = [];
  }

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    settings: includeSettings ? loadSettings() : undefined,
    customCards: customCards.slice(0, MAX_CUSTOM_CARDS)
  };
}

/**
 * Xuất bản sao lưu ra tệp .json cho người dùng tải về điện thoại/máy tính.
 */
export async function downloadBackupFile({ includeSettings = true } = {}) {
  const payload = await buildBackupPayload({ includeSettings });
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `vanhmico-backup-${dateTag}.json`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  return {
    ok: true,
    filename,
    cardCount: payload.customCards.length
  };
}

/**
 * Xác thực chuỗi JSON sao lưu (pure function, dễ unit-test).
 */
export function parseAndValidateBackup(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, error: 'empty' };
  }
  let parsed = null;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'invalid_json' };
  }

  if (!parsed || typeof parsed !== 'object' || parsed.format !== BACKUP_FORMAT) {
    return { ok: false, error: 'invalid_format' };
  }

  const rawCards = Array.isArray(parsed.customCards) ? parsed.customCards : [];
  const cards = [];
  const seenIds = new Set();
  for (const item of rawCards.slice(0, MAX_CUSTOM_CARDS)) {
    const clean = sanitizeImportedCard(item);
    if (clean && !seenIds.has(clean.id)) {
      seenIds.add(clean.id);
      cards.push(clean);
    }
  }

  const settings = parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : null;

  return {
    ok: true,
    version: parsed.version || BACKUP_VERSION,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : null,
    cards,
    settings
  };
}

/**
 * Đọc tệp .json người dùng chọn và khôi phục an toàn vào IndexedDB + LocalStorage.
 */
export async function importBackupFile(file, { restoreSettings = true } = {}) {
  if (!file) {
    return { ok: false, error: 'empty' };
  }
  if (file.size > MAX_BACKUP_BYTES) {
    return { ok: false, error: 'too_large' };
  }

  const text = await file.text();
  const parsed = parseAndValidateBackup(text);
  if (!parsed.ok) {
    return parsed;
  }

  await replaceAllCustomCards(parsed.cards);

  let updatedSettings = null;
  if (restoreSettings && parsed.settings) {
    updatedSettings = saveSettings(parsed.settings);
  }

  return {
    ok: true,
    cardCount: parsed.cards.length,
    cards: parsed.cards,
    settings: updatedSettings
  };
}
