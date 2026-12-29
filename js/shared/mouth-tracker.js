/**
 * VANHMICO - Nhận diện & theo dõi khẩu hình miệng thời gian thực
 * Sử dụng MediaPipe FaceLandmarker (@mediapipe/tasks-vision) chạy trực tiếp
 * trên trình duyệt (WebAssembly/GPU). Không gửi khung hình camera đi đâu.
 *
 * Dùng cho trang Luyện phát âm (pronunciation.html):
 * - Vẽ đường viền môi ngoài & môi trong chồng khít lên video gương soi.
 * - Tính toán độ mở dọc (MAR), độ rộng ngang chuẩn hóa theo khuôn mặt (MWR)
 *   và tận dụng Face Blendshapes (jawOpen, mouthPucker, mouthSmile) nếu có.
 * - Đối chiếu nhẹ nhàng với mouthShape mục tiêu của bài đang tập (VI / EN / JA).
 */

import { registerCleanup } from './cleanup.js';

const MP_VERSION = '0.10.21';
const MP_BUNDLE_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/vision_bundle.mjs`;
const MP_WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`;
const MP_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

// Thứ tự các điểm môi ngoài & môi trong theo MediaPipe Face Mesh (478 landmarks)
export const OUTER_LIPS = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];
export const INNER_LIPS = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95];

export const KEY_LIP_POINTS = [61, 291, 13, 14, 0, 17];

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function isFinitePoint(pt) {
  return Boolean(pt && Number.isFinite(pt.x) && Number.isFinite(pt.y));
}

export function getBlendshapeScore(blendshapes, name) {
  if (!Array.isArray(blendshapes)) {
    return 0;
  }
  const found = blendshapes.find((item) => item?.categoryName === name);
  if (!found || typeof found.score !== 'number' || !Number.isFinite(found.score)) {
    return 0;
  }
  return Math.max(0, Math.min(1, found.score));
}

/**
 * Phân tích hình học khẩu hình miệng từ 478 điểm khuôn mặt MediaPipe
 * (và Face Blendshapes tùy chọn).
 */
export function analyzeMouth(landmarks, blendshapes = []) {
  if (!Array.isArray(landmarks) || landmarks.length < 455) {
    return null;
  }

  const leftCorner = landmarks[61];
  const rightCorner = landmarks[291];
  const innerTop = landmarks[13];
  const innerBottom = landmarks[14];
  const outerTop = landmarks[0];
  const outerBottom = landmarks[17];
  const cheekLeft = landmarks[234];
  const cheekRight = landmarks[454];

  if (
    !isFinitePoint(leftCorner) ||
    !isFinitePoint(rightCorner) ||
    !isFinitePoint(innerTop) ||
    !isFinitePoint(innerBottom) ||
    !isFinitePoint(outerTop) ||
    !isFinitePoint(outerBottom) ||
    !isFinitePoint(cheekLeft) ||
    !isFinitePoint(cheekRight)
  ) {
    return null;
  }

  const rawFaceWidth = dist(cheekLeft, cheekRight);
  const rawMouthWidth = dist(leftCorner, rightCorner);
  if (!Number.isFinite(rawFaceWidth) || !Number.isFinite(rawMouthWidth) || rawFaceWidth < 0.01 || rawMouthWidth < 0.005) {
    return null;
  }

  const faceWidth = rawFaceWidth;
  const mouthWidth = rawMouthWidth;
  const innerOpen = dist(innerTop, innerBottom);
  const outerOpen = dist(outerTop, outerBottom);

  // MAR: độ mở dọc so với độ rộng miệng; MWR: độ rộng miệng so với khuôn mặt
  const mar = innerOpen / mouthWidth;
  const lipOpenHeight = innerOpen / faceWidth;
  const mwr = mouthWidth / faceWidth;

  const jawOpen = getBlendshapeScore(blendshapes, 'jawOpen');
  const puckerScore = getBlendshapeScore(blendshapes, 'mouthPucker');
  const funnelScore = getBlendshapeScore(blendshapes, 'mouthFunnel');
  const smileAvg =
    (getBlendshapeScore(blendshapes, 'mouthSmileLeft') +
      getBlendshapeScore(blendshapes, 'mouthSmileRight')) / 2;

  const isClosed = lipOpenHeight < 0.025 && jawOpen < 0.12;
  const isWideOpen = mar >= 0.42 || lipOpenHeight >= 0.14 || jawOpen >= 0.45;
  const openLevel = isClosed ? 'closed' : (isWideOpen ? 'open' : 'slightly');

  const isPuckered = puckerScore >= 0.35 || mwr < 0.31;
  const isRounded = funnelScore >= 0.25 || (mwr >= 0.28 && mwr < 0.37 && outerOpen / faceWidth > 0.12);
  const isSmiling = smileAvg >= 0.28 || mwr >= 0.42;

  let shapeState = 'neutral';
  if (isPuckered) {
    shapeState = 'pucker';
  } else if (isSmiling) {
    shapeState = 'smile';
  } else if (isRounded) {
    shapeState = 'round';
  } else if (mwr >= 0.39) {
    shapeState = 'wide';
  }

  return {
    mar,
    mwr,
    lipOpenHeight,
    openLevel,
    shapeState,
    isClosed,
    isWideOpen,
    isPuckered,
    isRounded,
    isSmiling,
    jawOpen,
    puckerScore,
    funnelScore,
    smileAvg
  };
}

const MOUTH_HINTS = {
  vi: {
    noFace: 'Đưa khuôn mặt vào trước camera ở nơi đủ sáng nhé.',
    openPerfect: 'Tuyệt vời! Bạn đang mở miệng rất rõ ràng!',
    openClose: 'Rất gần rồi! Thử mở hàm rộng thêm một chút nhé.',
    openTry: 'Mở miệng rộng và thả lỏng hàm xuống nhẹ nhàng.',
    roundWidePerfect: 'Rất đẹp! Môi tròn rộng hình chữ O rất chuẩn!',
    roundWideClose: 'Tốt lắm! Tròn môi thêm một chút nữa nhé.',
    roundWideTry: 'Mở miệng và tròn môi thành hình chữ O to.',
    roundPerfect: 'Chuẩn lắm! Môi tròn đều rất dễ nhìn!',
    roundClose: 'Gần đúng rồi! Thu tròn hai khóe miệng nhẹ vào nhé.',
    roundTry: 'Hơi tròn hai môi lại và đưa nhẹ về phía trước.',
    puckerPerfect: 'Tuyệt vời! Bạn chu môi rất rõ ràng!',
    puckerClose: 'Rất tốt! Chu môi nhỏ gọn thêm một chút nhé.',
    puckerTry: 'Chu môi nhỏ ra phía trước như đang thổi nhẹ.',
    smilePerfect: 'Rất đẹp! Khóe miệng kéo rộng rõ nét!',
    smileClose: 'Gần chuẩn rồi! Kéo nhẹ khóe miệng sang hai bên thêm nhé.',
    smileTry: 'Kéo nhẹ hai khóe miệng sang bên như đang mỉm cười.',
    widePerfect: 'Rất rõ ràng! Khẩu hình mở rộng vừa phải rất chuẩn!',
    wideClose: 'Tốt lắm! Hé mở hai hàm răng thêm nhẹ nhé.',
    wideTry: 'Hé mở miệng và kéo nhẹ khóe miệng sang hai bên.',
    closedPerfect: 'Đúng rồi! Hai môi đang khép nhẹ nhàng rất chuẩn!',
    closedTry: 'Khép nhẹ hai môi chạm vào nhau rồi bật mở theo âm nhé.',
    neutralPerfect: 'Rất tự nhiên! Môi và hàm đang thả lỏng vừa phải.',
    neutralTry: 'Thả lỏng môi và hàm, mở miệng nhẹ nhàng vừa phải.'
  },
  en: {
    noFace: 'Center your face in front of the camera in good lighting.',
    openPerfect: 'Awesome! Your mouth is nice and wide open!',
    openClose: 'Almost there! Try opening your jaw a little wider.',
    openTry: 'Open your mouth wide and relax your jaw gently.',
    roundWidePerfect: 'Great! A very clear, wide rounded O shape!',
    roundWideClose: 'Nice! Round your lips just a bit more.',
    roundWideTry: 'Open and round your lips into a big O shape.',
    roundPerfect: 'Lovely! Your rounded lip shape is super clear!',
    roundClose: 'Close! Gently tuck the corners of your mouth inward.',
    roundTry: 'Round both lips gently forward.',
    puckerPerfect: 'Great job! Very clear lip pucker!',
    puckerClose: 'Nice try! Make the lip circle slightly smaller.',
    puckerTry: 'Pucker your lips forward softly as if blowing a bubble.',
    smilePerfect: 'Wonderful! Wide smile shape is very clear!',
    smileClose: 'Almost there! Pull the corners slightly wider.',
    smileTry: 'Pull the corners of your mouth back into a soft smile.',
    widePerfect: 'Very clear! Nice relaxed wide mouth opening.',
    wideClose: 'Good! Part your teeth slightly more.',
    wideTry: 'Part your teeth slightly and widen your lips gently.',
    closedPerfect: 'Spot on! Both lips are gently closed together!',
    closedTry: 'Lightly close both lips together before voicing the sound.',
    neutralPerfect: 'Natural and relaxed! Great neutral mouth position.',
    neutralTry: 'Relax your lips and jaw with a gentle small opening.'
  },
  ja: {
    noFace: 'あかるいばしょで かおをカメラのまえにむけてください。',
    openPerfect: 'とてもじょうず！くちがおおきくひらいています！',
    openClose: 'おしい！あごをもうすこしだけ ひらいてみましょう。',
    openTry: 'くちをおおきくひらき、あごのちからをぬきましょう。',
    roundWidePerfect: 'ばっちり！おおきなまるいかたちです！',
    roundWideClose: 'いいね！もうすこしくちびるをまるくしてみましょう。',
    roundWideTry: '「お」のように おおきくまるくひらいてみましょう。',
    roundPerfect: 'とてもきれい！まるいくちびるがはっきりみえます！',
    roundClose: 'おしい！くちのはしを すこしうちがわへよせてみましょう。',
    roundTry: 'くちびるをまるくして すこしまえへだしてみましょう。',
    puckerPerfect: 'すごい！くちびるをしっかりすぼめられています！',
    puckerClose: 'じょうず！もうすこしちいさくすぼめてみましょう。',
    puckerTry: 'いきをふくように くちびるをちいさくまえへだします。',
    smilePerfect: 'すてき！えがおのかたちがとてもはっきり！',
    smileClose: 'おしい！くちのはしを もうすこしよこへひいてみましょう。',
    smileTry: 'ほほえむように くちのはしをよこへひきます。',
    widePerfect: 'とてもわかりやすい！ほどよくよこにひらいています。',
    wideClose: 'いいね！はをすこしだけ あけてみましょう。',
    wideTry: 'はをかるくあけて くちのはしをよこにひきます。',
    closedPerfect: 'ぴったり！くちびるがやさしくとじています！',
    closedTry: 'うえとしたのくちびるを かるくあわせてみましょう。',
    neutralPerfect: 'しぜんでいいかたち！リラックスできています。',
    neutralTry: 'くちびるとあごのちからをぬいて かるくひらきます。'
  }
};

/**
 * Đánh giá nhẹ nhàng mức độ khớp khẩu hình của người tập với bài phát âm.
 * Trả về { score (0..100), matched, hint }.
 */
export function evaluateMouthShape(targetShape, mouthInfo, lang = 'vi') {
  const h = MOUTH_HINTS[lang] || MOUTH_HINTS.vi;
  if (!mouthInfo) {
    return { score: 0, matched: false, hint: h.noFace };
  }

  switch (targetShape) {
    case 'open':
      if (mouthInfo.isWideOpen && !mouthInfo.isPuckered) {
        return { score: 100, matched: true, hint: h.openPerfect };
      }
      if (mouthInfo.openLevel === 'slightly' && !mouthInfo.isPuckered) {
        return { score: 65, matched: false, hint: h.openClose };
      }
      return { score: 30, matched: false, hint: h.openTry };

    case 'round-wide':
      if ((mouthInfo.isRounded || mouthInfo.funnelScore >= 0.2) && !mouthInfo.isClosed && !mouthInfo.isSmiling) {
        return { score: 98, matched: true, hint: h.roundWidePerfect };
      }
      if (mouthInfo.openLevel !== 'closed' && !mouthInfo.isSmiling) {
        return { score: 62, matched: false, hint: h.roundWideClose };
      }
      return { score: 30, matched: false, hint: h.roundWideTry };

    case 'round':
      if (mouthInfo.isRounded || (mouthInfo.isPuckered && mouthInfo.openLevel !== 'closed')) {
        return { score: 96, matched: true, hint: h.roundPerfect };
      }
      if (!mouthInfo.isSmiling && mouthInfo.mwr < 0.4) {
        return { score: 65, matched: false, hint: h.roundClose };
      }
      return { score: 32, matched: false, hint: h.roundTry };

    case 'pucker':
      if (mouthInfo.isPuckered) {
        return { score: 100, matched: true, hint: h.puckerPerfect };
      }
      if (mouthInfo.isRounded || mouthInfo.mwr < 0.36) {
        return { score: 68, matched: false, hint: h.puckerClose };
      }
      return { score: 30, matched: false, hint: h.puckerTry };

    case 'smile':
      if (mouthInfo.isSmiling && !mouthInfo.isWideOpen) {
        return { score: 100, matched: true, hint: h.smilePerfect };
      }
      if (mouthInfo.mwr >= 0.38 || mouthInfo.smileAvg >= 0.16) {
        return { score: 68, matched: false, hint: h.smileClose };
      }
      return { score: 32, matched: false, hint: h.smileTry };

    case 'wide':
      if ((mouthInfo.mwr >= 0.38 || mouthInfo.isSmiling) && !mouthInfo.isClosed) {
        return { score: 95, matched: true, hint: h.widePerfect };
      }
      if (!mouthInfo.isClosed && !mouthInfo.isPuckered) {
        return { score: 64, matched: false, hint: h.wideClose };
      }
      return { score: 35, matched: false, hint: h.wideTry };

    case 'closed-lip':
      if (mouthInfo.isClosed) {
        return { score: 100, matched: true, hint: h.closedPerfect };
      }
      return { score: 38, matched: false, hint: h.closedTry };

    case 'neutral':
    default:
      if (mouthInfo.openLevel === 'slightly' && !mouthInfo.isPuckered && !mouthInfo.isWideOpen) {
        return { score: 92, matched: true, hint: h.neutralPerfect };
      }
      return { score: 52, matched: false, hint: h.neutralTry };
  }
}

/**
 * Chuyển tọa độ chuẩn hóa [0..1] của video sang tọa độ canvas hiển thị
 * khớp chính xác với CSS `object-fit: cover`.
 */
export function mapLandmarkToCoverCanvas(lm, videoW, videoH, canvasW, canvasH) {
  const videoAspect = videoW / videoH;
  const canvasAspect = canvasW / canvasH;

  let drawW = canvasW;
  let drawH = canvasH;
  let offsetX = 0;
  let offsetY = 0;

  if (videoAspect > canvasAspect) {
    drawH = canvasH;
    drawW = canvasH * videoAspect;
    offsetX = (canvasW - drawW) / 2;
  } else {
    drawW = canvasW;
    drawH = canvasW / videoAspect;
    offsetY = (canvasH - drawH) / 2;
  }

  return {
    x: lm.x * drawW + offsetX,
    y: lm.y * drawH + offsetY
  };
}

function drawClosedContour(ctx, pts, indices, strokeStyle, lineWidth, fillStyle = null) {
  if (!indices.length) return;
  ctx.beginPath();
  const first = pts[indices[0]];
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < indices.length; i += 1) {
    const p = pts[indices[i]];
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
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

export function createMouthTrackerController({ videoEl, canvasEl, onFrameResult, onStatusChange }) {
  let faceLandmarker = null;
  let rafId = null;
  let running = false;
  let loadingPromise = null;
  let startGeneration = 0;
  let lastVideoTime = -1;
  let unregisterCleanup = null;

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

  function drawLipsOverlay(landmarks) {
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
    const pts = landmarks.map((lm) => mapLandmarkToCoverCanvas(lm, vw, vh, width, height));

    // Vẽ viền môi ngoài dịu mắt (xanh dương đậm) và môi trong (cam đào nhẹ)
    drawClosedContour(ctx, pts, OUTER_LIPS, 'rgba(20, 77, 120, 0.92)', 3, 'rgba(94, 158, 209, 0.16)');
    drawClosedContour(ctx, pts, INNER_LIPS, 'rgba(223, 143, 72, 0.95)', 2.4, 'rgba(255, 242, 227, 0.18)');

    // Chấm rõ các mốc chính của khóe & tâm môi
    for (const idx of KEY_LIP_POINTS) {
      const p = pts[idx];
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = '#fff2e3';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#144d78';
      ctx.stroke();
    }
  }

  function ensureModelLoaded() {
    if (faceLandmarker) {
      return Promise.resolve({ ok: true });
    }
    if (loadingPromise) {
      return loadingPromise;
    }

    emitStatus('loading', 'mouthLoading');

    loadingPromise = (async () => {
      try {
        const visionModule = await import(MP_BUNDLE_URL);
        const { FilesetResolver, FaceLandmarker } = visionModule;
        const vision = await FilesetResolver.forVisionTasks(MP_WASM_URL);

        const createWithDelegate = async (delegate) =>
          FaceLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: MP_MODEL_URL,
              delegate
            },
            outputFaceBlendshapes: true,
            runningMode: 'VIDEO',
            numFaces: 1,
            minFaceDetectionConfidence: 0.55,
            minFacePresenceConfidence: 0.55,
            minTrackingConfidence: 0.5
          });

        try {
          faceLandmarker = await createWithDelegate('GPU');
        } catch {
          faceLandmarker = await createWithDelegate('CPU');
        }

        return { ok: true };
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

    if (faceLandmarker && videoEl && videoEl.readyState >= 2 && videoEl.currentTime !== lastVideoTime) {
      lastVideoTime = videoEl.currentTime;
      try {
        const result = faceLandmarker.detectForVideo(videoEl, nowMs);
        const landmarks = result?.faceLandmarks?.[0] || null;
        const blendshapes = result?.faceBlendshapes?.[0]?.categories || [];

        if (landmarks) {
          const mouthInfo = analyzeMouth(landmarks, blendshapes);
          if (mouthInfo) {
            drawLipsOverlay(landmarks);
            if (typeof onFrameResult === 'function') {
              onFrameResult({ faceDetected: true, mouthInfo });
            }
          } else {
            clearCanvas();
            if (typeof onFrameResult === 'function') {
              onFrameResult({ faceDetected: false, mouthInfo: null });
            }
          }
        } else {
          clearCanvas();
          if (typeof onFrameResult === 'function') {
            onFrameResult({ faceDetected: false, mouthInfo: null });
          }
        }
      } catch {
        // Bỏ qua frame lỗi lẻ tẻ để giữ luồng camera mượt mà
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
    const loaded = await ensureModelLoaded();
    // Chống race condition nếu người dùng đã bấm Tắt gương khi model đang tải
    if (gen !== startGeneration) {
      return { ok: false, reason: 'cancelled' };
    }
    if (!loaded.ok) {
      emitStatus('error', 'mouthLoadError');
      return loaded;
    }

    running = true;
    lastVideoTime = -1;
    emitStatus('running', 'mouthRunning');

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
    return { ok: true };
  }

  function stop() {
    startGeneration += 1;
    running = false;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    clearCanvas();
    if (typeof onFrameResult === 'function') {
      onFrameResult({ faceDetected: false, mouthInfo: null, stopped: true });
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
