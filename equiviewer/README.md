# EquiViewer — portfolio demo

This folder is a **database-free, proof-of-concept build** of EquiViewer,
copied from the full app in the `phasethru` repo (branch
`accessibility-visual-and-voice`) and served as part of codea11y.dev at
`/equiviewer/`.

What's different from the full app:

- **No server.** Built with `output: "export"` (see `next.config.js`); no API
  routes, no middleware, no Supabase, no sign-in.
- **Saving** is automatic, to the visitor's own browser (`lib/demoData.js`),
  with JSON import/export and SSML/DAPT export for moving tracks around.
- **Sample tracks** ship in `public/samples/<videoId>.json` and load when a
  visitor has nothing of their own for that video. The bundled one for the
  default video is a placeholder "timing demo", not a real description. To
  replace it, write a track in the AD Editor, choose **Download track (JSON)**
  and paste the array into `adSets[0].ads`.
- **Left out:** community library, voting, flagging, suggestions, YouTube
  search (needs a server-side proxy), the embed-code dialog, analytics upload.

Build: the site's root `npm run build` builds this app and copies
`equiviewer/out` to `dist/equiviewer`. On its own: `npm run dev` here serves
it at `http://localhost:3000/equiviewer/`.

---

**[View on GitHub](https://github.com/danielwestfall/equiviewer)** | **[Launch App](https://equiviewer.app)**

⚖️ Legal & Intellectual Property Notice
EquiViewer is Proprietary Software.
The Asynchronous Handshake Synchronization Engine and Spatial Remediation Layer described in this repository are Patent Pending.

This repository is provided for viewing and evaluation purposes only. No license is granted for the use, modification, or distribution of this code.

An accessible web-based Video Player built for adding programmatic Audio Descriptions (AD), structuring interactive DIY Guides, or providing a streamlined hands-free voice-controlled Player experience.

Built on **React 18**, **Next.js 15**, **Supabase**, the **YouTube IFrame API**, and a custom **MUI v5 dual-mode theme** built from the shared codea11y.dev design tokens.

## 🎯 Project Philosophy

EquiViewer aims to bridge the gap in 3rd party hosted media accessibility by empowering creators and users to inject custom audio contexts into existing YouTube videos without needing complex video editing software. Whether you are generating WCAG-compliant Audio Descriptions for users who are visually impaired, or breaking down complex DIY videos into loopable, voice-controllable segments for a hands-free experience, EquiViewer provides the tools in one unified interface.

Through its **community-driven database**, users can permanently save, share, discover, and vote on accessibility layers created by others for most YouTube videos. Due to owner permissions, some videos may not be available for use with EquiViewer. If you encounter a video that is not available, please contact the video owner and request that they enable embedding for their videos.

---

## ✨ Core Features

EquiViewer operates in several distinct Application Modes, toggleable via the main interface:

### 1. 🎙️ Audio Description (AD) Editor Mode

- **Author Descriptions**: Pause the video at any timestamp and author a custom string of text.
- **Text-To-Speech Integration**: Utilizing the native Web Speech API, EquiViewer will automatically read your descriptions at the designated timestamps.
- **Customizable Voices & Speed**: Select from diverse system voices and adjust the reading rate per AD.
- **Standard or Extended AD**: Choose whether the video should **Pause** entirely while the TTS reads the AD, or **Duck** (lower volume) to let the audio mix in real-time.
- **Community Voting**: Upvote or downvote ADs to surface the best community descriptions.

### 2. 🛠️ DIY Loop Editor

- **Segment Looping**: Define explicit "Steps" for a project (e.g., Step 1: 00:30 - 01:15).
- **Auto-Looping**: The video will naturally loop within this timeframe until you are ready to move on.
- **Contextual Aids**: Add optional ADs that play continuously during the loop to clarify visual instructions that the creator missed or to add your own context.

### 3. ▶️ Playback Modes (AD Player & DIY Player)

- **Immersive Viewing**: A clean, full-width UI focused entirely on the content. The standalone `/watch` route functions as a pure, distraction-free player.
- **Visual Closed Captions (CC)**: While TTS is speaking an AD, the text can be displayed over the video for visual tracking. Users can toggle this "Show CC" feature on or off globally.
- **Hands-Free Voice Control (DIY Player)**: Designed for users who have their hands tied (e.g., during woodworking or cooking). Users can utilize Voice Recognition under DIY mode.
  - **Customizable Commands**: Users can fully customize their Voice Commands (e.g. mapping "next step" to "continue" or "advance"). Settings are persisted locally via `localStorage` and can be exported/imported as standard `.json` backup files. 
  - **Multi-Lingual Processing**: Configure Voice Recognition to operate natively across dozens of dialects (Spanish, French, Japanese, etc.).

### 5. 🌙 Dark / Light Mode

- **System-aware default**: Automatically matches the OS `prefers-color-scheme` on first visit.
- **Persistent toggle**: A moon/sun icon button in the Footer and the `SiteHeader` on static pages lets users flip between the codea11y **dark** and **light** themes at any time. The preference is saved to `localStorage` and applied instantly without a page reload.
- Both themes use the shared codea11y.dev tokens (the same palette as codea11y.dev and Tracking WCAG), with every text colour measured at WCAG 2.2 AA or better.

### 6. 🔗 Embeddable Iframes

- Generate HTML `<iframe>` codes using the internal Embed Dialog to place either the **AD Player** or **DIY Player** onto your distinct blog or website.
- Embeds are strictly locked into "read-only" presentation mode, keeping your audience focused.
- Users interacting with your embed can smoothly jump into the fully-featured EquiViewer ecosystem via a convenient "Edit on EquiViewer" portal button directly on the embed timeline if they wish to contribute!

### 6. 🔍 YouTube Search Integration & Fallbacks

- Easily load videos via URL or Video ID.
- Advanced Error Handling catches videos that restrict embedding (Error 150/101) and automatically searches YouTube via an API backend to provide clickable, alternative variations of that exact video.

---

## 🚀 Quickstart Guide

To run EquiViewer locally in your development environment:

### 1. Clone the repository

```bash
git clone https://github.com/danielwestfall/equiviewer.git
cd equiviewer
```

### 2. Install Dependencies

Requires Node.js 18+.

```bash
npm install
```

### 3. Configure Supabase (Database & Auth)

EquiViewer uses Supabase for storing community data and managing user profiles.

1. Copy the example environment file:
   ```bash
   cp .env.local.example .env.local
   ```
2. Create a free project at [Supabase](https://supabase.com/).
3. Run the SQL schema found in `supabase/migration.sql` in your Supabase SQL Editor.
4. Add your **Project URL** and **anon public key** to `.env.local`.
5. **Set Up Authentication:**
   - In Supabase, go to **Authentication** -> **Providers** -> **Email**.
   - Ensure **"Enable Email provider"** is toggled ON to allow Magic Links.
   - Go to **Authentication** -> **URL Configuration**.
   - Under **Redirect URLs**, add `http://localhost:3000/*` (or your specific local port) and your production Vercel URL.

### 4. Start the Development Server

```bash
npm run dev
```

Navigate to `http://localhost:3000` (or `3001` if requested) — you will be redirected automatically to `/video`.

---

## 🏗️ Architecture & Contributing

This project uses **Next.js** within the `/pages` directory structure. Open-source contributions are highly welcome!

### Core Technologies

- `next` 15, `react` 18: Core framework and UI library.
- `@supabase/supabase-js`: Backend database client for saving and discovering community accessibility metadata.
- `react-youtube`: Manages the YouTube IFrame API.
- `@mui/material` & `@mui/icons-material`: Provides the accessible, responsive MUI v5 UI framework.
- `youtube-sr`: Server-side YouTube search (bypasses CORS).
- `window.speechSynthesis` / `window.SpeechRecognition`: Core native APIs powering TTS and Voice Control.

### File Structure

```
middleware.js       — Server-side beta gatekeeper (BETA_TOKEN via HTTP-only cookie)
lib/
  codea11yTokens.js           — shared codea11y design tokens (JS mirror)
  codea11yTheme.js            — MUI v5 light + dark themes built from those tokens
pages/
  video.js          — Central app container: timeline UI, rendering logic
  watch.js          — Standalone generic viewer layout for pure playback
  about.js          — Redesigned editorial About page with feature grid + creator card
  help.js           — Redesigned Help/Guide page with icon accordions + voice command table
  index.js          — Redirects to /video
  api/
    search.js       — YouTube search proxy (bypasses CORS)
    db/             — Supabase API routes for saving/fetching ADs and DIY rules
components/
  SiteHeader.js     — Sticky AppBar for static pages; wordmark, nav, theme toggle
  AdTimeline.js     — Renders the saved audio description list
  DiyTimeline.js    — Renders the map of DIY loop steps
  Footer.js         — Global footer with codea11y.dev logo + dark/light mode toggle
  SearchDialog.js   — YouTube search dialog UI
  EmbedDialog.js    — Embed generator strictly scoped to playback modes
  VisualRemediationLayer.js — SVG spotlight overlay with configurable aspect ratio & unique IDs
  DiagnosticsDashboard.js   — Real-time NSF benchmarking dashboard
  diagnostics/
    DiagnosticsStatCard.js  — Single stat tile
    DiagnosticsEventLog.js  — Scrollable handshake event log
    DiagnosticsSparkline.js — SVG micro-chart of recent latencies
  VoiceSettingsDialog.js — Configuration panel for localized voice commands
  LoginDialog.js    — Email Magic Link login Modal
hooks/
  usePlaybackEngine.js — Core synchronization engine with dual-branch dispatch,
                        watchdog timer, and state-machine transition guards
  useAudioDucking.js   — Web Audio API notch-filter ducking (Patent 2.2)
  useTTS.js            — Web Speech Synthesis wrapper
  useVoiceRecognition.js — Web Speech Recognition interceptor for real-time commands
lib/
  supabase.js       — Supabase singleton client and anonymous session tracking
  diagnostics.js    — High-resolution performance instrumentation (capped histories,
                      graduated stress test, Blob-based export)
  utils.js          — Helpers including multi-sample latency calibration
  analyticsBatcher.js — Headless analytics batcher with sendBeacon flush
supabase/
  migration.sql     — Database structure, indexes, and Row-Level Security (RLS) policies
styles/
  globals.css       — Global styles, Material Design CSS tokens (split by [data-theme]),
                      YouTube player sizing, and final harmonization overrides
```

### Accessibility (WCAG 2.2 AA)

We strive to maintain high accessibility standards. The application includes strict ARIA labels for screen readers and adheres to AA contrast ratios (4.5:1) for warnings/unsaved state indicators.

### Engine Hardening & Reliability

The synchronization engine includes several hardening measures:

- **Watchdog Timer**: If the browser's `SpeechSynthesis.onend` event fails to fire (a known browser bug), a timeout-based watchdog automatically force-recovers playback after an estimated-duration-based deadline, preventing the video from freezing indefinitely.
- **State Machine Guards**: A `VALID_TRANSITIONS` table validates every `ENGINE_PHASE` transition. Invalid transitions are logged as warnings for diagnostics without blocking execution.
- **Closed-Loop Cue Pre-Roll**: Cue timing is not estimated, it is measured. A per-voice integral controller corrects pre-roll from observed onset error, gated so that queued utterances, throttled timers and unobservable Branch B cues cannot teach it anything false. `calibrateSystemLatency()` is retained as a documented no-op; the open-loop estimate it produced was measurably worse than the closed loop that replaced it.
- **Self-Calibrating Duration Model**: Speech duration is affine in character count, not proportional to it. The engine fits `a + b×chars` per voice and per rate from its own playback telemetry, falling back to measured defaults until a bucket has enough data.
- **Measured, Not Assumed, Timing**: The media clock's resolution and the browser's timer throttling are both probed at runtime rather than taken from documentation, so the engine behaves correctly on platforms whose rules differ from the one it was developed on.
- **Capped Diagnostic Histories**: All diagnostic history arrays (handshake, anchor precision, CORS fallback) are capped at 500 entries to prevent unbounded memory growth during long sessions.
- **Graduated Stress Testing**: The CPU stress test accepts a `targetLoad` parameter (0–1) for controlled main-thread contention, with `worker.onerror` recovery.
- **Server-Side Mode Validation**: The `save-ads` API endpoint validates AD modes against a strict allowlist (`pause`, `duck`, `fluid`).
- **Server-Side Beta Gatekeeper**: A `middleware.js` file validates beta access via an HTTP-only cookie, replacing the previous client-side token check.

### Sync Testing

Synchronisation is measured, not eyeballed. [`docs/SYNC-TESTING.md`](docs/SYNC-TESTING.md)
covers how to run a measurement session, how to read the `evSync()` output, what
is expected to differ on other browsers and operating systems, and the current
list of known issues. The fixture sets themselves are documented in
[`test-fixtures/README.md`](test-fixtures/README.md).

---

_Created by [danielwestfall]_
