/**
 * VANHMICO - Điều khiển trang Bảng giao tiếp chạm AAC (aac-board.html)
 */

import { playSample, playSequence, stopAllAudio } from '../shared/audio.js';
import { createMirrorController } from '../shared/mirror.js';
import { createAacHolisticController } from '../shared/aac-holistic-tracker.js';
import { registerCleanup } from '../shared/cleanup.js';
import { loadSettings } from '../shared/storage.js';
import { applyDisplayPreferences, getLangMeta, loadLocalizedData, t } from '../shared/i18n.js';
import { createEl, fetchLocalJson, hideToast, isSafeLocalMediaUrl, renderScienceNote, showToast, trapModalFocus } from '../shared/dom.js';
import { registerServiceWorker } from '../shared/pwa.js';
import { getAllCustomCards, addCustomCard, deleteCustomCard, compressImageFile } from './aac-db.js';
import { downloadBackupFile, importBackupFile } from './aac-backup.js';

const MAX_SENTENCE_ITEMS = 12;

const sentenceStripEl = document.getElementById('sentenceStrip');
const speakSentenceBtn = document.getElementById('speakSentenceBtn');
const undoCardBtn = document.getElementById('undoCardBtn');
const clearSentenceBtn = document.getElementById('clearSentenceBtn');
const aacStageEl = document.getElementById('aacStage');
const statusBannerEl = document.getElementById('statusBanner');
const aacFiltersEl = document.getElementById('aacFilters');
const aacGridEl = document.getElementById('aacGrid');
const scienceNoteContainerEl = document.getElementById('scienceNoteContainer');

const toggleManageCardsBtn = document.getElementById('toggleManageCardsBtn');
const toggleManageCardsLabel = document.getElementById('toggleManageCardsLabel');
const companionToolbar = document.getElementById('companionToolbar');
const openAddCardBtn = document.getElementById('openAddCardBtn');
const exportBackupBtn = document.getElementById('exportBackupBtn');
const importBackupBtn = document.getElementById('importBackupBtn');
const importBackupInput = document.getElementById('importBackupInput');
const lockCompanionBtn = document.getElementById('lockCompanionBtn');

const mirrorToggleBtn = document.getElementById('mirrorToggleBtn');
const mirrorPanelEl = document.getElementById('mirrorPanel');
const mirrorVideoEl = document.getElementById('mirrorVideo');
const holisticCanvasEl = document.getElementById('holisticCanvas');
const mirrorPlaceholderEl = document.getElementById('mirrorPlaceholder');
const holisticTrackToggleBtn = document.getElementById('holisticTrackToggleBtn');
const closeMirrorBtn = document.getElementById('closeMirrorBtn');
const holisticFeedbackBoxEl = document.getElementById('holisticFeedbackBox');
const holisticFaceBadgeEl = document.getElementById('holisticFaceBadge');
const holisticHandBadgeEl = document.getElementById('holisticHandBadge');
const emotionBannerEl = document.getElementById('emotionBanner');
const emotionEmojiEl = document.getElementById('emotionEmoji');
const emotionNameEl = document.getElementById('emotionName');
const emotionScoreTextEl = document.getElementById('emotionScoreText');
const emotionMeterFillEl = document.getElementById('emotionMeterFill');
const suggestEmotionCardBtn = document.getElementById('suggestEmotionCardBtn');
const suggestEmotionCardLabel = document.getElementById('suggestEmotionCardLabel');
const holisticFeedbackHintEl = document.getElementById('holisticFeedbackHint');
const metricEmotionValueEl = document.getElementById('metricEmotionValue');
const metricMouthValueEl = document.getElementById('metricMouthValue');
const metricHandsValueEl = document.getElementById('metricHandsValue');

const addCardModal = document.getElementById('addCardModal');
const closeAddCardModal = document.getElementById('closeAddCardModal');
const cancelAddCardBtn = document.getElementById('cancelAddCardBtn');
const addCardForm = document.getElementById('addCardForm');
const cardLabelInput = document.getElementById('cardLabelInput');
const cardCategoryInput = document.getElementById('cardCategoryInput');
const cardEmojiInput = document.getElementById('cardEmojiInput');
const cardPhotoInput = document.getElementById('cardPhotoInput');
const photoPreviewBox = document.getElementById('photoPreviewBox');
const photoPreviewImg = document.getElementById('photoPreviewImg');
const formMessage = document.getElementById('formMessage');
const saveCardBtn = document.getElementById('saveCardBtn');

const deleteConfirmModal = document.getElementById('deleteConfirmModal');
const closeDeleteModal = document.getElementById('closeDeleteModal');
const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
const deleteConfirmText = document.getElementById('deleteConfirmText');

const settings = loadSettings();
applyDisplayPreferences(settings);
const speechRate = settings.aacSpeed || 1.0;
const autoSpeakOnTap = settings.autoSpeakOnTap !== false;
const activeLang = settings.language || 'vi';
const activeLangMeta = getLangMeta(activeLang);

let categories = [];
let defaultCards = [];
let customCards = [];
let activeCategory = 'all';
let sentence = [];
let companionUnlocked = false;
let pendingImageDataUrl = null;
let pendingDeleteCard = null;
let photoSeq = 0;
let lastAddModalTrigger = null;
let lastDeleteModalTrigger = null;
let currentSuggestedCard = null;

const mirror = createMirrorController(mirrorVideoEl, mirrorPlaceholderEl);

function setStatus(message, variant = 'info') {
  if (!statusBannerEl) {
    return;
  }
  if (!message) {
    statusBannerEl.hidden = true;
    return;
  }
  statusBannerEl.hidden = false;
  statusBannerEl.textContent = message;
  statusBannerEl.className = 'status-banner';
  if (variant === 'warn') {
    statusBannerEl.classList.add('status-banner--warn');
  } else if (variant === 'success') {
    statusBannerEl.classList.add('status-banner--success');
  }
}

function setHolisticTrackBtnLabel(key) {
  const span = holisticTrackToggleBtn.querySelector('span');
  if (span) {
    span.setAttribute('data-i18n', key);
    span.textContent = t(activeLang, key);
  } else {
    holisticTrackToggleBtn.textContent = t(activeLang, key);
  }
}

function describeMouthShort(mouthInfo) {
  if (!mouthInfo) return '—';
  if (mouthInfo.shapeState === 'pucker') return t(activeLang, 'shapePucker');
  if (mouthInfo.shapeState === 'round') return t(activeLang, 'shapeRound');
  if (mouthInfo.shapeState === 'smile') return t(activeLang, 'shapeSmile');
  if (mouthInfo.openLevel === 'open') return t(activeLang, 'openWide');
  if (mouthInfo.openLevel === 'closed') return t(activeLang, 'openClosed');
  return t(activeLang, 'shapeNeutral');
}

function describeHandsShort(analyzedHands, isWaving) {
  if (!Array.isArray(analyzedHands) || analyzedHands.length === 0) {
    return '—';
  }
  const h1 = analyzedHands[0];
  if (isWaving && h1.palmOpen) return t(activeLang, 'handGestureWave');
  if (h1.thumbUp && !h1.fingers.middle && !h1.fingers.ring && !h1.fingers.pinky) {
    return t(activeLang, 'handGestureThumbUp');
  }
  if (h1.fingers.index && !h1.fingers.middle && !h1.fingers.ring && !h1.fingers.pinky) {
    return t(activeLang, 'handGesturePoint');
  }
  if (h1.pinched) return t(activeLang, 'handGesturePinch');
  if (h1.palmOpen) return t(activeLang, 'handGestureOpen');
  return t(activeLang, 'handGestureCount').replace('{n}', String(h1.extendedCount));
}

function resetHolisticFeedback() {
  holisticFaceBadgeEl.textContent = t(activeLang, 'noFaceDetected');
  holisticHandBadgeEl.textContent = t(activeLang, 'handsCountNone');
  emotionBannerEl.dataset.emotion = 'neutral';
  emotionEmojiEl.textContent = '🙂';
  emotionNameEl.textContent = t(activeLang, 'emotionNeutral');
  emotionScoreTextEl.textContent = '—';
  emotionMeterFillEl.style.width = '0%';
  metricEmotionValueEl.textContent = '—';
  metricMouthValueEl.textContent = '—';
  metricHandsValueEl.textContent = '—';
  currentSuggestedCard = null;
  suggestEmotionCardBtn.hidden = true;
  holisticFeedbackHintEl.textContent = t(activeLang, 'holisticStartHint');
  holisticFeedbackBoxEl.classList.remove('has-detection');
}

const holisticTracker = createAacHolisticController({
  videoEl: mirrorVideoEl,
  canvasEl: holisticCanvasEl,
  onStatusChange: ({ state, messageKey }) => {
    if (state === 'loading') {
      holisticFeedbackBoxEl.hidden = false;
      holisticFeedbackHintEl.textContent = t(activeLang, messageKey || 'holisticLoading');
      holisticTrackToggleBtn.disabled = true;
    } else if (state === 'running') {
      holisticTrackToggleBtn.disabled = false;
      holisticTrackToggleBtn.setAttribute('aria-pressed', 'true');
      holisticTrackToggleBtn.classList.add('big-btn--active');
      setHolisticTrackBtnLabel('holisticTrackStopBtn');
      holisticCanvasEl.hidden = false;
      holisticFeedbackBoxEl.hidden = false;
      holisticFeedbackHintEl.textContent = t(activeLang, messageKey || 'holisticRunning');
    } else if (state === 'error') {
      holisticTrackToggleBtn.disabled = false;
      holisticTrackToggleBtn.setAttribute('aria-pressed', 'false');
      holisticTrackToggleBtn.classList.remove('big-btn--active');
      setHolisticTrackBtnLabel('holisticTrackBtn');
      holisticCanvasEl.hidden = true;
      holisticFeedbackBoxEl.hidden = false;
      holisticFeedbackHintEl.textContent = t(activeLang, messageKey || 'holisticLoadError');
    }
  },
  onFrameResult: ({ faceDetected, mouthInfo, emotion, handCount, analyzedHands, isWaving, stopped }) => {
    if (stopped) {
      resetHolisticFeedback();
      return;
    }

    holisticFaceBadgeEl.textContent = faceDetected
      ? t(activeLang, 'faceDetected')
      : t(activeLang, 'noFaceDetected');
    holisticHandBadgeEl.textContent = handCount === 0
      ? t(activeLang, 'handsCountNone')
      : handCount === 1
        ? t(activeLang, 'oneHandDetected')
        : t(activeLang, 'twoHandsDetected');

    holisticFeedbackBoxEl.classList.toggle('has-detection', faceDetected || handCount > 0);

    if (faceDetected && emotion) {
      const label = t(activeLang, emotion.labelKey);
      emotionBannerEl.dataset.emotion = emotion.key;
      emotionEmojiEl.textContent = emotion.emoji;
      emotionNameEl.textContent = label;
      emotionScoreTextEl.textContent = `${emotion.confidence}%`;
      emotionMeterFillEl.style.width = `${emotion.confidence}%`;
      metricEmotionValueEl.textContent = label;

      const matchedCard = emotion.cardId
        ? defaultCards.find((card) => card.id === emotion.cardId) || null
        : null;
      if (matchedCard && emotion.key !== 'neutral') {
        currentSuggestedCard = matchedCard;
        suggestEmotionCardLabel.textContent = `${t(activeLang, 'addSuggestedCard')}: ${matchedCard.emoji} ${matchedCard.label}`;
        suggestEmotionCardBtn.hidden = false;
      } else {
        currentSuggestedCard = null;
        suggestEmotionCardBtn.hidden = true;
      }
    } else {
      emotionBannerEl.dataset.emotion = 'neutral';
      emotionEmojiEl.textContent = '🙂';
      emotionNameEl.textContent = t(activeLang, 'emotionNeutral');
      emotionScoreTextEl.textContent = '—';
      emotionMeterFillEl.style.width = '0%';
      metricEmotionValueEl.textContent = '—';
      currentSuggestedCard = null;
      suggestEmotionCardBtn.hidden = true;
    }

    metricMouthValueEl.textContent = faceDetected ? describeMouthShort(mouthInfo) : '—';
    metricHandsValueEl.textContent = describeHandsShort(analyzedHands, isWaving);
  }
});

function stopHolisticTrackingUi() {
  holisticTracker.stop();
  holisticCanvasEl.hidden = true;
  holisticTrackToggleBtn.disabled = false;
  holisticTrackToggleBtn.setAttribute('aria-pressed', 'false');
  holisticTrackToggleBtn.classList.remove('big-btn--active');
  setHolisticTrackBtnLabel('holisticTrackBtn');
  resetHolisticFeedback();
}

function setMirrorUi(open) {
  mirrorPanelEl.hidden = !open;
  aacStageEl.classList.toggle('is-mirror-open', open);
  mirrorToggleBtn.setAttribute('aria-pressed', open ? 'true' : 'false');
  mirrorToggleBtn.classList.toggle('big-btn--active', open);
}

function getCombinedCards() {
  return [...customCards, ...defaultCards];
}

function getVisibleCards() {
  const all = getCombinedCards();
  if (activeCategory === 'all') {
    return all;
  }
  return all.filter((card) => card.category === activeCategory);
}

function setCompanionMode(unlocked) {
  companionUnlocked = unlocked;
  companionToolbar.hidden = !unlocked;
  toggleManageCardsBtn.classList.toggle('big-btn--active', unlocked);
  toggleManageCardsBtn.setAttribute('aria-pressed', unlocked ? 'true' : 'false');
  toggleManageCardsLabel.textContent = unlocked
    ? t(activeLang, 'manageCardsDoneBtn')
    : t(activeLang, 'manageCardsBtn');
  renderGrid();
}

function renderSentence() {
  sentenceStripEl.replaceChildren();
  const hasItems = sentence.length > 0;
  speakSentenceBtn.disabled = !hasItems;
  undoCardBtn.disabled = !hasItems;
  clearSentenceBtn.disabled = !hasItems;

  if (!hasItems) {
    sentenceStripEl.appendChild(
      createEl('span', { className: 'sentence-placeholder', text: t(activeLang, 'sentencePlaceholder') })
    );
    return;
  }

  sentence.forEach((card, idx) => {
    const chip = createEl('button', {
      type: 'button',
      className: `sentence-chip cat-${card.category}`,
      dataset: { sentenceIdx: idx },
      'aria-label': t(activeLang, 'ariaRemoveCard').replace('{label}', card.label)
    });

    if (card.image && isSafeLocalMediaUrl(card.image)) {
      chip.appendChild(createEl('img', { src: card.image, alt: card.label }));
    } else {
      chip.appendChild(createEl('span', { className: 'sentence-chip__emoji', 'aria-hidden': 'true', text: card.emoji || '💬' }));
    }
    chip.appendChild(createEl('span', { text: card.label }));

    chip.addEventListener('click', () => {
      sentence.splice(idx, 1);
      renderSentence();
    });

    sentenceStripEl.appendChild(chip);
  });

  sentenceStripEl.scrollLeft = sentenceStripEl.scrollWidth;
}

function renderFilters() {
  aacFiltersEl.replaceChildren();
  categories.forEach((cat) => {
    const btn = createEl('button', {
      type: 'button',
      className: `aac-filter-btn aac-filter-btn--${cat.id}`,
      'aria-pressed': cat.id === activeCategory ? 'true' : 'false'
    }, [
      createEl('span', { 'aria-hidden': 'true', text: cat.emoji }),
      createEl('span', { text: cat.title })
    ]);

    btn.addEventListener('click', () => {
      activeCategory = cat.id;
      renderFilters();
      renderGrid();
    });

    aacFiltersEl.appendChild(btn);
  });
}

function handleTapCard(card) {
  if (sentence.length >= MAX_SENTENCE_ITEMS) {
    showToast(t(activeLang, 'toastSentenceFull').replace('{max}', String(MAX_SENTENCE_ITEMS)));
  } else {
    sentence.push(card);
    renderSentence();
  }

  if (autoSpeakOnTap) {
    playSample({
      text: card.speakText || card.label,
      audioUrl: card.audio || null,
      rate: speechRate,
      lang: activeLangMeta.speechLang,
      moduleName: 'aac',
      itemId: card.id
    }).then((res) => {
      if (res?.fallbackReason === 'offline') {
        showToast(t(activeLang, 'toastVoiceFallbackOffline'));
      } else if (res?.fallbackReason === 'ai_unavailable') {
        showToast(t(activeLang, 'toastVoiceFallbackAi'));
      }
    });
  }
}

function openDeleteConfirm(card, triggerEl = null) {
  hideToast();
  pendingDeleteCard = card;
  lastDeleteModalTrigger = triggerEl || document.activeElement;
  deleteConfirmText.textContent = t(activeLang, 'deleteConfirmQuestion').replace('{label}', card.label);
  deleteConfirmModal.hidden = false;
  cancelDeleteBtn.focus();
}

function closeDeleteConfirm() {
  pendingDeleteCard = null;
  deleteConfirmModal.hidden = true;
  if (lastDeleteModalTrigger && typeof lastDeleteModalTrigger.focus === 'function' && lastDeleteModalTrigger.isConnected) {
    lastDeleteModalTrigger.focus();
  }
  lastDeleteModalTrigger = null;
}

function renderGrid() {
  aacGridEl.replaceChildren();
  const cards = getVisibleCards();

  if (cards.length === 0) {
    aacGridEl.appendChild(
      createEl('p', { className: 'aac-empty', text: t(activeLang, 'emptyCategory') })
    );
    return;
  }

  cards.forEach((card) => {
    const wrap = createEl('div', { className: 'aac-card-wrap' });
    const mediaBox = createEl('div', { className: 'aac-card__media' });

    if (card.image && isSafeLocalMediaUrl(card.image)) {
      mediaBox.appendChild(createEl('img', {
        className: 'aac-card__img',
        src: card.image,
        alt: card.label
      }));
    } else {
      mediaBox.appendChild(createEl('span', {
        className: 'aac-card__emoji',
        'aria-hidden': 'true',
        text: card.emoji || '💬'
      }));
    }

    const cardBtn = createEl('button', {
      type: 'button',
      className: `aac-card cat-${card.category}`
    }, [
      mediaBox,
      createEl('span', { className: 'aac-card__label', text: card.label })
    ]);

    if (card.isCustom) {
      cardBtn.appendChild(createEl('span', { className: 'aac-card__badge', text: t(activeLang, 'customBadge') }));
    }

    cardBtn.addEventListener('click', () => handleTapCard(card));
    wrap.appendChild(cardBtn);

    if (companionUnlocked && card.isCustom) {
      const delBtn = createEl('button', {
        type: 'button',
        className: 'aac-card-delete',
        'aria-label': t(activeLang, 'ariaDeleteCard').replace('{label}', card.label),
        text: '×'
      });
      delBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        openDeleteConfirm(card, delBtn);
      });
      wrap.appendChild(delBtn);
    }

    aacGridEl.appendChild(wrap);
  });
}

function resetAddForm() {
  photoSeq += 1;
  addCardForm.reset();
  pendingImageDataUrl = null;
  photoPreviewBox.hidden = true;
  photoPreviewImg.removeAttribute('src');
  formMessage.textContent = '';
  saveCardBtn.disabled = false;
}

function openAddModal() {
  hideToast();
  lastAddModalTrigger = document.activeElement;
  resetAddForm();
  addCardModal.hidden = false;
  cardLabelInput.focus();
}

function closeAddModal() {
  addCardModal.hidden = true;
  resetAddForm();
  if (lastAddModalTrigger && typeof lastAddModalTrigger.focus === 'function' && lastAddModalTrigger.isConnected) {
    lastAddModalTrigger.focus();
  }
  lastAddModalTrigger = null;
}

toggleManageCardsBtn.addEventListener('click', () => {
  const nextState = !companionUnlocked;
  setCompanionMode(nextState);
  showToast(t(activeLang, nextState ? 'manageCardsOpenToast' : 'manageCardsClosedToast'));
});

lockCompanionBtn.addEventListener('click', () => {
  setCompanionMode(false);
  showToast(t(activeLang, 'manageCardsClosedToast'));
});

mirrorToggleBtn.addEventListener('click', async () => {
  const res = await mirror.toggle();
  if (!res.ok) {
    stopHolisticTrackingUi();
    holisticFeedbackBoxEl.hidden = true;
    setMirrorUi(false);
    setStatus(res.message, 'warn');
    return;
  }
  setStatus('');
  setMirrorUi(res.active);
  if (res.active) {
    holisticFeedbackBoxEl.hidden = false;
    resetHolisticFeedback();
    showToast(t(activeLang, 'toastMirrorOn'));
  } else {
    stopHolisticTrackingUi();
    holisticFeedbackBoxEl.hidden = true;
  }
});

holisticTrackToggleBtn.addEventListener('click', async () => {
  if (!mirror.isActive()) {
    const camRes = await mirror.start();
    if (!camRes.ok) {
      setStatus(camRes.message, 'warn');
      showToast(camRes.message);
      return;
    }
    setStatus('');
    setMirrorUi(true);
  }

  if (holisticTracker.isRunning()) {
    stopHolisticTrackingUi();
    holisticFeedbackHintEl.textContent = t(activeLang, 'holisticPausedHint');
    return;
  }

  await holisticTracker.start();
});

closeMirrorBtn.addEventListener('click', () => {
  stopHolisticTrackingUi();
  holisticFeedbackBoxEl.hidden = true;
  mirror.stop();
  setMirrorUi(false);
});

suggestEmotionCardBtn.addEventListener('click', () => {
  if (currentSuggestedCard) {
    handleTapCard(currentSuggestedCard);
  }
});

registerCleanup((reason) => {
  stopHolisticTrackingUi();
  holisticFeedbackBoxEl.hidden = true;
  mirror.stop();
  setMirrorUi(false);
  if (reason === 'unload') {
    holisticTracker.destroy();
  }
});

openAddCardBtn.addEventListener('click', openAddModal);

exportBackupBtn?.addEventListener('click', async () => {
  try {
    const res = await downloadBackupFile({ includeSettings: true });
    showToast(t(activeLang, 'toastBackupExported').replace('{n}', String(res.cardCount)));
  } catch {
    showToast(t(activeLang, 'toastBackupError'));
  }
});

importBackupBtn?.addEventListener('click', () => {
  importBackupInput?.click();
});

importBackupInput?.addEventListener('change', async () => {
  const file = importBackupInput.files?.[0];
  importBackupInput.value = '';
  if (!file) {
    return;
  }
  try {
    const res = await importBackupFile(file, { restoreSettings: false });
    if (!res.ok) {
      showToast(t(activeLang, 'toastBackupError'));
      return;
    }
    customCards = res.cards || [];
    sentence = [];
    renderSentence();
    renderGrid();
    showToast(t(activeLang, 'toastBackupImported').replace('{n}', String(res.cardCount)));
  } catch {
    showToast(t(activeLang, 'toastBackupError'));
  }
});

closeAddCardModal.addEventListener('click', closeAddModal);
cancelAddCardBtn.addEventListener('click', closeAddModal);
addCardModal.addEventListener('click', (event) => {
  if (event.target === addCardModal) {
    closeAddModal();
  }
});

closeDeleteModal.addEventListener('click', closeDeleteConfirm);
cancelDeleteBtn.addEventListener('click', closeDeleteConfirm);
deleteConfirmModal.addEventListener('click', (event) => {
  if (event.target === deleteConfirmModal) {
    closeDeleteConfirm();
  }
});

confirmDeleteBtn.addEventListener('click', async () => {
  if (!pendingDeleteCard) {
    closeDeleteConfirm();
    return;
  }
  const target = pendingDeleteCard;
  try {
    await deleteCustomCard(target.id);
    customCards = customCards.filter((c) => c.id !== target.id);
    sentence = sentence.filter((c) => c.id !== target.id);
    renderSentence();
    renderGrid();
    showToast(t(activeLang, 'toastCardDeleted').replace('{label}', target.label));
  } catch {
    showToast(t(activeLang, 'toastCardDeleteError'));
  }
  closeDeleteConfirm();
});

cardPhotoInput.addEventListener('change', async () => {
  const seq = ++photoSeq;
  formMessage.textContent = '';
  const file = cardPhotoInput.files?.[0];
  if (!file) {
    pendingImageDataUrl = null;
    photoPreviewBox.hidden = true;
    return;
  }

  try {
    saveCardBtn.disabled = true;
    formMessage.textContent = t(activeLang, 'formCompressingPhoto');
    const dataUrl = await compressImageFile(file, 512, 0.82);
    if (seq !== photoSeq || addCardModal.hidden) {
      return;
    }
    pendingImageDataUrl = dataUrl;
    photoPreviewImg.src = dataUrl;
    photoPreviewBox.hidden = false;
    formMessage.textContent = t(activeLang, 'formPhotoReady');
  } catch (err) {
    if (seq !== photoSeq || addCardModal.hidden) {
      return;
    }
    pendingImageDataUrl = null;
    photoPreviewBox.hidden = true;
    cardPhotoInput.value = '';
    formMessage.textContent = (activeLang === 'vi' && err?.message) ? err.message : t(activeLang, 'formPhotoError');
  } finally {
    if (seq === photoSeq && !addCardModal.hidden) {
      saveCardBtn.disabled = false;
    }
  }
});

addCardForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const label = cardLabelInput.value.trim();
  if (!label) {
    formMessage.textContent = t(activeLang, 'formLabelRequired');
    cardLabelInput.focus();
    return;
  }

  const allowedCategories = ['cot-loi', 'nhu-cau', 'cam-xuc', 'suc-khoe', 'nguoi-than', 'noi-chon'];
  const category = allowedCategories.includes(cardCategoryInput.value) ? cardCategoryInput.value : 'nhu-cau';
  const emoji = cardEmojiInput.value.trim().slice(0, 6) || '⭐';

  const newCard = {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label: label.slice(0, 24),
    speakText: label.slice(0, 24).toLowerCase(),
    category,
    emoji,
    image: pendingImageDataUrl || null,
    audio: null,
    isCustom: true,
    createdAt: Date.now()
  };

  try {
    saveCardBtn.disabled = true;
    await addCustomCard(newCard);
    customCards.unshift(newCard);
    renderGrid();
    closeAddModal();
    showToast(t(activeLang, 'toastCardAdded').replace('{label}', newCard.label));
  } catch {
    formMessage.textContent = t(activeLang, 'formSaveError');
    saveCardBtn.disabled = false;
  }
});

speakSentenceBtn.addEventListener('click', async () => {
  if (sentence.length === 0) {
    return;
  }
  const snapshot = sentence.slice();
  await playSequence(snapshot, {
    rate: speechRate,
    lang: activeLangMeta.speechLang,
    onItemStart: (index) => {
      sentenceStripEl.querySelectorAll('.sentence-chip').forEach((chip, i) => {
        chip.classList.toggle('is-speaking', i === index);
      });
    },
    onFallback: (reason) => {
      if (reason === 'offline') {
        showToast(t(activeLang, 'toastVoiceFallbackOffline'));
      } else if (reason === 'ai_unavailable') {
        showToast(t(activeLang, 'toastVoiceFallbackAi'));
      }
    },
    onDone: () => {
      sentenceStripEl.querySelectorAll('.sentence-chip').forEach((chip) => {
        chip.classList.remove('is-speaking');
      });
    }
  });
});

undoCardBtn.addEventListener('click', () => {
  if (sentence.length > 0) {
    stopAllAudio();
    sentence.pop();
    renderSentence();
  }
});

clearSentenceBtn.addEventListener('click', () => {
  stopAllAudio();
  sentence = [];
  renderSentence();
});

document.addEventListener('keydown', (event) => {
  if (!addCardModal.hidden) {
    if (event.key === 'Escape') {
      closeAddModal();
    } else {
      trapModalFocus(addCardModal, event);
    }
  } else if (!deleteConfirmModal.hidden) {
    if (event.key === 'Escape') {
      closeDeleteConfirm();
    } else {
      trapModalFocus(deleteConfirmModal, event);
    }
  }
});

function applyAacLocale(baseCats, baseCards, baseMethodology, bundle) {
  const loc = bundle?.aac;
  if (!loc) {
    return { categories: baseCats, cards: baseCards, methodology: baseMethodology };
  }
  const mergedCats = baseCats.map((c) => ({
    ...c,
    title: loc.categories?.[c.id] || c.title
  }));
  const mergedCards = baseCards.map((card) => {
    const cLoc = loc.cards?.[card.id];
    return cLoc ? { ...card, ...cLoc } : card;
  });
  return {
    categories: mergedCats,
    cards: mergedCards,
    methodology: loc.methodology || baseMethodology
  };
}

async function init() {
  registerServiceWorker();

  try {
    const [data, bundle] = await Promise.all([
      fetchLocalJson('data/aac-cards.json'),
      loadLocalizedData(activeLang)
    ]);
    const localized = applyAacLocale(
      Array.isArray(data.categories) ? data.categories : [],
      Array.isArray(data.cards) ? data.cards : [],
      data.methodology,
      bundle
    );
    categories = localized.categories;
    defaultCards = localized.cards;
    renderScienceNote(scienceNoteContainerEl, localized.methodology, {
      tipsHeading: t(activeLang, 'scienceTipsHeading'),
      sourcesHeading: t(activeLang, 'scienceSourcesHeading')
    });
  } catch {
    showToast(t(activeLang, 'aacLoadError'));
  }

  try {
    customCards = await getAllCustomCards();
  } catch {
    customCards = [];
  }

  renderFilters();
  renderSentence();
  renderGrid();
}

init();
