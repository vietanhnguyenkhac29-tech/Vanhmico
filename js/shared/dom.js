/**
 * VANHMICO - DOM & Toast helpers an toàn (chống XSS, không dùng innerHTML cho dữ liệu động)
 */

let toastTimer = null;

export function hideToast() {
  const el = document.getElementById('toast');
  if (toastTimer) {
    window.clearTimeout(toastTimer);
    toastTimer = null;
  }
  if (el) {
    el.classList.remove('is-visible');
  }
}

export function showToast(message, durationMs = 2600) {
  const el = document.getElementById('toast');
  if (!el || !message) {
    return;
  }

  el.textContent = String(message);
  el.classList.add('is-visible');

  if (toastTimer) {
    window.clearTimeout(toastTimer);
  }
  toastTimer = window.setTimeout(() => {
    el.classList.remove('is-visible');
    toastTimer = null;
  }, durationMs);
}

/**
 * Tạo phần tử DOM an toàn với thuộc tính và con.
 */
export function createEl(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);

  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) {
      continue;
    }
    if (key === 'className') {
      el.className = value;
    } else if (key === 'text') {
      el.textContent = String(value);
    } else if (key === 'dataset' && typeof value === 'object') {
      for (const [dk, dv] of Object.entries(value)) {
        if (dv !== null && dv !== undefined) {
          el.dataset[dk] = String(dv);
        }
      }
    } else if (key.startsWith('aria-') || key.startsWith('data-') || key === 'role' || key === 'type' || key === 'id' || key === 'title' || key === 'for' || key === 'alt' || key === 'src' || key === 'href' || key === 'width' || key === 'height') {
      el.setAttribute(key, String(value));
    } else {
      el[key] = value;
    }
  }

  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) {
      continue;
    }
    if (typeof child === 'string' || typeof child === 'number') {
      el.appendChild(document.createTextNode(String(child)));
    } else {
      el.appendChild(child);
    }
  }

  return el;
}

/**
 * Kiểm tra đường dẫn media cục bộ an toàn (tránh javascript: hoặc URL lạ).
 */
export function isSafeLocalMediaUrl(url) {
  if (typeof url !== 'string') {
    return false;
  }
  const trimmed = url.trim();
  if (!trimmed) {
    return false;
  }
  if (trimmed.startsWith('blob:') || /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) {
    return true;
  }
  // Chỉ cho phép đường dẫn tương đối an toàn bên trong dự án
  return /^assets\/[a-zA-Z0-9/_\-.]+$/.test(trimmed) && !trimmed.includes('..');
}

/**
 * Render khung Cơ sở khoa học thu gọn từ trường methodology của file JSON (chống XSS).
 */
export function renderScienceNote(
  container,
  methodology,
  { tipsHeading = 'Gợi ý thực hành cho người đồng hành:', sourcesHeading = 'Nguồn tham khảo khoa học:' } = {}
) {
  if (!container || !methodology || typeof methodology !== 'object') {
    return;
  }
  const body = createEl('div', { className: 'science-note__body' });

  if (methodology.summary) {
    body.appendChild(createEl('p', { text: methodology.summary }));
  }

  if (Array.isArray(methodology.tips) && methodology.tips.length > 0) {
    const tipsTitle = createEl('strong', { text: tipsHeading });
    const list = createEl('ul', { className: 'science-note__list' });
    methodology.tips.forEach((tip) => {
      list.appendChild(createEl('li', { text: tip }));
    });
    body.appendChild(tipsTitle);
    body.appendChild(list);
  }

  if (Array.isArray(methodology.sources) && methodology.sources.length > 0) {
    const srcWrap = createEl('div', { className: 'science-note__sources' });
    srcWrap.appendChild(createEl('strong', { text: sourcesHeading }));
    methodology.sources.forEach((src) => {
      srcWrap.appendChild(createEl('span', { text: `• ${src}` }));
    });
    body.appendChild(srcWrap);
  }

  const summaryEl = createEl('summary', {
    className: 'science-note__summary',
    'aria-expanded': 'false',
    text: methodology.title || 'Cơ sở khoa học & Mẹo luyện tập'
  });

  const details = createEl('details', { className: 'science-note' }, [
    summaryEl,
    body
  ]);

  details.addEventListener('toggle', () => {
    summaryEl.setAttribute('aria-expanded', details.open ? 'true' : 'false');
  });

  container.replaceChildren(details);
}

/**
 * Giữ focus bàn phím nằm gọn trong modal khi nhấn Tab / Shift+Tab.
 */
export function trapModalFocus(modalEl, event) {
  if (!modalEl || modalEl.hidden || event.key !== 'Tab') {
    return;
  }
  const focusables = Array.from(
    modalEl.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
  ).filter((el) => el.offsetParent !== null);

  if (focusables.length === 0) {
    event.preventDefault();
    return;
  }
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const active = document.activeElement;

  if (event.shiftKey) {
    if (active === first || !modalEl.contains(active)) {
      event.preventDefault();
      last.focus();
    }
  } else if (active === last || !modalEl.contains(active)) {
    event.preventDefault();
    first.focus();
  }
}

/**
 * Đọc JSON cục bộ an toàn kèm thông báo thân thiện.
 */
export async function fetchLocalJson(path) {
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error(`Không tải được dữ liệu (${response.status})`);
  }
  return response.json();
}
