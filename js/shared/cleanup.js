/**
 * VANHMICO - Quản lý dọn dẹp tài nguyên khi rời trang / chuyển tab
 * Bắt buộc dừng âm thanh và tắt luồng camera/micro trên pagehide & beforeunload.
 */

const cleanupTasks = new Set();
let listenersBound = false;

function runAllCleanups(reason = 'unload') {
  for (const task of cleanupTasks) {
    try {
      task(reason);
    } catch {
      // Không để một lỗi cleanup chặn các cleanup khác
    }
  }
}

export function registerCleanup(fn) {
  if (typeof fn !== 'function') {
    return () => {};
  }

  cleanupTasks.add(fn);

  if (!listenersBound) {
    listenersBound = true;
    window.addEventListener('pagehide', () => runAllCleanups('unload'));
    window.addEventListener('beforeunload', () => runAllCleanups('unload'));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        runAllCleanups('hide');
      }
    });
  }

  return () => {
    cleanupTasks.delete(fn);
  };
}
