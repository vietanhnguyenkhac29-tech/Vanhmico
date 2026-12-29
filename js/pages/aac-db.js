/**
 * VANHMICO - IndexedDB lưu thẻ ảnh thật do Người đồng hành tự thêm ở Bảng AAC.
 * Mọi dữ liệu nằm hoàn toàn cục bộ trên thiết bị người dùng.
 */

const DB_NAME = 'vanhmico_aac_db';
const DB_VERSION = 1;
const STORE_NAME = 'custom_cards';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10MB trước khi nén

function openDb() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('Trình duyệt này chưa hỗ trợ lưu thẻ ảnh cục bộ (IndexedDB).'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onblocked = () => reject(new Error('Bộ nhớ thẻ ảnh đang được mở ở thẻ khác.'));
    request.onerror = () => reject(request.error || new Error('Không mở được bộ nhớ thẻ ảnh.'));
  });
}

function finalizeDbTx(db, tx, reject, fallbackMsg) {
  const close = () => {
    try {
      db.close();
    } catch {
      // Bỏ qua
    }
  };
  tx.oncomplete = close;
  tx.onerror = () => {
    close();
    reject(tx.error || new Error(fallbackMsg));
  };
  tx.onabort = () => {
    close();
    reject(tx.error || new Error(fallbackMsg));
  };
}

export async function getAllCustomCards() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();

    req.onsuccess = () => {
      const list = Array.isArray(req.result) ? req.result : [];
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      resolve(list);
    };
    req.onerror = () => reject(req.error || new Error('Không đọc được danh sách thẻ.'));
    finalizeDbTx(db, tx, reject, 'Không đọc được danh sách thẻ.');
  });
}

export async function addCustomCard(card) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(card);

    req.onsuccess = () => resolve(card);
    req.onerror = () => reject(req.error || new Error('Không lưu được thẻ mới.'));
    finalizeDbTx(db, tx, reject, 'Không lưu được thẻ mới.');
  });
}

export async function deleteCustomCard(cardId) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(cardId);

    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error || new Error('Không xóa được thẻ.'));
    finalizeDbTx(db, tx, reject, 'Không xóa được thẻ.');
  });
}

export async function replaceAllCustomCards(cards) {
  const safeList = Array.isArray(cards) ? cards : [];
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.clear();
    for (const card of safeList) {
      if (card && typeof card === 'object' && card.id) {
        store.put(card);
      }
    }
    tx.oncomplete = () => {
      try {
        db.close();
      } catch {
        // Bỏ qua
      }
      resolve(safeList.length);
    };
    tx.onerror = () => {
      try {
        db.close();
      } catch {
        // Bỏ qua
      }
      reject(tx.error || new Error('Không khôi phục được danh sách thẻ.'));
    };
    tx.onabort = () => {
      try {
        db.close();
      } catch {
        // Bỏ qua
      }
      reject(tx.error || new Error('Không khôi phục được danh sách thẻ.'));
    };
  });
}

/**
 * Kiểm tra an toàn và nén ảnh người nhà chọn/chụp xuống tối đa 512px trước khi lưu IndexedDB.
 * Giúp ứng dụng chạy nhẹ trên cả điện thoại cấu hình thấp.
 */
export function compressImageFile(file, maxSize = 512, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve(null);
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      reject(new Error('Vui lòng chọn ảnh định dạng JPG, PNG, WebP hoặc GIF.'));
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      reject(new Error('Ảnh quá lớn (tối đa 10MB). Bạn hãy chọn ảnh nhỏ hơn nhé.'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        URL.revokeObjectURL(objectUrl);
        let { width, height } = img;
        if (width > maxSize || height > maxSize) {
          const ratio = Math.min(maxSize / width, maxSize / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Không xử lý được ảnh trên thiết bị này.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = '';
        try {
          dataUrl = canvas.toDataURL('image/webp', quality);
          if (!dataUrl.startsWith('data:image/webp')) {
            dataUrl = canvas.toDataURL('image/jpeg', quality);
          }
        } catch {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        resolve(dataUrl);
      } catch (err) {
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Không đọc được tệp ảnh này.'));
    };

    img.src = objectUrl;
  });
}
