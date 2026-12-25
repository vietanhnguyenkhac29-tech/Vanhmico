<div align="center">

<img src="assets/showcase/banner.jpg" alt="VANHMICO — Gentle Speech, Sign Language & AAC Web App" width="100%" />

# VANHMICO

**One screen. One task. Calm pastel design. Works offline. No sign-in required.**

<p>
  <a href="https://vietanhnguyenkhac29-tech.github.io/Vanhmico/"><img src="https://img.shields.io/badge/Live_Demo-GitHub_Pages-1f648a?style=for-the-badge&logo=githubpages&logoColor=white" alt="Live Demo" /></a>
  <a href="https://github.com/vietanhnguyenkhac29-tech/Vanhmico/releases/tag/v1.0.0"><img src="https://img.shields.io/badge/Release-v1.0.0-4ea57f?style=for-the-badge" alt="Release v1.0.0" /></a>
  <img src="https://img.shields.io/badge/Exercises-156_Evidence--Based-df8f48?style=for-the-badge" alt="156 Evidence-Based Exercises" />
  <img src="https://img.shields.io/badge/PWA-Offline_Ready-5e9ed1?style=for-the-badge&logo=pwa&logoColor=white" alt="PWA Offline Ready" />
</p>

<p>
  <img src="https://img.shields.io/badge/Languages-VI_%7C_EN_%7C_JA-2b6cb0?style=flat-square" alt="Languages VI EN JA" />
  <img src="https://img.shields.io/badge/Build_Step-None_(Pure_HTML%2FCSS%2FJS)-14553b?style=flat-square" alt="Zero Build Step" />
  <img src="https://img.shields.io/badge/AI-On--Device_MediaPipe-7d3e0c?style=flat-square" alt="On-Device MediaPipe" />
  <img src="https://img.shields.io/badge/Privacy-100%25_Local--First-45a173?style=flat-square" alt="Privacy First" />
</p>

<p>
  <a href="https://vietanhnguyenkhac29-tech.github.io/Vanhmico/"><strong>Launch Live App</strong></a> ·
  <a href="#visual-showcase">Screenshots</a> ·
  <a href="#core-modules">Modules</a> ·
  <a href="#architecture--privacy">Architecture</a> ·
  <a href="#evidence-based-foundation">Research</a> ·
  <a href="#quick-start">Quick Start</a>
</p>

</div>

---

## At a Glance

**VANHMICO** is a lightweight, cross-platform Progressive Web App (PWA) crafted for **people with speech delays, Down syndrome, rehabilitation patients, and anyone facing communication barriers** — built without clutter, logins, ads, or heavy frameworks.

| Minimal & Calm | Offline-First PWA | Live AI Hand Tracking | Privacy-First |
| :--- | :--- | :--- | :--- |
| One focused task per screen with large `52px–74px` touch targets and soft high-contrast pastel colors. | Install directly to phone, tablet, or desktop home screens via `manifest.json` and `sw.js`. | Real-time 21-point hand skeleton overlay via MediaPipe Hands right inside the browser. | Camera frames, voice recordings, and custom AAC photos never leave your device. |

---

## Visual Showcase

<table>
  <tr>
    <td align="center" width="50%">
      <img src="assets/showcase/preview-home.png" alt="VANHMICO Home Screen" width="100%" /><br />
      <strong>Home Hub (Desktop)</strong><br />
      <sub>Only 3 large pastel cards + 3-second Companion Lock</sub>
    </td>
    <td align="center" width="50%">
      <img src="assets/showcase/preview-pronunciation.png" alt="Pronunciation Practice Screen" width="100%" /><br />
      <strong>Pronunciation Practice (60 Lessons)</strong><br />
      <sub>Animated mouth-shape SVG, speed toggle &amp; record/playback bar</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="assets/showcase/preview-sign.png" alt="Daily Sign Language Screen" width="100%" /><br />
      <strong>Daily Sign Language (48 Signs)</strong><br />
      <sub>Looping step-by-step guide, 0.75x default speed &amp; optional AI mirror</sub>
    </td>
    <td align="center" width="50%">
      <img src="assets/showcase/preview-aac.png" alt="AAC Communication Board Screen" width="100%" /><br />
      <strong>Touch AAC Board (48 Cards)</strong><br />
      <sub>Core + Fringe cards with live sentence strip builder</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="assets/showcase/preview-mobile.png" alt="VANHMICO Mobile Responsive View" width="280" /><br />
  <sub><strong>Mobile Responsive (320px → 2560px)</strong> — Dedicated Shenhe vertical pastel wallpaper, single-column touch layout, zero horizontal overflow</sub>
</p>

---

## Core Modules

| Module | File | Content | Highlights |
| :--- | :--- | :---: | :--- |
| **Pronunciation Practice** | `pronunciation.html` | **60 exercises** | 3 acquisition levels, SVG mouth guide, front-camera Mirror Mode, `0.6x / 1.0x` speed, Listen · Record · Play back |
| **Daily Sign Language** | `sign-language.html` | **48 signs** | 4 everyday groups, Key Word Signing (KWS) looping steps, `0.5x / 0.75x / 1.0x` speed, live MediaPipe AI Hand Tracking |
| **Touch AAC Board** | `aac-board.html` | **48 cards** | 12 Core Vocabulary + 36 Fringe cards, `2 / 3 / 4`-column grid, sequential sentence playback, custom photo cards via IndexedDB |

<details>
<summary><strong>1. Pronunciation Practice — 60 Structured Exercises</strong></summary>

- **Level 1 — Single Sounds & Vowels (22):** early vowels (`A, O, Ô, Ơ, U, Ư, I, E, Ê`) → visible bilabials & nasals (`M, B, P, N`) → alveolars & velars (`T, Đ, TH, L, C/K, H`) → later-developing sounds (`CH, X/S, NH`).
- **Level 2 — Familiar Words (20):** high-frequency 1–2 syllable daily words prioritizing early tones before complex contour tones (`hỏi / ngã`).
- **Level 3 — Short Functional Phrases (18):** practical 2–3 word daily needs and polite social expressions.
- Articulatory placement cues (*Knowledge of Performance*), split-screen Mirror Mode, and in-memory `MediaRecorder` playback that automatically releases hardware on page exit.

</details>

<details>
<summary><strong>2. Daily Sign Language — 48 Essential Signs + On-Device AI</strong></summary>

- **4 balanced groups (12 signs each):** *Greetings & Basics*, *Eating & Daily Life*, *Emotions*, and *Health & Emergencies*.
- Designed around **Key Word Signing (KWS / Makaton)** — always pair the spoken word with the manual sign.
- **On-device MediaPipe HandLandmarker:** draws a 21-point hand skeleton directly over the mirrored `<canvas>`, tracks all 5 fingers (`Thumb · Index · Middle · Ring · Pinky`), and provides gentle pose-matching feedback (`0%–100%`) without harsh error alerts.
- Works offline as a regular guide & mirror; only requires internet on first activation to load the MediaPipe model.

</details>

<details>
<summary><strong>3. Touch AAC Board — 48 Core & Fringe Cards</strong></summary>

- **Core Vocabulary (12):** `Tôi, Bạn, Có, Không, Muốn, Cần, Thêm nữa, Dừng lại, Xong rồi, Giúp tôi, Đi, Xem`.
- **Fringe Vocabulary (36):** *Needs (10)* · *Emotions (10)* · *Health (8)* · *People (8)*.
- **Stable layout** supports *motor planning*, with color-coded pastel categories and a sticky **Sentence Strip Builder** (`[Tôi] + [Muốn] + [Uống nước]`).
- **Companion Mode (hold the lock icon for 3 seconds):** capture or upload real photos, auto-resize on `<canvas>`, save locally in **IndexedDB**, and delete custom cards with a friendly confirmation dialog.

</details>

---

## Architecture & Privacy

```mermaid
flowchart LR
    U["User Device (320px → 2560px)"] --> PWA["Multi-Page PWA Shell<br/>(HTML5 + CSS3 + ES6)"]
    PWA --> SW["Service Worker (sw.js)<br/>Offline Cache"]
    PWA --> LS["LocalStorage<br/>Settings & Translation Cache"]
    PWA --> IDB["IndexedDB<br/>Custom AAC Real-Photo Cards"]
    PWA --> DEV["On-Device APIs<br/>Web Speech · MediaRecorder · getUserMedia"]
    PWA --> AI["MediaPipe HandLandmarker<br/>Local WebAssembly / GPU"]
    PWA -. "Optional (Keyless, Cached)" .-> EXT["Free External APIs<br/>MyMemory Translate · Free Dictionary IPA"]
```

- **Strict per-page Content Security Policy (CSP):** MediaPipe origins are enabled *only* on `sign-language.html`.
- **Automatic resource cleanup:** active audio, microphone recordings, camera tracks, and hand-tracking loops are released on `pagehide`, `beforeunload`, and `visibilitychange`.
- **Zero-XSS DOM helpers:** dynamic content is rendered safely via `createElement` and `textContent`.

---

## Settings, Languages & Optional Free APIs

Hold the **lock icon (`Giữ 3s`)** in the top-right corner to unlock **Settings & Companion Mode**:

| Category | Options |
| :--- | :--- |
| **Languages** | Switch UI & speech synthesis between **Vietnamese (`vi`)**, **English (`en`)**, and **Japanese (`ja`)** |
| **Default Speeds** | Pronunciation (`0.6x / 1.0x`), Sign Language (`0.5x / 0.75x / 1.0x`), AAC Board (`0.75x / 1.0x`) |
| **Accessibility** | Font scale (`Normal / Large / Extra Large`), **High Contrast**, **Reduce Motion**, **Auto-speak on AAC tap** |
| **Theme Assets** | Toggle the **Shenhe pastel watercolor background** on/off, plus download the **Avatar (`1:1`)**, **Desktop (`16:9`)**, and **Mobile (`9:16`)** wallpapers |
| **Keyless Free APIs** | **MyMemory Translation API** (VI → EN / JA) & **Free Dictionary API** (English IPA & audio), cached locally for offline reuse |

---

## Evidence-Based Foundation

| Domain | Core Principle Applied | Reference |
| :--- | :--- | :--- |
| **Vietnamese Speech Acquisition** | Early vowels & visible bilabials (`/m, p, b/`) before complex fricatives; basic tones before contour tones; dialect respect. | Phạm & McLeod (2019), *JSLHR*; Crowe & McLeod (2020), *AJSLP* |
| **Principles of Motor Learning** | Distributed short sessions, `5–10s` wait time, and *Knowledge of Performance* articulatory cues. | ASHA Practice Portal — *Speech Sound Disorders* |
| **Key Word Signing** | Signing supports (never delays) spoken language and lowers communicative frustration via visual-auditory pairing. | Down Syndrome Education International (DSE); Makaton Charity |
| **Core + Fringe AAC** | High-frequency core words (~80% of daily communication), *Aided Language Stimulation*, and consistent grid motor planning. | Banajee et al. (2003), *AAC*; Beukelman & Light (2020); ASHA |

---

## Project Structure

```text
Vanhmico/
├── index.html                  # Home hub (3 large cards + Companion Settings)
├── pronunciation.html          # Module 1: Pronunciation Practice (60 lessons)
├── sign-language.html          # Module 2: Daily Sign Language (48 signs + AI)
├── aac-board.html              # Module 3: Touch AAC Board (48 cards + IndexedDB)
├── manifest.json & sw.js       # PWA installability & offline caching
├── .nojekyll                   # Clean static serving on GitHub Pages
├── css/                        # Design tokens, base layout & per-page stylesheets
├── js/
│   ├── shared/                 # Audio, mirror, recorder, hand-tracker, i18n, free APIs, storage
│   └── pages/                  # Page controllers & IndexedDB wrapper (aac-db.js)
├── data/                       # Structured JSON datasets with scientific notes
└── assets/
    ├── icons/                  # PWA icons & Shenhe avatar
    ├── images/                 # Shenhe desktop (16:9) & mobile (9:16) backgrounds
    ├── showcase/               # README banner & live screenshots (excluded from SW cache)
    └── media/                  # Drop-in folders for custom real-voice .mp3 / .mp4 / .webp
```

---

## Quick Start

Serve the repository over HTTP (required for `fetch`, Service Worker, camera, and microphone APIs — avoid opening via `file://`):

```bash
# Option 1: Node.js
npx serve .

# Option 2: Python
python -m http.server 8000
```

Or right-click `index.html` in VS Code and choose **Open with Live Server**.

<details>
<summary><strong>Adding custom real-voice audio, images, or videos</strong></summary>

1. Name each file using the exact lesson `id` (lowercase, ASCII, hyphen-separated — e.g. `uong-nuoc.mp3`).
2. Place it under `assets/media/`:
   - `pronunciation/audio/`, `pronunciation/images/`, `pronunciation/videos/`
   - `sign-language/videos/`, `sign-language/thumbnails/`
   - `aac-board/audio/`, `aac-board/images/`
3. Update the corresponding relative path (`audio`, `image`, or `video`) in `data/*.json`.

</details>

---

## Roadmap

- [x] Multi-page pure HTML/CSS/JS PWA with offline caching (`v1.0.0`)
- [x] 156 evidence-based items across Pronunciation, Sign Language & AAC
- [x] Real-time on-device AI hand tracking (MediaPipe HandLandmarker)
- [x] Multilingual support (`VI / EN / JA`), Accessibility Settings & Shenhe pastel theme
- [ ] Optional recorded native Vietnamese voice pack (`.mp3`)
- [ ] Temporal gesture recognition for dynamic two-step signs
- [ ] Export / import custom AAC board backups (JSON)

> [!IMPORTANT]
> **Clinical Disclaimer:** VANHMICO is a home practice and communication support tool. It does **not** replace medical diagnosis or therapy plans from licensed doctors or speech-language pathologists.

> [!NOTE]
> **Privacy Guarantee:** No user accounts, no tracking, no analytics, and no hardcoded secrets or API keys. Camera video, voice recordings, and custom AAC photos stay strictly on your device.

---

<div align="center">

<a href="https://vietanhnguyenkhac29-tech.github.io/Vanhmico/"><strong>Live Web App</strong></a> ·
<a href="https://github.com/vietanhnguyenkhac29-tech/Vanhmico/releases/tag/v1.0.0"><strong>Release v1.0.0</strong></a> ·
<a href="https://github.com/vietanhnguyenkhac29-tech/Vanhmico/issues"><strong>Report an Issue</strong></a>

<sub>Crafted with care for calm, accessible everyday communication.</sub>

</div>
