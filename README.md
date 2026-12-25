# VANHMICO — Gentle Speech, Sign Language & AAC Web App

> **Live Web App:** https://vietanhnguyenkhac29-tech.github.io/vanhmico/
>
> **One screen. One task. Calm pastel design. Works offline. No sign-in required.**

**VANHMICO** is a lightweight, cross-platform Progressive Web App (PWA) designed to support **speech pronunciation practice, daily sign language, and Augmentative & Alternative Communication (AAC)** for people with speech delays, Down syndrome, rehabilitation patients, and anyone facing communication barriers.

Built with **pure HTML5, CSS3, and ES6 JavaScript Modules** — no build step, no heavy frameworks, and **privacy-first** (camera frames, voice recordings, and custom AAC photos stay strictly on your device).

---

## Key Features

### 1. Pronunciation Practice (`pronunciation.html`) — 60 Structured Exercises
- Organized across **3 evidence-based levels** following Vietnamese speech sound acquisition order:
  1. **Single Sounds & Vowels (22 items):** early vowels (`A, O, Ô, Ơ, U, Ư, I, E, Ê`) → visible bilabials & nasals (`M, B, P, N`) → alveolars & velars (`T, Đ, TH, L, C/K, H`) → later-developing sounds (`CH, X/S, NH`).
  2. **Familiar Words (20 items):** high-frequency 1–2 syllable words prioritizing early tones before complex contour tones.
  3. **Short Functional Phrases (18 items):** practical 2–3 word daily needs and social expressions.
- Interactive animated SVG mouth-shape guide + articulatory placement cues (*Knowledge of Performance*).
- **Split-screen Mirror Mode** (front camera flipped horizontally, processed locally).
- Speed toggle (**Slow `0.6x`** / **Normal `1.0x`**).
- Large bottom action bar: **Listen** · **Record** · **Play back** (in-memory only, auto-cleaned on exit).

### 2. Daily Sign Language (`sign-language.html`) — 48 Essential Signs + Live AI Hand Tracking
- **48 everyday signs** grouped into 4 categories (12 signs each): *Greetings & Basics*, *Eating & Daily Life*, *Emotions*, and *Health & Emergencies*.
- Based on **Key Word Signing (KWS / Makaton)** principles: always pair the spoken word with the manual sign.
- Looping step-by-step demonstration, defaulting to slow speed (**`0.75x`**, selectable `0.5x / 0.75x / 1.0x`).
- **Real-time On-Device AI Hand Tracking** (powered by **MediaPipe HandLandmarker**):
  - Draws a 21-point hand skeleton directly over the mirrored camera canvas.
  - Shows live finger extension status (Thumb · Index · Middle · Ring · Pinky), gentle pose-matching feedback (`0%–100%`), and calm encouragement when holding a matching gesture.
  - Runs 100% locally in the browser via WebAssembly/GPU — no video is uploaded. (Requires an internet connection on first activation to load the model.)

### 3. Touch Communication AAC Board (`aac-board.html`) — 48 Core & Fringe Cards
- Combines high-frequency **Core Vocabulary (12 cards)** with **Fringe Vocabulary**: *Needs (10)*, *Emotions (10)*, *Health (8)*, and *People (8)*.
- Color-coded pastel grid responsive to every screen: **2 columns** (phone), **3 columns** (tablet), **4 columns** (desktop), with stable positions to support *motor planning*.
- **Sentence Strip Builder:** tap cards to speak immediately and queue them (e.g., `[Tôi] + [Muốn] + [Uống nước]`), then tap **Speak All** to read sequentially with live highlighting.
- **Companion Mode (hold lock icon for 3 seconds):** safely add custom cards using real photos captured or uploaded from your device (auto-resized and stored locally in **IndexedDB**) and delete custom cards with a friendly confirmation dialog.

---

## Accessibility, Multilingual Support & Free APIs

Open **Settings & Companion Mode** by **holding the lock icon for 3 seconds**:
- **Languages:** switch UI and learning audio between **Vietnamese (`vi`)**, **English (`en`)**, and **Japanese (`ja`)**.
- **Display & Accessibility:** Font size (**Normal / Large / Extra Large**), **High Contrast**, **Reduce Motion**, **Auto-speak on AAC tap**, and **Background Theme toggle**.
- **Optional Shenhe Pastel Theme Assets:** includes custom watercolor-inspired avatar, desktop wallpaper (`16:9`), and mobile wallpaper (`9:16`) available to view and download right inside Settings.
- **Optional Keyless Free APIs** (cached locally in `localStorage` for offline reuse):
  - **MyMemory Translation API** — translates practice words/phrases when learning in English or Japanese.
  - **Free Dictionary API** — provides English IPA transcriptions and pronunciation audio when available.

---

## Evidence-Based References

VANHMICO's exercise sequencing and caregiver tips are grounded in peer-reviewed research and clinical practice guidelines:

1. **Vietnamese Speech Sound & Tone Acquisition**
   - Phạm, B., & McLeod, S. (2019). *Vietnamese-Speaking Children's Acquisition of Consonants, Semivowels, Vowels, and Tones in Northern Viet Nam.* Journal of Speech, Language, and Hearing Research.
   - Crowe, K., & McLeod, S. (2020). *Children's English Consonant Acquisition in the United States: A Review.* American Journal of Speech-Language Pathology.
2. **Principles of Motor Learning**
   - American Speech-Language-Hearing Association (ASHA) Practice Portal — *Speech Sound Disorders & Principles of Motor Learning* (distributed practice, 5–10s wait time, knowledge of performance).
3. **Key Word Signing / Multimodal Communication**
   - Down Syndrome Education International (DSE) — *Speech, Language and Signing Guidelines*.
   - Makaton Charity — *Multimodal Communication Framework (Sign + Symbol + Speech)*.
4. **Core Vocabulary & Aided Language Stimulation (AAC)**
   - Banajee, M., DiCarlo, C., & Buras Stricklin, S. (2003). *Core Vocabulary Determination for Toddlers.* Augmentative and Alternative Communication.
   - Beukelman, D., & Light, J. (2020). *Augmentative and Alternative Communication: Supporting Children and Adults with Complex Communication Needs.*
   - ASHA Practice Portal — *Augmentative and Alternative Communication*.

---

## Running Locally

Because browsers require `http://localhost` or `https://` for JSON fetching, Service Workers, camera, and microphone access, serve the folder with any local HTTP server (do not open via `file://`):

```bash
# Option 1: Node.js
npx serve .

# Option 2: Python
python -m http.server 8000
```

Or open `index.html` with the **VS Code Live Server** extension.

---

## Adding Custom Real-Voice Audio & Video

1. Name your media file after the lesson `id` (lowercase, ASCII, hyphen-separated, e.g. `uong-nuoc.mp3`).
2. Place it under the corresponding folder in `assets/media/`:
   - `pronunciation/audio/`, `pronunciation/images/`, `pronunciation/videos/`
   - `sign-language/videos/`, `sign-language/thumbnails/`
   - `aac-board/audio/`, `aac-board/images/`
3. Set the relative path (e.g. `"assets/media/pronunciation/audio/uong-nuoc.mp3"`) in the corresponding JSON file inside `data/`.

---

## Privacy & Clinical Disclaimer

- **Clinical Disclaimer:** VANHMICO is a home practice and communication support tool. It does **not** replace diagnosis or therapy plans from licensed doctors or speech-language pathologists.
- **Privacy:** No accounts, no tracking, no analytics, and no secrets or API keys. Camera video, voice recordings, and custom AAC photos remain entirely on your device.
