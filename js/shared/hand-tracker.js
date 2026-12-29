/**
 * VANHMICO - Nhận diện & theo dõi khung xương bàn tay thời gian thực
 * Sử dụng MediaPipe HandLandmarker (@mediapipe/tasks-vision) chạy trực tiếp
 * trên trình duyệt (WebAssembly/GPU). Không gửi khung hình camera đi đâu.
 *
 * Lưu ý thiết kế:
 * - Tự động tải thư viện và mô hình chỉ khi người dùng bật "Nhận diện tay".
 * - Khi offline hoặc không tải được mô hình, báo nhẹ nhàng để người dùng vẫn
 *   sử dụng Gương soi bình thường mà không gặp lỗi trang.
 */

import { registerCleanup } from './cleanup.js';

const MP_VERSION = '0.10.21';
const MP_BUNDLE_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/vision_bundle.mjs`;
const MP_WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`;
const MP_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

// 21 điểm khớp bàn tay MediaPipe nối thành bộ khung xương trực quan
export const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Ngón cái
  [0, 5], [5, 6], [6, 7], [7, 8],       // Ngón trỏ
  [5, 9], [9, 10], [10, 11], [11, 12],  // Ngón giữa
  [9, 13], [13, 14], [14, 15], [15, 16],// Ngón áp út
  [13, 17], [17, 18], [18, 19], [19, 20],// Ngón út
  [0, 17]                               // Lòng bàn tay
];

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function isFinitePoint(pt) {
  return Boolean(pt && Number.isFinite(pt.x) && Number.isFinite(pt.y));
}

/**
 * Phân tích trạng thái 5 ngón tay từ 21 điểm khớp MediaPipe.
 */
export function analyzeSingleHand(landmarks) {
  if (!Array.isArray(landmarks) || landmarks.length < 21) {
    return null;
  }
  const requiredIndices = [0, 2, 3, 4, 6, 8, 9, 10, 12, 14, 16, 17, 18, 20];
  for (const idx of requiredIndices) {
    if (!isFinitePoint(landmarks[idx])) {
      return null;
    }
  }

  const wrist = landmarks[0];
  const rawPalmSize = dist(wrist, landmarks[9]);
  if (!Number.isFinite(rawPalmSize) || rawPalmSize < 0.005) {
    return null;
  }
  const palmSize = rawPalmSize;

  // Ngón cái: so khoảng cách đầu ngón (4) tới gốc út (17) so với khớp giữa (3) tới gốc út (17)
  const thumbExtended = dist(landmarks[4], landmarks[17]) > dist(landmarks[3], landmarks[17]) * 1.12;
  const thumbUp = thumbExtended && landmarks[4].y < landmarks[2].y - palmSize * 0.15;

  // 4 ngón dài: đầu ngón xa cổ tay hơn khớp PIP rõ rệt
  const isExtended = (tipIdx, pipIdx) => dist(wrist, landmarks[tipIdx]) > dist(wrist, landmarks[pipIdx]) * 1.1;

  const indexExtended = isExtended(8, 6);
  const middleExtended = isExtended(12, 10);
  const ringExtended = isExtended(16, 14);
  const pinkyExtended = isExtended(20, 18);

  // Độ chụm 5 đầu ngón tay (dùng cho tư thế ăn / đưa tay lên miệng / thêm nữa)
  const tipCenter = {
    x: (landmarks[4].x + landmarks[8].x + landmarks[12].x + landmarks[16].x + landmarks[20].x) / 5,
    y: (landmarks[4].y + landmarks[8].y + landmarks[12].y + landmarks[16].y + landmarks[20].y) / 5
  };
  const avgTipSpread = (
    dist(landmarks[4], tipCenter) +
    dist(landmarks[8], tipCenter) +
    dist(landmarks[12], tipCenter) +
    dist(landmarks[16], tipCenter) +
    dist(landmarks[20], tipCenter)
  ) / (5 * palmSize);

  const fingers = {
    thumb: thumbExtended,
    index: indexExtended,
    middle: middleExtended,
    ring: ringExtended,
    pinky: pinkyExtended
  };
  const extendedCount = Object.values(fingers).filter(Boolean).length;

  return {
    fingers,
    extendedCount,
    thumbUp,
    pinched: avgTipSpread < 0.58,
    palmOpen: extendedCount >= 4,
    wristX: wrist.x,
    wristY: wrist.y,
    palmCenterX: (wrist.x + landmarks[9].x) / 2,
    palmCenterY: (wrist.y + landmarks[9].y) / 2
  };
}

const POSE_HINTS = {
  vi: {
    noHand: 'Đưa bàn tay vào trước camera để hệ thống nhìn thấy tay bạn nhé.',
    thumbPerfect: 'Tuyệt vời! Bạn đang giơ ngón cái rất rõ!',
    thumbClose: 'Gần đúng rồi! Khép nhẹ các ngón còn lại nhé.',
    thumbTry: 'Thử giơ ngón cái hướng lên trên ngang ngực nhé.',
    wavePerfect: 'Đẹp lắm! Vẫy tay nhẹ nhàng rất rõ!',
    waveOpen: 'Bàn tay mở rất tốt! Vẫy nhẹ sang trái - phải nhé.',
    waveTry: 'Mở rộng 5 ngón tay rồi vẫy nhẹ nhé.',
    stopPerfect: 'Rất rõ ràng! Giữ lòng bàn tay hướng ra trước.',
    stopGood: 'Tốt lắm! Thử giữ tay mở đều nhé.',
    stopTry: 'Mở phẳng 5 ngón tay hướng ra trước camera nhé.',
    pointPerfect: 'Chính xác! Ngón trỏ duỗi rất rõ!',
    pointClose: 'Gần chuẩn rồi! Khép nhẹ các ngón khác lại nhé.',
    pointTry: 'Duỗi một ngón tay trỏ thật chậm nhé.',
    bothGood: 'Rất tốt! Hệ thống đang thấy rõ cả hai tay của bạn.',
    bothTry: 'Hãy đưa thêm bàn tay còn lại vào khung hình nhé.',
    tapPerfect: 'Tuyệt lắm! Hai tay chạm gần nhau rất đúng nhịp.',
    tapClose: 'Đã thấy cả hai tay! Đưa hai tay lại gần nhau hơn nhé.',
    tapTry: 'Giơ cả hai bàn tay trước camera để thực hiện động tác này.',
    mouthPerfect: 'Rất đẹp! Các đầu ngón chụm gần vùng miệng rất rõ.',
    mouthClose: 'Đầu ngón chụm tốt rồi! Đưa nhẹ tay lên cao gần miệng nhé.',
    mouthTry: 'Chụm nhẹ 5 đầu ngón tay lại rồi đưa lên gần miệng nhé.',
    cupGood: 'Tốt lắm! Tay cong như cầm cốc rất tự nhiên.',
    cupTry: 'Khép nhẹ bàn tay cong hình chữ C như đang cầm cốc nhé.',
    headGood: 'Rất rõ! Vị trí tay đang ở vùng mặt/đầu.',
    headTry: 'Đưa tay cao hơn lên gần vùng mặt hoặc thái dương nhé.',
    bellyGood: 'Tốt lắm! Tay đang đặt đúng vùng bụng.',
    bellyTry: 'Hạ tay xuống ngang vùng bụng để camera dễ nhìn nhé.',
    chestGood: 'Rất tốt! Tay đang ở vị trí ngực/cổ rất dễ nhìn.',
    chestTry: 'Giữ bàn tay ngang ngực để người đối diện nhìn rõ nhé.'
  },
  en: {
    noHand: 'Bring your hand in front of the camera so it can be seen.',
    thumbPerfect: 'Great job! Your thumbs-up is super clear!',
    thumbClose: 'Almost there! Gently curl the other fingers in.',
    thumbTry: 'Try raising your thumb up at chest height.',
    wavePerfect: 'Awesome! Your wave looks clear and natural!',
    waveOpen: 'Great open hand! Gently wave left and right.',
    waveTry: 'Open all five fingers and wave gently.',
    stopPerfect: 'Very clear! Hold your open palm facing forward.',
    stopGood: 'Nice! Try keeping your hand flat and steady.',
    stopTry: 'Open all five fingers toward the camera.',
    pointPerfect: 'Spot on! Your index finger is very clear!',
    pointClose: 'Almost there! Gently tuck the other fingers.',
    pointTry: 'Slowly extend just your index finger.',
    bothGood: 'Great! Both hands are clearly visible.',
    bothTry: 'Bring your other hand into the camera view.',
    tapPerfect: 'Wonderful! Both hands are close together.',
    tapClose: 'Both hands visible! Move them closer together.',
    tapTry: 'Show both hands in front of the camera.',
    mouthPerfect: 'Lovely! Pinched fingertips near your mouth.',
    mouthClose: 'Nice pinch! Lift your hand slightly higher.',
    mouthTry: 'Gently pinch your fingertips and bring them near your mouth.',
    cupGood: 'Great! Your curved hand looks just like holding a cup.',
    cupTry: 'Curve your hand gently like a C shape.',
    headGood: 'Very clear! Your hand is near your head/face.',
    headTry: 'Raise your hand higher near your face or temple.',
    bellyGood: 'Nice! Your hand is positioned near your stomach.',
    bellyTry: 'Lower your hand toward your stomach area.',
    chestGood: 'Great! Your hand is clearly visible at chest height.',
    chestTry: 'Keep your hand near chest height so others can see clearly.'
  },
  ja: {
    noHand: 'カメラのまえに てをだしてみましょう。',
    thumbPerfect: 'とてもじょうず！おやゆびがはっきりみえます！',
    thumbClose: 'おしい！ほかのゆびを かるくとじてみましょう。',
    thumbTry: 'むねのまえで おやゆびを うえにたててみましょう。',
    wavePerfect: 'すてき！やさしくてをふれています！',
    waveOpen: 'きれいにひらいています！さゆうにふってみましょう。',
    waveTry: '5ほんのゆびを ひらいて やさしくふってみましょう。',
    stopPerfect: 'とてもわかりやすいです！てのひらを まえにむけてたもちましょう。',
    stopGood: 'いいですね！まっすぐ ひらいてみましょう。',
    stopTry: '5ほんのゆびを カメラにむけてひらきます。',
    pointPerfect: 'ぴったり！ひとさしゆびが とてもはっきり！',
    pointClose: 'おしい！ほかのゆびを かるくとじてみましょう。',
    pointTry: 'ひとさしゆびを ゆっくり1ぽん のばしてみましょう。',
    bothGood: 'ばっちり！りょうてがはっきりみえています。',
    bothTry: 'もうかたほうの てものせてみましょう。',
    tapPerfect: 'とてもじょうず！りょうてが いいきょりにあります。',
    tapClose: 'りょうてがみえています！もうすこし ちかづけましょう。',
    tapTry: 'りょうてを カメラのまえにだしてください。',
    mouthPerfect: 'とてもきれい！くちのちかくで ゆびをすぼめています。',
    mouthClose: 'いいかたち！もうすこし うえにあげてみましょう。',
    mouthTry: 'ゆびさきをすぼめて くちのちかくへはこびましょう。',
    cupGood: 'じょうず！こっぷをもつような やさしいかたちです。',
    cupTry: 'Cのかたちに てをかるくまるめてみましょう。',
    headGood: 'ばっちり！あたま・かおのたかさです。',
    headTry: 'もうすこし うえ（かおのちかく）へ あげてみましょう。',
    bellyGood: 'いいですね！おなかのいちにあります。',
    bellyTry: 'てを おなかのたかさへ さげてみましょう。',
    chestGood: 'とてもみやすい むねのたかさです！',
    chestTry: 'むねのたかさで みやすくしてみましょう。'
  }
};

/**
 * Đánh giá nhẹ nhàng mức độ khớp tư thế tay của người dùng với ký hiệu đang tập.
 * Trả về { score (0..100), hint, matched }.
 */
export function evaluateHandPose(handPose, analyzedHands, isWaving, lang = 'vi') {
  const h = POSE_HINTS[lang] || POSE_HINTS.vi;
  if (!analyzedHands || analyzedHands.length === 0) {
    return { score: 0, matched: false, hint: h.noHand };
  }

  const h1 = analyzedHands[0];
  const hasTwoHands = analyzedHands.length >= 2;
  const h2 = hasTwoHands ? analyzedHands[1] : null;
  const highZone = h1.palmCenterY < 0.42;
  const chestZone = h1.palmCenterY >= 0.28 && h1.palmCenterY <= 0.78;
  const lowZone = h1.palmCenterY > 0.55;

  switch (handPose) {
    case 'thumb-up':
      if (h1.thumbUp && !h1.fingers.middle && !h1.fingers.ring && !h1.fingers.pinky) {
        return { score: 100, matched: true, hint: h.thumbPerfect };
      }
      if (h1.thumbUp) return { score: 75, matched: true, hint: h.thumbClose };
      return { score: 30, matched: false, hint: h.thumbTry };

    case 'wave':
      if (h1.palmOpen && isWaving) return { score: 100, matched: true, hint: h.wavePerfect };
      if (h1.palmOpen) return { score: 70, matched: false, hint: h.waveOpen };
      return { score: 35, matched: false, hint: h.waveTry };

    case 'stop':
      if (h1.palmOpen && !isWaving) return { score: 95, matched: true, hint: h.stopPerfect };
      if (h1.palmOpen) return { score: 80, matched: true, hint: h.stopGood };
      return { score: 35, matched: false, hint: h.stopTry };

    case 'point-up':
    case 'point-self': {
      const onlyIndex = h1.fingers.index && !h1.fingers.middle && !h1.fingers.ring && !h1.fingers.pinky;
      if (onlyIndex) return { score: 100, matched: true, hint: h.pointPerfect };
      if (h1.fingers.index) return { score: 65, matched: false, hint: h.pointClose };
      return { score: 30, matched: false, hint: h.pointTry };
    }

    case 'both-up':
    case 'hug':
      if (hasTwoHands) return { score: 95, matched: true, hint: h.bothGood };
      return { score: 45, matched: false, hint: h.bothTry };

    case 'both-tap':
      if (hasTwoHands) {
        const closeTogether = Math.hypot(h1.palmCenterX - h2.palmCenterX, h1.palmCenterY - h2.palmCenterY) < 0.34;
        if (closeTogether) return { score: 100, matched: true, hint: h.tapPerfect };
        return { score: 70, matched: false, hint: h.tapClose };
      }
      return { score: 40, matched: false, hint: h.tapTry };

    case 'to-mouth':
      if (h1.pinched && highZone) return { score: 95, matched: true, hint: h.mouthPerfect };
      if (h1.pinched) return { score: 70, matched: false, hint: h.mouthClose };
      return { score: 35, matched: false, hint: h.mouthTry };

    case 'cup':
      if (h1.extendedCount >= 1 && h1.extendedCount <= 4 && !h1.palmOpen && chestZone) {
        return { score: 88, matched: true, hint: h.cupGood };
      }
      return { score: 45, matched: false, hint: h.cupTry };

    case 'head':
    case 'face':
      if (highZone) return { score: 90, matched: true, hint: h.headGood };
      return { score: 40, matched: false, hint: h.headTry };

    case 'belly':
      if (lowZone) return { score: 90, matched: true, hint: h.bellyGood };
      return { score: 45, matched: false, hint: h.bellyTry };

    case 'neck':
    case 'chest':
    case 'circle-chest':
    default:
      if (chestZone) return { score: 85, matched: true, hint: h.chestGood };
      return { score: 50, matched: false, hint: h.chestTry };
  }
}

/**
 * Chuyển đổi tọa độ chuẩn hóa [0..1] của video gốc sang tọa độ canvas hiển thị
 * khớp chính xác với CSS `object-fit: cover`.
 */
function mapLandmarkToCoverCanvas(lm, videoW, videoH, canvasW, canvasH) {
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

export function createHandTrackerController({ videoEl, canvasEl, onFrameResult, onStatusChange }) {
  let handLandmarker = null;
  let rafId = null;
  let running = false;
  let loadingPromise = null;
  let startGeneration = 0;
  let lastVideoTime = -1;
  let wristHistory = [];
  let unregisterCleanup = null;

  function emitStatus(state, message = '') {
    if (typeof onStatusChange === 'function') {
      onStatusChange({ state, message });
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

  function drawSkeleton(handsLandmarks) {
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

    for (const landmarks of handsLandmarks) {
      const pts = landmarks.map((lm) => mapLandmarkToCoverCanvas(lm, vw, vh, width, height));

      // Đường nối xương tay dịu mắt (xanh ngọc đậm)
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(20, 85, 59, 0.88)';
      for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
        const a = pts[startIdx];
        const b = pts[endIdx];
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Các khớp tròn sáng rõ
      for (let i = 0; i < pts.length; i += 1) {
        const p = pts[i];
        const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
        ctx.beginPath();
        ctx.arc(p.x, p.y, isTip ? 6.5 : 4.2, 0, Math.PI * 2);
        ctx.fillStyle = isTip ? '#ffcf6e' : '#e6f6ee';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#14553b';
        ctx.stroke();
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

  function ensureModelLoaded() {
    if (handLandmarker) {
      return Promise.resolve({ ok: true });
    }
    if (loadingPromise) {
      return loadingPromise;
    }

    emitStatus('loading', 'Đang tải bộ nhận diện bàn tay (chạy trực tiếp trên máy bạn)...');

    loadingPromise = (async () => {
      try {
        const visionModule = await import(MP_BUNDLE_URL);
        const { FilesetResolver, HandLandmarker } = visionModule;
        const vision = await FilesetResolver.forVisionTasks(MP_WASM_URL);

        const createWithDelegate = async (delegate) =>
          HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: MP_MODEL_URL,
              delegate
            },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: 0.55,
            minHandPresenceConfidence: 0.55,
            minTrackingConfidence: 0.5
          });

        try {
          handLandmarker = await createWithDelegate('GPU');
        } catch {
          // Fallback sang CPU nếu thiết bị không hỗ trợ WebGL GPU delegate
          handLandmarker = await createWithDelegate('CPU');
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

    if (handLandmarker && videoEl && videoEl.readyState >= 2 && videoEl.currentTime !== lastVideoTime) {
      lastVideoTime = videoEl.currentTime;
      try {
        const result = handLandmarker.detectForVideo(videoEl, nowMs);
        const handsLandmarks = result?.landmarks || [];
        drawSkeleton(handsLandmarks);

        const analyzedHands = handsLandmarks.map((lm) => analyzeSingleHand(lm)).filter(Boolean);
        const isWaving = detectWaving(analyzedHands, nowMs);

        if (typeof onFrameResult === 'function') {
          onFrameResult({
            handCount: analyzedHands.length,
            analyzedHands,
            isWaving
          });
        }
      } catch {
        // Bỏ qua từng frame lỗi lẻ tẻ để giữ luồng camera mượt mà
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
    if (gen !== startGeneration) {
      return { ok: false, reason: 'cancelled' };
    }
    if (!loaded.ok) {
      emitStatus(
        'error',
        'Chưa tải được bộ nhận diện tay (cần kết nối mạng lần đầu). Bạn vẫn có thể soi Gương bình thường nhé!'
      );
      return loaded;
    }

    running = true;
    lastVideoTime = -1;
    wristHistory = [];
    emitStatus('running', 'Đang theo dõi khẩu hình tay trực tiếp trên thiết bị.');

    if (!unregisterCleanup) {
      unregisterCleanup = registerCleanup(stop);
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
    wristHistory = [];
    clearCanvas();
    if (typeof onFrameResult === 'function') {
      onFrameResult({ handCount: 0, analyzedHands: [], isWaving: false, stopped: true });
    }
  }

  function isRunning() {
    return running;
  }

  function destroy() {
    stop();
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
