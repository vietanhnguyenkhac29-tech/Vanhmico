/**
 * VANHMICO - Nhấn giữ 3 giây để mở Chế độ Người đồng hành
 * Hỗ trợ cảm ứng, chuột và bàn phím (giữ Space/Enter), có thanh tiến trình mượt.
 */

export function attachLongPress(element, { durationMs = 3000, onComplete, onCancel } = {}) {
  if (!element || typeof onComplete !== 'function') {
    return () => {};
  }

  const progressEl = element.querySelector('.companion-lock__progress');
  let rafId = null;
  let timerId = null;
  let startTime = 0;
  let pressing = false;
  let completed = false;
  let ignoreNextClick = false;

  function setProgress(ratio) {
    if (!progressEl) {
      return;
    }
    const clamped = Math.max(0, Math.min(1, ratio));
    progressEl.style.transform = `scaleX(${clamped})`;
  }

  function clearTimers() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (timerId) {
      window.clearTimeout(timerId);
      timerId = null;
    }
  }

  function complete() {
    if (!pressing || completed) {
      return;
    }
    completed = true;
    pressing = false;
    ignoreNextClick = true;
    clearTimers();
    setProgress(0);
    if (navigator.vibrate) {
      try {
        navigator.vibrate(40);
      } catch {
        // Bỏ qua
      }
    }
    onComplete();
  }

  function stop(cancelled = false) {
    if (!pressing) {
      return;
    }
    pressing = false;
    clearTimers();
    setProgress(0);
    if (cancelled && !completed && typeof onCancel === 'function') {
      onCancel();
    }
  }

  function tick(now) {
    if (!pressing) {
      return;
    }
    const elapsed = now - startTime;
    const ratio = elapsed / durationMs;
    setProgress(ratio);

    if (elapsed >= durationMs) {
      complete();
      return;
    }
    rafId = window.requestAnimationFrame(tick);
  }

  function start(event) {
    if (event.type === 'pointerdown' && event.button !== 0 && event.pointerType === 'mouse') {
      return;
    }
    if (pressing) {
      return;
    }
    completed = false;
    ignoreNextClick = false;
    pressing = true;
    startTime = performance.now();
    timerId = window.setTimeout(complete, durationMs);
    rafId = window.requestAnimationFrame(tick);
  }

  function handleClick(event) {
    if (ignoreNextClick) {
      ignoreNextClick = false;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
    }
  }

  function handleKeyDown(event) {
    if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
      event.preventDefault();
      start(event);
    }
  }

  function handleKeyUp(event) {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      stop(true);
    }
  }

  function handleContextMenu(event) {
    event.preventDefault();
  }

  const handleCancel = () => stop(true);

  element.addEventListener('pointerdown', start);
  element.addEventListener('pointerup', handleCancel);
  element.addEventListener('pointerleave', handleCancel);
  element.addEventListener('pointercancel', handleCancel);
  element.addEventListener('keydown', handleKeyDown);
  element.addEventListener('keyup', handleKeyUp);
  element.addEventListener('blur', handleCancel);
  element.addEventListener('contextmenu', handleContextMenu);
  element.addEventListener('click', handleClick, true);

  return () => {
    stop(false);
    element.removeEventListener('pointerdown', start);
    element.removeEventListener('pointerup', handleCancel);
    element.removeEventListener('pointerleave', handleCancel);
    element.removeEventListener('pointercancel', handleCancel);
    element.removeEventListener('keydown', handleKeyDown);
    element.removeEventListener('keyup', handleKeyUp);
    element.removeEventListener('blur', handleCancel);
    element.removeEventListener('contextmenu', handleContextMenu);
    element.removeEventListener('click', handleClick, true);
  };
}
