#!/usr/bin/env node
/**
 * VANHMICO - Automated quality & consistency validator (zero external dependencies)
 * Checks:
 * 1. JS syntax (`node --check`) across js/, sw.js, scripts/
 * 2. JSON validity across data/, data/i18n/, manifest.json
 * 3. UI_STRINGS key parity across VI / EN / JA
 * 4. Localized content coverage across all lessons, signs, groups, AAC cards, categories
 * 5. Service Worker CORE_ASSETS existence on disk
 * 6. Pure unit checks for MediaPipe loader constants and AAC backup validation
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
let failures = 0;

function pass(msg) {
  console.log(`PASS: ${msg}`);
}

function fail(msg) {
  failures += 1;
  console.error(`FAIL: ${msg}`);
}

function walkFiles(dir, extFilter) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, extFilter));
    } else if (extFilter.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results.sort();
}

// 1. Syntax check JS files
const jsFiles = [
  ...walkFiles(path.join(ROOT, 'js'), ['.js', '.mjs']),
  ...walkFiles(path.join(ROOT, 'scripts'), ['.js', '.mjs']),
  path.join(ROOT, 'sw.js')
].filter((f) => fs.existsSync(f));

for (const file of jsFiles) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (err) {
    fail(`Syntax error in ${path.relative(ROOT, file)}: ${err.stderr?.toString() || err.message}`);
  }
}
pass(`JS syntax check (${jsFiles.length} files)`);

// 2. JSON validity
const jsonFiles = [
  path.join(ROOT, 'manifest.json'),
  ...walkFiles(path.join(ROOT, 'data'), ['.json'])
];
const jsonMap = {};
for (const file of jsonFiles) {
  try {
    jsonMap[path.relative(ROOT, file)] = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    fail(`Invalid JSON in ${path.relative(ROOT, file)}: ${err.message}`);
  }
}
pass(`JSON validity check (${jsonFiles.length} files)`);

// 3. UI_STRINGS key parity
const { UI_STRINGS } = await import(pathToFileURL(path.join(ROOT, 'js/shared/i18n-strings.js')).href);
const viKeys = Object.keys(UI_STRINGS.vi).sort();
for (const lang of ['en', 'ja']) {
  const keys = Object.keys(UI_STRINGS[lang]).sort();
  const missing = viKeys.filter((k) => !(k in UI_STRINGS[lang]));
  const extra = keys.filter((k) => !(k in UI_STRINGS.vi));
  if (missing.length || extra.length) {
    fail(`UI_STRINGS parity mismatch for '${lang}': missing=[${missing.join(',')}] extra=[${extra.join(',')}]`);
  } else {
    pass(`UI_STRINGS parity '${lang}' (${keys.length} keys)`);
  }
}

// 4. Data localization coverage (EN & JA)
const sl = jsonMap['data/sign-language.json'];
const aac = jsonMap['data/aac-cards.json'];
const pron = jsonMap['data/pronunciation.json'];
const pronItems = (pron.levels || []).flatMap((l) => l.items || []);

for (const lang of ['en', 'ja']) {
  const loc = jsonMap[`data/i18n/${lang}.json`];
  const missingSignGroups = sl.groups.map((g) => g.id).filter((id) => !loc.signLanguage?.groups?.[id]);
  const missingSignItems = sl.items.map((i) => i.id).filter((id) => !loc.signLanguage?.items?.[id]);
  const missingAacCats = aac.categories.map((c) => c.id).filter((id) => !loc.aac?.categories?.[id]);
  const missingAacCards = aac.cards.map((c) => c.id).filter((id) => !loc.aac?.cards?.[id]);
  const missingPron = pronItems.map((p) => p.id).filter((id) => !loc.pronunciation?.items?.[id]);

  if (missingSignGroups.length || missingSignItems.length || missingAacCats.length || missingAacCards.length || missingPron.length) {
    fail(`i18n data mismatch '${lang}': signGroups=${missingSignGroups} signItems=${missingSignItems} aacCats=${missingAacCats} aacCards=${missingAacCards} pron=${missingPron}`);
  } else {
    pass(`i18n data coverage '${lang}' (pron=${pronItems.length}, sign=${sl.items.length}, aac=${aac.cards.length})`);
  }
}

// 5. Unique IDs check
function checkUniqueIds(list, label) {
  const seen = new Set();
  const dupes = [];
  for (const item of list) {
    if (seen.has(item.id)) dupes.push(item.id);
    seen.add(item.id);
  }
  if (dupes.length) {
    fail(`Duplicate IDs in ${label}: ${dupes.join(', ')}`);
  } else {
    pass(`Unique IDs in ${label} (${list.length})`);
  }
}
checkUniqueIds(pronItems, 'pronunciation.json');
checkUniqueIds(sl.items, 'sign-language.json');
checkUniqueIds(aac.cards, 'aac-cards.json');

// 6. sw.js CORE_ASSETS existence
const swText = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const match = swText.match(/const CORE_ASSETS = \[([\s\S]*?)\];/);
if (!match) {
  fail('Could not parse CORE_ASSETS in sw.js');
} else {
  const assets = Array.from(match[1].matchAll(/'([^']+)'/g)).map((m) => m[1]);
  const missingAssets = assets.filter((a) => {
    const clean = a.replace(/^\.\//, '');
    if (!clean) return false;
    return !fs.existsSync(path.join(ROOT, clean));
  });
  if (missingAssets.length) {
    fail(`Missing sw.js CORE_ASSETS on disk: ${missingAssets.join(', ')}`);
  } else {
    pass(`sw.js CORE_ASSETS exist on disk (${assets.length} entries)`);
  }
}

// 7. Unit tests for mediapipe-loader & aac-backup
const mp = await import(pathToFileURL(path.join(ROOT, 'js/shared/mediapipe-loader.js')).href);
const urls = mp.getOfflineAiAssetUrls();
if (!Array.isArray(urls) || urls.length < 5 || !urls.includes(mp.MP_FACE_MODEL_URL) || !urls.includes(mp.MP_HAND_MODEL_URL)) {
  fail('mediapipe-loader getOfflineAiAssetUrls incomplete');
} else {
  pass(`mediapipe-loader exports valid asset list (${urls.length} URLs)`);
}

const backup = await import(pathToFileURL(path.join(ROOT, 'js/pages/aac-backup.js')).href);
const bad = backup.parseAndValidateBackup('{"foo":"bar"}');
const good = backup.parseAndValidateBackup(JSON.stringify({
  format: backup.BACKUP_FORMAT,
  version: 1,
  customCards: [
    { id: 'c1', label: 'Cam', category: 'nhu-cau', emoji: '🍊', image: 'data:image/png;base64,iVBORw0KGgo=' },
    { id: 'c2', label: 'BadImg', category: 'unknown-cat', emoji: '⭐', image: 'javascript:alert(1)' }
  ],
  settings: { language: 'en' }
}));
if (bad.ok || !good.ok || good.cards.length !== 2 || good.cards[1].image !== null || good.cards[1].category !== 'nhu-cau') {
  fail('aac-backup parseAndValidateBackup unit check failed');
} else {
  pass('aac-backup sanitization & validation unit check');
}

// 8. Daily AI encouragement reminders validation & unit test
const drData = jsonMap['data/daily-reminders.json'];
const drLangs = ['vi', 'en', 'ja'];
let drOk = true;
for (const lang of drLangs) {
  const list = drData?.messages?.[lang];
  if (!Array.isArray(list) || list.length < 28) {
    fail(`daily-reminders.json '${lang}' should have >= 28 messages (got ${list?.length || 0})`);
    drOk = false;
    continue;
  }
  const seen = new Set();
  for (const item of list) {
    if (!item?.id || !item?.title?.trim() || !item?.body?.trim() || seen.has(item.id)) {
      fail(`daily-reminders.json invalid or duplicate entry in '${lang}': ${JSON.stringify(item)}`);
      drOk = false;
      break;
    }
    seen.add(item.id);
  }
}
if (drOk) {
  pass(`daily-reminders.json valid (${drLangs.map((l) => `${l}=${drData.messages[l].length}`).join(', ')})`);
}

const drMod = await import(pathToFileURL(path.join(ROOT, 'js/shared/daily-reminder.js')).href);
const sample = [{ id: 'a', title: 'A', body: 'a' }, { id: 'b', title: 'B', body: 'b' }];
const r1 = drMod.pickDailyMessage(sample, null, '2026-12-29', { random: () => 0 });
const r2 = drMod.pickDailyMessage(sample, r1.nextState, '2026-12-29', { random: () => 0.99 });
const r3 = drMod.pickDailyMessage(sample, r2.nextState, '2026-12-30', { random: () => 0 });
const r4 = drMod.pickDailyMessage(sample, r3.nextState, '2026-12-31', { random: () => 0 });
const tOk = drMod.parseTimeHHMM('08:30').value === '08:30' && drMod.parseTimeHHMM('99:99').value === '09:00';
if (r1.message.id !== 'a' || r2.message.id !== 'a' || r3.message.id !== 'b' || r4.message.id !== 'a' || !tOk) {
  fail('daily-reminder pickDailyMessage / parseTimeHHMM unit check failed');
} else {
  pass('daily-reminder anti-repeat cycling & time parser unit check');
}

if (failures > 0) {
  console.error(`\nValidation failed with ${failures} issue(s).`);
  process.exit(1);
}
console.log('\nAll checks passed!');
