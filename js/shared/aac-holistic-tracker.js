/**
 * VANHMICO - Nhận diện toàn diện 4-trong-1 cho Bảng giao tiếp AAC (aac-board.html)
 * Kết hợp MediaPipe FaceLandmarker (478 điểm toàn gương mặt + Face Blendshapes)
 * và MediaPipe HandLandmarker (21 điểm x tối đa 2 bàn tay) trên CÙNG một
 * FilesetResolver WASM, một vòng lặp requestAnimationFrame và một canvas lật ngang.
 *
 * Bảo mật & quyền riêng tư:
 * - Chạy 100% cục bộ trong trình duyệt, KHÔNG gửi ảnh/video lên mạng.
 * - Chỉ tải mô hình khi người dùng bấm "Nhận diện toàn diện".
 * - Gợi ý cảm xúc chỉ mang tính tham khảo nhẹ nhàng, phi lâm sàng; không bao giờ
 *   tự động chèn thẻ nếu người dùng không chủ động bấm chọn.
 */

import { registerCleanup } from './cleanup.js';
import {
  OUTER_LIPS,
  INNER_LIPS,
  KEY_LIP_POINTS,
  analyzeMouth,
  getBlendshapeScore,
  mapLandmarkToCoverCanvas
} from './mouth-tracker.js';
import { HAND_CONNECTIONS, analyzeSingleHand } from './hand-tracker.js';

const MP_VERSION = '0.10.21';
const MP_BUNDLE_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/vision_bundle.mjs`;
const MP_WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`;
const MP_FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const MP_HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

// Đường nối toàn bộ gương mặt chuẩn MediaPipe Face Mesh (478 điểm)
export const FACE_OVAL = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288,
  397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
  172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109
];
export const LEFT_EYE = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
export const RIGHT_EYE = [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398];
export const LEFT_EYEBROW = [70, 63, 105, 66, 107];
export const RIGHT_EYEBROW = [300, 293, 334, 296, 336];
export const NOSE_BRIDGE = [168, 6, 197, 195, 5, 4];
export const NOSE_WINGS = [98, 97, 2, 326, 327];

export const EMOTION_META = Object.freeze({
  happy: { key: 'happy', emoji: '😊', labelKey: 'emotionHappy', cardId: 'vui' },
  sad: { key: 'sad', emoji: '😢', labelKey: 'emotionSad', cardId: 'buon' },
  angry: { key: 'angry', emoji: '😠', labelKey: 'emotionAngry', cardId: 'gian' },
  worried: { key: 'worried', emoji: '😨', labelKey: 'emotionWorried', cardId: 'so' },
  tired: { key: 'tired', emoji: '😮‍💨', labelKey: 'emotionTired', cardId: 'met' },
  surprised: { key: 'surprised', emoji: '😲', labelKey: 'emotionSurprised', cardId: null },
  neutral: { key: 'neutral', emoji: '🙂', labelKey: 'emotionNeutral', cardId: null }
});

const EMOTION_KEYS = Object.keys(EMOTION_META);
const INFERENCE_INTERVAL_MS = 55; // ~18 FPS giúp mượt mà và mát máy trên điện thoại

function clamp01(value) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(1, value));
}

function avgScore(blendshapes, leftName, rightName) {
  return (getBlendshapeScore(blendshapes, leftName) + getBlendshapeScore(blendshapes, rightName)) / 2;
}

/**
 * Ước lượng gợi ý biểu cảm khuôn mặt từ Face Blendshapes (pure function, dễ unit-test).
 * Luôn trả về { key, emoji, labelKey, cardId, confidence (0..100), scores }.
 */
export function classifyEmotion(blendshapes = [], mouthInfo = null) {
  const safeShapes = Array.isArray(blendshapes) ? blendshapes : [];

  const smile = avgScore(safeShapes, 'mouthSmileLeft', 'mouthSmileRight');
  const cheekSquint = avgScore(safeShapes, 'cheekSquintLeft', 'cheekSquintRight');
  const frown = avgScore(safeShapes, 'mouthFrownLeft', 'mouthFrownRight');
  const browDown = avgScore(safeShapes, 'browDownLeft', 'browDownRight');
  const browInnerUp = getBlendshapeScore(safeShapes, 'browInnerUp');
  const browOuterUp = avgScore(safeShapes, 'browOuterUpLeft', 'browOuterUpRight');
  const eyeWide = avgScore(safeShapes, 'eyeWideLeft', 'eyeWideRight');
  const eyeBlink = avgScore(safeShapes, 'eyeBlinkLeft', 'eyeBlinkRight');
  const eyeSquint = avgScore(safeShapes, 'eyeSquintLeft', 'eyeSquintRight');
  const jawOpen = getBlendshapeScore(safeShapes, 'jawOpen');
  const noseSneer = avgScore(safeShapes, 'noseSneerLeft', 'noseSneerRight');
  const mouthPress = avgScore(safeShapes, 'mouthPressLeft', 'mouthPressRight');
  const mouthStretch = avgScore(safeShapes, 'mouthStretchLeft', 'mouthStretchRight');

  const rawScores = {
    happy: clamp01(smile * 0.8 + cheekSquint * 0.28 - frown * 0.35 - browDown * 0.15),
    sad: clamp01(frown * 0.68 + browInnerUp * 0.38 - smile * 0.42 - jawOpen * 0.18),
    surprised: clamp01(browOuterUp * 0.36 + browInnerUp * 0.24 + eyeWide * 0.42 + jawOpen * 0.38 - browDown * 0.35),
    angry: clamp01(browDown * 0.7 + noseSneer * 0.28 + mouthPress * 0.2 + frown * 0.18 - smile * 0.45 - jawOpen * 0.12),
    worried: clamp01(browInnerUp * 0.42 + eyeWide * 0.32 + mouthStretch * 0.36 + frown * 0.1 - smile * 0.4 - browDown * 0.2),
    tired: clamp01(eyeBlink * 0.62 + eyeSquint * 0.28 + (mouthInfo?.isWideOpen ? 0.16 : 0) - smile * 0.28 - eyeWide * 0.4),
    neutral: 0
  };

  let bestKey = 'neutral';
  let bestScore = 0;

  for (const key of ['happy', 'sad', 'surprised', 'angry', 'worried', 'tired']) {
    if (rawScores[key] > bestScore) {
      bestScore = rawScores[key];
      bestKey = key;
    }
  }

  // Giữ ngưỡng tối thiểu để không báo sai cảm xúc khi gương mặt đang thả lỏng
  if (bestScore < 0.28) {
    bestKey = 'neutral';
    rawScores.neutral = clamp01(0.75 - bestScore);
    bestScore = rawScores.neutral;
  } else {
    rawScores.neutral = clamp01(0.35 - bestScore * 0.5);
  }

  const meta = EMOTION_META[bestKey];
  return {
    key: meta.key,
    emoji: meta.emoji,
    labelKey: meta.labelKey,
    cardId: meta.cardId,
    confidence: Math.round(clamp01(bestScore) * 100),
    scores: rawScores
  };
}

/**
 * Bộ làm mượt biểu cảm theo cửa sổ trượt (giảm nhấp nháy do chớp mắt hoặc rung frame).
 */
export function createEmotionSmoother(windowSize = 6) {
  const maxFrames = Math.max(1, Math.round(windowSize));
  const history = [];
  let stableKey = 'neutral';

  function reset() {
    history.length = 0;
    stableKey = 'neutral';
  }

  function update(emotionResult) {
    if (!emotionResult || !emotionResult.scores) {
      return null;
    }
    history.push(emotionResult.scores);
    if (history.length > maxFrames) {
      history.shift();
    }

    const avg = {};
    for (const key of EMOTION_KEYS) {
      let sum = 0;
      for (const frame of history) {
        sum += clamp01(frame[key]);
      }
      avg[key] = sum / history.length;
    }

    let topKey = 'neutral';
    let topVal = -1;
    for (const key of ['happy', 'sad', 'surprised', 'angry', 'worried', 'tired']) {
      if (avg[key] > topVal) {
        topVal = avg[key];
        topKey = key;
      }
    }

    if (topVal < 0.26) {
      topKey = 'neutral';
      topVal = avg.neutral;
    }

    // Hysteresis nhẹ: giữ trạng thái cũ nếu ứng viên mới chưa vượt rõ >= 0.05
    const prevVal = avg[stableKey] ?? 0;
    if (topKey !== stableKey && topVal >= prevVal + 0.05) {
      stableKey = topKey;
    } else if (topKey === 'neutral' && (stableKey === 'neutral' || prevVal < 0.22)) {
      stableKey = 'neutral';
    }

    const meta = EMOTION_META[stableKey];
    const conf = Math.round(clamp01(avg[stableKey] || topVal) * 100);
    return {
      key: meta.key,
      emoji: meta.emoji,
      labelKey: meta.labelKey,
      cardId: meta.cardId,
      confidence: conf,
      scores: avg
    };
  }

  return { update, reset };
}

function drawPath(ctx, pts, indices, { strokeStyle, lineWidth = 2, fillStyle = null, closed = false } = {}) {
  if (!indices.length) {
    return;
  }
  const first = pts[indices[0]];
  if (!first) {
    return;
  }
  ctx.beginPath();
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < indices.length; i += 1) {
    const p = pts[indices[i]];
    if (p) {
      ctx.lineTo(p.x, p.y);
    }
  }
  if (closed) {
    ctx.closePath();
  }
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = strokeStyle;
  ctx.stroke();
}

export function createAacHolisticController({ videoEl, canvasEl, onFrameResult, onStatusChange }) {
  let faceLandmarker = null;
  let handLandmarker = null;
  let rafId = null;
  let running = false;
  let loadingPromise = null;
  let startGeneration = 0;
  let lastVideoTime = -1;
  let lastInferMs = 0;
  let wristHistory = [];
  let unregisterCleanup = null;
  const emotionSmoother = createEmotionSmoother(6);

  function emitStatus(state, messageKey = '') {
    if (typeof onStatusChange === 'function') {
      onStatusChange({ state, messageKey });
    }
  }

  function clearCanvas() {
    if (!canvasEl) {
      return;
    }
    const ctx = canvasEl.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
    }
  }

  function drawOverlay(faceLandmarks, handsLandmarks) {
    if (!canvasEl || !videoEl) {
      return;
    }
    const rect = canvasEl.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(width * dpr);
    const targetH = Math.round(height * dpr);

    if (canvasEl.width !== targetW || canvasEl.height !== targetH) {
      canvasEl.width = targetW;
      canvasEl.height = targetH;
    }

    const ctx = canvasEl.getContext('2d');
    if (!ctx) {
      return;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const vw = videoEl.videoWidth || width;
    const vh = videoEl.videoHeight || height;

    // 1. Vẽ toàn bộ gương mặt (viền mặt, lông mày, mắt, mũi, môi ngoài/trong)
    if (Array.isArray(faceLandmarks) && faceLandmarks.length >= 455) {
      const fPts = faceLandmarks.map((lm) => mapLandmarkToCoverCanvas(lm, vw, vh, width, height));

      drawPath(ctx, fPts, FACE_OVAL, {
        strokeStyle: 'rgba(116, 94, 165, 0.72)',
        lineWidth: 2,
        closed: true
      });
      drawPath(ctx, fPts, LEFT_EYEBROW, { strokeStyle: 'rgba(91, 69, 138, 0.85)', lineWidth: 2.2 });
      drawPath(ctx, fPts, RIGHT_EYEBROW, { strokeStyle: 'rgba(91, 69, 138, 0.85)', lineWidth: 2.2 });
      drawPath(ctx, fPts, LEFT_EYE, {
        strokeStyle: 'rgba(52, 118, 168, 0.88)',
        lineWidth: 1.8,
        fillStyle: 'rgba(94, 158, 209, 0.12)',
        closed: true
      });
      drawPath(ctx, fPts, RIGHT_EYE, {
        strokeStyle: 'rgba(52, 118, 168, 0.88)',
        lineWidth: 1.8,
        fillStyle: 'rgba(94, 158, 209, 0.12)',
        closed: true
      });
      drawPath(ctx, fPts, NOSE_BRIDGE, { strokeStyle: 'rgba(116, 94, 165, 0.5)', lineWidth: 1.5 });
      drawPath(ctx, fPts, NOSE_WINGS, { strokeStyle: 'rgba(116, 94, 165, 0.55)', lineWidth: 1.5 });

      drawPath(ctx, fPts, OUTER_LIPS, {
        strokeStyle: 'rgba(20, 77, 120, 0.92)',
        lineWidth: 2.6,
        fillStyle: 'rgba(94, 158, 209, 0.16)',
        closed: true
      });
      drawPath(ctx, fPts, INNER_LIPS, {
        strokeStyle: 'rgba(223, 143, 72, 0.95)',
        lineWidth: 2,
        fillStyle: 'rgba(255, 242, 227, 0.18)',
        closed: true
      });

      for (const idx of KEY_LIP_POINTS) {
        const p = fPts[idx];
        if (!p) continue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = '#fff2e3';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#144d78';
        ctx.stroke();
      }
    }

    // 2. Vẽ khung xương tối đa 2 bàn tay
    if (Array.isArray(handsLandmarks) && handsLandmarks.length > 0) {
      for (const landmarks of handsLandmarks) {
        const pts = landmarks.map((lm) => mapLandmarkToCoverCanvas(lm, vw, vh, width, height));
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(20, 85, 59, 0.88)';
        for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
          const a = pts[startIdx];
          const b = pts[endIdx];
          if (!a || !b) continue;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        for (let i = 0; i < pts.length; i += 1) {
          const p = pts[i];
          if (!p) continue;
          const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
          ctx.beginPath();
          ctx.arc(p.x, p.y, isTip ? 5.8 : 3.6, 0, Math.PI * 2);
          ctx.fillStyle = isTip ? '#ffcf6e' : '#e6f6ee';
          ctx.fill();
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = '#14553b';
          ctx.stroke();
        }
      }
    }
  }

  function detectWaving(analyzedHands, nowMs) {
    if (!analyzedHands.length) {
      wristHistory = [];
      return false;
    }
    wristHistory.push({ x: analyzedHands[0].wristX, t: nowMs });
    wristHistory = wristHistory.filter((item) => nowMs - item.t <= 900);
    if (wristHistory.length < 5) {
      return false;
    }
    let minX = Infinity;
    let maxX = -Infinity;
    for (const item of wristHistory) {
      if (item.x < minX) minX = item.x;
      if (item.x > maxX) maxX = item.x;
    }
    return maxX - minX > 0.085;
  }

  function ensureModelsLoaded() {
    if (faceLandmarker || handLandmarker) {
      return Promise.resolve({
        ok: true,
        hasFace: Boolean(faceLandmarker),
        hasHand: Boolean(handLandmarker)
      });
    }
    if (loadingPromise) {
      return loadingPromise;
    }

    emitStatus('loading', 'holisticLoading');

    loadingPromise = (async () => {
      try {
        const visionModule = await import(MP_BUNDLE_URL);
        const { FilesetResolver, FaceLandmarker, HandLandmarker } = visionModule;
        const vision = await FilesetResolver.forVisionTasks(MP_WASM_URL);

        const loadFace = async () => {
          const create = (delegate) =>
            FaceLandmarker.createFromOptions(vision, {
              baseOptions: { modelAssetPath: MP_FACE_MODEL_URL, delegate },
              outputFaceBlendshapes: true,
              runningMode: 'VIDEO',
              numFaces: 1,
              minFaceDetectionConfidence: 0.55,
              minFacePresenceConfidence: 0.55,
              minTrackingConfidence: 0.5
            });
          try {
            return await create('GPU');
          } catch {
            return await create('CPU');
          }
        };

        const loadHand = async () => {
          const create = (delegate) =>
            HandLandmarker.createFromOptions(vision, {
              baseOptions: { modelAssetPath: MP_HAND_MODEL_URL, delegate },
              runningMode: 'VIDEO',
              numHands: 2,
              minHandDetectionConfidence: 0.55,
              minHandPresenceConfidence: 0.55,
              minTrackingConfidence: 0.5
            });
          try {
            return await create('GPU');
          } catch {
            return await create('CPU');
          }
        };

        const [faceSettled, handSettled] = await Promise.allSettled([loadFace(), loadHand()]);
        if (faceSettled.status === 'fulfilled') {
          faceLandmarker = faceSettled.value;
        }
        if (handSettled.status === 'fulfilled') {
          handLandmarker = handSettled.value;
        }

        if (!faceLandmarker && !handLandmarker) {
          return { ok: false, reason: 'load-failed' };
        }
        return {
          ok: true,
          hasFace: Boolean(faceLandmarker),
          hasHand: Boolean(handLandmarker)
        };
      } catch {
        return { ok: false, reason: 'load-failed' };
      } finally {
        loadingPromise = null;
      }
    })();

    return loadingPromise;
  }

  function loop(nowMs) {
    if (!running) {
      return;
    }

    const canInfer =
      videoEl &&
      videoEl.readyState >= 2 &&
      videoEl.currentTime !== lastVideoTime &&
      nowMs - lastInferMs >= INFERENCE_INTERVAL_MS;

    if (canInfer) {
      lastVideoTime = videoEl.currentTime;
      lastInferMs = nowMs;

      let faceLandmarks = null;
      let mouthInfo = null;
      let emotion = null;
      let handsLandmarks = [];
      let analyzedHands = [];

      if (faceLandmarker) {
        try {
          const faceResult = faceLandmarker.detectForVideo(videoEl, nowMs);
          const candidate = faceResult?.faceLandmarks?.[0] || null;
          const blendshapes = faceResult?.faceBlendshapes?.[0]?.categories || [];
          if (candidate) {
            const parsedMouth = analyzeMouth(candidate, blendshapes);
            if (parsedMouth) {
              faceLandmarks = candidate;
              mouthInfo = parsedMouth;
              emotion = emotionSmoother.update(classifyEmotion(blendshapes, parsedMouth));
            }
          }
          if (!faceLandmarks) {
            emotionSmoother.reset();
          }
        } catch {
          // Bỏ qua frame lỗi lẻ tẻ để giữ camera mượt mà
        }
      }

      if (handLandmarker) {
        try {
          const handResult = handLandmarker.detectForVideo(videoEl, nowMs);
          handsLandmarks = handResult?.landmarks || [];
          analyzedHands = handsLandmarks.map((lm) => analyzeSingleHand(lm)).filter(Boolean);
        } catch {
          // Bỏ qua frame lỗi lẻ tẻ
        }
      }

      const isWaving = detectWaving(analyzedHands, nowMs);
      drawOverlay(faceLandmarks, handsLandmarks);

      if (typeof onFrameResult === 'function') {
        onFrameResult({
          faceDetected: Boolean(faceLandmarks),
          mouthInfo,
          emotion,
          handCount: analyzedHands.length,
          analyzedHands,
          isWaving
        });
      }
    }

    rafId = window.requestAnimationFrame(loop);
  }

  async function start() {
    if (running) {
      return { ok: true, alreadyRunning: true };
    }
    if (!videoEl || !canvasEl) {
      return { ok: false, reason: 'no-elements' };
    }

    const gen = ++startGeneration;
    const loaded = await ensureModelsLoaded();
    if (gen !== startGeneration) {
      return { ok: false, reason: 'cancelled' };
    }
    if (!loaded.ok) {
      emitStatus('error', 'holisticLoadError');
      return loaded;
    }

    running = true;
    lastVideoTime = -1;
    lastInferMs = 0;
    wristHistory = [];
    emotionSmoother.reset();

    if (loaded.hasFace && loaded.hasHand) {
      emitStatus('running', 'holisticRunning');
    } else if (loaded.hasFace) {
      emitStatus('running', 'holisticPartialFace');
    } else {
      emitStatus('running', 'holisticPartialHand');
    }

    if (!unregisterCleanup) {
      unregisterCleanup = registerCleanup((reason) => {
        if (reason === 'unload') {
          destroy();
        } else {
          stop();
        }
      });
    }

    rafId = window.requestAnimationFrame(loop);
    return { ok: true, hasFace: loaded.hasFace, hasHand: loaded.hasHand };
  }

  function stop() {
    startGeneration += 1;
    running = false;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    wristHistory = [];
    emotionSmoother.reset();
    clearCanvas();
    if (typeof onFrameResult === 'function') {
      onFrameResult({
        faceDetected: false,
        mouthInfo: null,
        emotion: null,
        handCount: 0,
        analyzedHands: [],
        isWaving: false,
        stopped: true
      });
    }
  }

  function isRunning() {
    return running;
  }

  function destroy() {
    stop();
    if (faceLandmarker) {
      try {
        faceLandmarker.close();
      } catch {
        // Bỏ qua
      }
      faceLandmarker = null;
    }
    if (handLandmarker) {
      try {
        handLandmarker.close();
      } catch {
        // Bỏ qua
      }
      handLandmarker = null;
    }
    if (unregisterCleanup) {
      unregisterCleanup();
      unregisterCleanup = null;
    }
  }

  return {
    start,
    stop,
    destroy,
    isRunning
  };
}
