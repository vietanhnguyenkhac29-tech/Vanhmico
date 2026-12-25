/**
 * VANHMICO - Đa ngôn ngữ (Tiếng Việt / English / 日本語) & Áp dụng cài đặt hiển thị
 * Mặc định là Tiếng Việt (giữ nguyên toàn bộ trải nghiệm gốc).
 * Khi chuyển sang EN hoặc JA, giao diện đổi mượt và hỗ trợ dịch/học thêm từ mới.
 */

export const LANG_META = Object.freeze({
  vi: { code: 'vi', speechLang: 'vi-VN', label: 'Tiếng Việt', short: 'VI', targetPair: null },
  en: { code: 'en', speechLang: 'en-US', label: 'English', short: 'EN', targetPair: 'vi|en' },
  ja: { code: 'ja', speechLang: 'ja-JP', label: '日本語', short: 'JA', targetPair: 'vi|ja' }
});

export const UI_STRINGS = Object.freeze({
  vi: {
    brandTagline: 'Đồng hành giao tiếp dịu dàng',
    homeTitle: 'Hôm nay mình cùng tập nhé!',
    homeSubtitle: 'Chạm vào một ô bên dưới để bắt đầu',
    modPronounceTitle: 'Luyện phát âm',
    modPronounceDesc: '60 bài theo trình tự ngữ âm: nghe mẫu, soi khẩu hình, thu âm',
    modSignTitle: 'Ký hiệu tay',
    modSignDesc: '48 ký hiệu sinh hoạt thiết yếu + AI nhận diện tay trực tiếp',
    modAacTitle: 'Bảng giao tiếp',
    modAacDesc: '48 thẻ từ cốt lõi & sinh hoạt để ghép câu dễ dàng',
    installBtn: 'Cài ứng dụng ra màn hình chính',
    hold3s: 'Giữ 3s',
    backHome: 'Trang chủ',
    mirror: 'Gương soi',
    closeMirror: 'Tắt gương',
    listen: 'Nghe mẫu',
    record: 'Thu âm',
    stopRecord: 'Dừng thu',
    playback: 'Nghe lại',
    speedSlow06: 'Chậm (0.6x)',
    speedNormal10: 'Thường (1.0x)',
    mirrorTitle: 'Gương soi của bạn',
    prevLesson: 'Bài trước',
    nextLesson: 'Bài tiếp',
    prevSign: 'Ký hiệu trước',
    nextSign: 'Ký hiệu tiếp',
    listenWord: 'Nghe từ',
    pause: 'Tạm dừng',
    resume: 'Tiếp tục',
    speakSentence: 'Đọc cả câu',
    undoOne: 'Lùi 1',
    clearAll: 'Xóa hết',
    sentencePlaceholder: 'Chạm vào thẻ hình bên dưới để ghép câu...',
    settingsTitle: 'Cài đặt & Chế độ Người đồng hành',
    settingsDone: 'Hoàn tất',
    settingsReset: 'Khôi phục cài đặt mặc định',
    translateLabel: 'Dịch & học thêm',
    medicalNoteHome:
      'VANHMICO là công cụ hỗ trợ luyện tập và giao tiếp tại nhà, không thay thế phác đồ chẩn đoán hoặc điều trị của bác sĩ và chuyên gia âm ngữ trị liệu. Mọi hình ảnh, âm thanh thu âm đều được xử lý và lưu cục bộ ngay trên thiết bị của bạn.',
    medicalNoteLabel: 'Lưu ý chuyên môn:'
  },
  en: {
    brandTagline: 'Gentle communication companion',
    homeTitle: "Let's practice together today!",
    homeSubtitle: 'Tap a large card below to begin',
    modPronounceTitle: 'Pronunciation',
    modPronounceDesc: '60 speech exercises with mouth guide, mirror & voice recorder',
    modSignTitle: 'Sign Language',
    modSignDesc: '48 daily life signs + live on-device AI hand tracking',
    modAacTitle: 'AAC Board',
    modAacDesc: '48 core & daily cards to build and speak sentences easily',
    installBtn: 'Install app to home screen',
    hold3s: 'Hold 3s',
    backHome: 'Home',
    mirror: 'Mirror',
    closeMirror: 'Close mirror',
    listen: 'Listen',
    record: 'Record',
    stopRecord: 'Stop',
    playback: 'Play back',
    speedSlow06: 'Slow (0.6x)',
    speedNormal10: 'Normal (1.0x)',
    mirrorTitle: 'Your mirror',
    prevLesson: 'Previous',
    nextLesson: 'Next',
    prevSign: 'Previous',
    nextSign: 'Next',
    listenWord: 'Hear word',
    pause: 'Pause',
    resume: 'Resume',
    speakSentence: 'Speak all',
    undoOne: 'Undo',
    clearAll: 'Clear',
    sentencePlaceholder: 'Tap picture cards below to build a sentence...',
    settingsTitle: 'Settings & Companion Mode',
    settingsDone: 'Done',
    settingsReset: 'Reset to default settings',
    translateLabel: 'Translate & learn',
    medicalNoteHome:
      'VANHMICO is a home practice and communication support tool, not a replacement for professional medical or speech-language therapy plans. All recordings and camera views stay private on your device.',
    medicalNoteLabel: 'Clinical note:'
  },
  ja: {
    brandTagline: 'やさしいコミュニケーション支援',
    homeTitle: 'きょうもいっしょにれんしゅうしましょう！',
    homeSubtitle: 'したのカードをタップしてはじめましょう',
    modPronounceTitle: 'はつおんれんしゅう',
    modPronounceDesc: '60もんのれんしゅう：おてほん・かがみ・ろくおん',
    modSignTitle: 'しゅわ・てサイン',
    modSignDesc: '48のせいかつサイン＋リアルタイムてのにんしき',
    modAacTitle: 'AACボード',
    modAacDesc: '48のカードでぶんをつくっておんせいによみあげ',
    installBtn: 'ホームがめんについか',
    hold3s: '3びょう',
    backHome: 'ホーム',
    mirror: 'かがみ',
    closeMirror: 'とじる',
    listen: 'きく',
    record: 'ろくおん',
    stopRecord: 'とめる',
    playback: 'さいせい',
    speedSlow06: 'ゆっくり (0.6x)',
    speedNormal10: 'ふつう (1.0x)',
    mirrorTitle: 'あなたの かがみ',
    prevLesson: 'まえへ',
    nextLesson: 'つぎへ',
    prevSign: 'まえへ',
    nextSign: 'つぎへ',
    listenWord: 'よみあげ',
    pause: 'いちじていし',
    resume: 'さいかい',
    speakSentence: 'ぶんをよむ',
    undoOne: '1つもどす',
    clearAll: 'すべてけす',
    sentencePlaceholder: 'したのカードをタップしてぶんをつくりましょう…',
    settingsTitle: 'せってい・サポートモード',
    settingsDone: 'かんりょう',
    settingsReset: 'しょきせっていにもどす',
    translateLabel: 'ほんやく・がくしゅう',
    medicalNoteHome:
      'VANHMICOはごかていでのれんしゅう・コミュニケーションしえんツールであり、いしやげんごちょうかくしのしんりょう・しどうにかわるものではありません。カメラやろくおんデータはたんまつないのみでしょりされます。',
    medicalNoteLabel: 'ごちゅうい:'
  }
});

export function getLangMeta(lang) {
  return LANG_META[lang] || LANG_META.vi;
}

export function t(lang, key) {
  const dict = UI_STRINGS[lang] || UI_STRINGS.vi;
  return dict[key] ?? UI_STRINGS.vi[key] ?? key;
}

/**
 * Áp dụng các tùy chọn hiển thị & ngôn ngữ ngay lập tức lên thẻ <html>.
 */
export function applyDisplayPreferences(settings) {
  const root = document.documentElement;
  const lang = settings?.language && LANG_META[settings.language] ? settings.language : 'vi';
  root.setAttribute('lang', lang);
  root.dataset.fontScale = settings?.fontScale || 'normal';
  root.dataset.highContrast = settings?.highContrast ? 'true' : 'false';
  root.dataset.themeBg = settings?.showThemeBg === false ? 'off' : 'on';
  root.dataset.reduceMotion = settings?.reduceMotion ? 'true' : 'false';

  // Tự động cập nhật mọi phần tử gắn data-i18n trên trang hiện tại
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key) {
      el.textContent = t(lang, key);
    }
  });
}
