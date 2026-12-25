/**
 * VANHMICO - Quản lý dọn dẹp tài nguyên khi rời trang / chuyển tab
 * Bắt buộc dừng âm thanh và tắt luồng camera/micro trên pagehide & beforeunload.
 */

const cleanupTasks = new Set();
let listenersBound = false;

function runAllCleanups() {
  for (const task of cleanupTasks) {
    try {
      task();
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
    window.addEventListener('pagehide', runAllCleanups);
    window.addEventListener('beforeunload', runAllCleanups);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        runAllCleanups();
      }
    });
  }

  return () => {
    cleanupTasks.delete(fn);
  };
}
