<div align="center">

# 🕹️ FIT-ARCADE

**Turn any webcam into a 9-game 16-bit full-body fitness arcade — with contactless heart-rate sensing, voiced Arcane 2.5D story cutscenes, and a 21-day habit engine. Zero hardware. Zero install. 100% on-device.**

[![Play Live](https://img.shields.io/badge/%E2%96%B6%20PLAY%20LIVE%20%C2%B7%20fitarcade.onlysanket.in-FFB800?style=for-the-badge&logo=googlechrome&logoColor=0b0e14)](https://fitarcade.onlysanket.in)
[![GitHub Stars](https://img.shields.io/github/stars/SanketSalviNITK/Fit_Arcade?style=for-the-badge&color=00e5ff)](https://github.com/SanketSalviNITK/Fit_Arcade/stargazers)
[![Tests](https://github.com/SanketSalviNITK/Fit_Arcade/actions/workflows/ci.yml/badge.svg)](https://github.com/SanketSalviNITK/Fit_Arcade/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-22e58b.svg)](LICENSE)

<br/>

<a href="https://fitarcade.onlysanket.in">
  <img src="docs/media/readme-hero.gif" alt="FIT-ARCADE Gameplay, Arcane 2.5D Story Cutscenes, 21-Day Omega Protocol & Workout Analytics" width="800" />
</a>

**Play now:** <https://fitarcade.onlysanket.in> *(mirror: <https://sanketsalvinitk.github.io/Fit_Arcade/>)*

*Stand in front of your webcam for full-body motion control (22 moves) + contactless forehead heart rate (rPPG), or switch to **Keyboard Mode** at your desk in one click.*

</div>

---

## Visual Tour

| Welcome Mode Gate & 40s Preview | 21-Day Omega Protocol & VEX-9 Shield |
| :---: | :---: |
| ![Welcome Hero Gate](docs/media/shot-welcome.jpg) | ![21-Day Omega Protocol Banner](docs/media/shot-omega.jpg) |
| **3-Week Habit Expedition Map** | **Arcane 2.5D Voiced Cutscenes** |
| ![21-Day Expedition Map](docs/media/shot-expedition.jpg) | ![Arcane 2.5D Daily Transmission](docs/media/shot-cutscene.jpg) |
| **Nova Coach Body Moves & rPPG Guide** | **Workout Analytics, Trends & Muscle Ring** |
| ![Nova Coach Body Moves](docs/media/shot-guide-moves.jpg) | ![Workout Analytics Dashboard](docs/media/shot-analytics.jpg) |

---

## Why FIT-ARCADE? (Statement of Need)
Exergames help people stay active, but research and everyday adoption are held back by dedicated hardware (depth cameras, consoles, wearables) and games tightly coupled to a single sensor. **FIT-ARCADE** is an open, hardware-free browser platform for players, educators, and researchers who need to:

- run **full-body motion-controlled exercise sessions** on any laptop with a webcam (or play immediately in **Keyboard Mode**);
- **add or swap games** without touching pose-estimation code — any HTML5 keyboard game becomes motion-controlled by declaring a tiny `window.MOTION_MAP` (*the motion seam*);
- study **closed-loop biofeedback & habit retention**: combines MediaPipe pose tracking, contactless webcam heart rate (**rPPG**), acoustic **AUM** breath FFT analysis, adaptive difficulty, and a **21-Day Habit Protocol**;
- **collect multimodal research telemetry** (pose, posture, HR estimate, effort, game events) via an opt-in logger or zero-server Google Sheets backend.

---

## Key Features

### 🎮 9 Full-Body Arcade Stages (22 Detected Motions)
Driven by **MediaPipe Tasks Vision `PoseLandmarker`** (GPU delegate with automatic CPU/legacy fallback, live `Lite / Full / Heavy` model selector in Settings, metric 3D `worldLandmarks`, and `numPoses: 2` foreground-player lock) with combat priority (`Guard > Uppercut > Cross-Punch > Jab`) and per-game `activeMoves` rep filtering:

1. **Jetpack Flappy** — Arm flaps / overhead thrust, blaster punches & squat dives
2. **Hoverboard Alley (3D Three.js)** — Continuous 3-lane torso-lean steering (with hysteresis) & bunny hops
3. **Industrial Rope** — Lat pull-downs, high knees, curls & cable swings above toxic gas
4. **Rooftop Runner** — Parkour jumps, squat slides, barrier smashes & boost orbs
5. **Street Brawler** — 5-move combat HIIT (jabs, uppercuts, kicks, guard shield & squats)
6. **Neon Wall Climber** — Hanging pipe climbs, wall-to-wall leaps & debris guard blocks
7. **Cyber-Train Crawl** — Standing Superman Push-Up flying pose & low girder flattens
8. **Mainframe Showdown (VEX-9 Boss)** — 3-phase full-body final boss fight
9. **Resonance Sanctuary (Cool-Down)** — Webcam rPPG heart-rate recovery + 5× long harmonic **AUM** chants on a live 48-bar FFT power graph

### 🔥 4 Ways to Play
- **21-Day Omega Protocol (Habit Engine):** 21 daily 5–7 min episodic missions across 3 weeks (*Cure Hunt → Citadel Breach → Orbital Countdown*) that shatter **VEX-9 Omega's 21-layer Quantum Shield**, with boss checkpoints on Days 7, 14 & 21, forgiving **Cryo-Shield** rest-day protection, and **Veteran Express Mode**.
- **Story Campaign Mode (*Operation: Cure Drive*):** 4-Act, 9-chapter voiced narrative featuring **Arcane-style 2.5D cutscenes** (with live **Arcane 2.5D ↔ 16-Bit Retro** toggle), **21 studio-mastered voiceover clips**, **9 Arcane → 16-Bit Reality Shift MP4 transitions**, and **1–3★ chapter ratings**.
- **Guided Circuits & Custom Presets:** 5 ready presets (*Full-Body*, *Upper HIIT*, *Legs & Cardio*, *Seated Desk Reset*, *Zen Flow*) plus a 9-stage custom checkbox picker and shareable summary cards.
- **Free Play + Engagement Suite:** Rotating Daily Challenges, 12 unlockable Trophy Badges with live arcade toasts, Workout Analytics modal (`REPS / KCAL / AVG HR` SVG trends + 6-zone Muscle Coverage donut + CSV/JSON export), and per-game Personal Bests.

### 🧭 Newcomer Onboarding, Creator Studio, Hands-Free Feedback & Cloud Sync
- **Built-in Field Guide & Spotlight Tour:** Visual Welcome Gate with 40s preview trailer, 4-tab **`? GUIDE`** (including 8 looping Nova coach GIFs), and an automatic first-visit 4-step Hub Spotlight Tour.
- **Nova Coach Mission Briefings:** 14 looping Nova GIFs with interactive warm-up cards that check green as you test each move on camera.
- **In-App Creator Studio & Community Games:** 4-tab workbench (`Sprite & Theme Kit`, `Submit & Motion Map`, `My Submissions & Analytics`, `Admin & Study A`) with a themed Phaser 3 starter generator, live client-side security scanner (`npm run verify:games`), sandboxed `<iframe sandbox="allow-scripts">` + `connect-src 'none'` community game runner, per-game play/rating analytics, and CSV exports.
- **Zero-Touch Hands-Free Post-Game Feedback:** Rate any stage 1–5★ right on the Workout Summary screen without touching the laptop — either via **Acoustic Claps** (1–5 claps, auto-submits after a 2.2 s quiet pause) or **Body Gestures** (`Lean / Punch L/R` to adjust stars, `Arms Overhead / Jump` to confirm).
- **Sign Up / Log In, Admin Cohort Overview & Global Leaderboard:** Optional zero-server **Google Sheets + Apps Script** backend ([docs/google-sheets-backend.md](docs/google-sheets-backend.md)) with Web Crypto PBKDF2-SHA-256 auth (random 16-byte per-user salt, 100,000 iterations), offline retry queue, cross-device profile sync, Global Arcade Leaderboard, and an Admin Overview dashboard filtering developers and study cohorts.

---

## Privacy
All camera, microphone, and pose processing runs **100% locally in your browser**. No video or audio is ever uploaded. Progress, high scores, and 21-Day streaks are stored in `localStorage` (with optional opt-in sync to your own Google Sheet or local research collector — see [docs/research-logging.md](docs/research-logging.md)).

---

## Install & Run Locally
Requires [Node.js](https://nodejs.org/) ≥ 22 and a modern browser (Chrome, Edge, or Firefox).

```bash
git clone https://github.com/SanketSalviNITK/Fit_Arcade.git
cd Fit_Arcade
npm install
npm run dev        # Vite dev server → open the printed URL
```
Webcam & microphone require **HTTPS or `localhost`**. Stand 5–8 ft back so your head, arms, and hips stay visible — or click **Keyboard Mode** to play immediately from a desk.

---

## Automated Tests & Security Gate
```bash
npm test
npm run verify:games
```
Runs **90 automated unit tests** across 20 test files via Node's built-in test runner (no camera required), covering `GamesRegistry`, `PoseDetector` (`PoseLandmarker` GPU→CPU fallback, 2-pose foreground lock, metric 3D `worldLandmarks`, combat priority), `MotionBus`, `MotionBridge`, `HeroSprites`, `AumAnalyzer`, `StudyLogger`, `CreatorStudio`, `HandsFreeFeedback` (`ClapCounter` & `GestureRatingController`), community security verification, all 3 `rPPG` extractors (`green` / `POS` / `CHROM`), `EffortEstimator`, personalization, `StoryEngine`, `MissionBriefing`, `Engagement`, `AuthProfile` (PBKDF2-SHA-256), `SheetsBackend`, `OmegaProtocol`, and `Onboarding`. `npm run verify:games` validates all shipped stages and `_template.html` against the compatibility and security gate. Both run in CI on every push.

---

## Usage Examples
**Add your own game:** drop an HTML5 game into `games/`, declare a motion→key map, and include `motion-bridge.js` — zero changes to your game code:
```html
<script>
  window.MOTION_MAP = {
    jump:  { type: 'tap',  code: 'Space',     keyCode: 32 },
    squat: { type: 'hold', code: 'ArrowDown', keyCode: 40, state: 'isSquatting' }
  };
</script>
<script src="../js/motion-bridge.js"></script>
```
Full guide: [docs/adding-a-game.md](docs/adding-a-game.md).

**Drive any game from the browser console without a camera:**
```js
launchMVP('games/rooftop-runner.html');
motionBus.debugFire('jump');
motionBus.debugFire('squat', 800);   // hold for 800 ms
```

**Compare contactless rPPG extractors:** `rppgEstimator.setMethod('pos')` (or `'chrom'`, `'green'`).

---

## Architecture
```
webcam → PoseDetector (MediaPipe, 22 moves) → MotionBus ──postMessage──► MotionBridge (game iframe) → game
  │                                               │      ◄──── ready(moves) / score / victory ────
  ├→ RppgEstimator → EffortEstimator → DifficultyController ──control──► adaptive pace
  ├→ DataLogger (opt-in) / SheetsBackend (zero-server Google Sheets sync)
mic ──► AumAnalyzer (FFT harmonic purity) ──► Resonance Sanctuary cool-down
```

| Path | What |
|---|---|
| `index.html` | hub markup: visual Welcome Gate, `? GUIDE`, Spotlight Tour, 21-Day Omega Protocol, Story Mode, Analytics, Auth |
| `games/*.html` | 9 standalone stages (7 Phaser 3, 1 Three.js 3D, 1 Biofeedback Canvas) |
| `assets/sprites/`, `assets/models/` | unified 26-action 16-bit Nova sheet, optimized stage sprites, and 3D `.glb` models |
| `assets/story/`, `assets/audio/`, `assets/video/` | Arcane 2.5D plates, 21 mastered voiceover MP3s, 9 Reality Shift MP4s, 40s showcase trailer |
| `assets/coach/moves/` | 14 looping Nova motion coach GIFs |
| `js/games-registry.js` | single game registry driving the hub grid, HUD controls, music, circuits, and muscle coverage |
| `js/omega-protocol.js`, `js/onboarding.js` | 21-Day Habit Engine, VEX-9 Shield, Cryo-Shields, Field Guide & 4-Step Hub Spotlight Tour |
| `js/engagement.js`, `js/auth-profile.js`, `js/sheets-backend.js` | Daily Challenges, 12 Trophies, Analytics SVG charts, PBKDF2-SHA-256 auth & Google Sheets sync |
| `js/creator-studio.js`, `js/creator-studio-ui.js`, `js/handsfree-feedback.js` | In-app Creator Studio, sandboxed community runner, Admin cohort dashboard & clap/gesture post-game feedback |
| `js/story-data.js`, `js/story-engine.js`, `js/mission-briefing.js` | Story Campaign, dual Arcane/16-bit cutscene engine, TransitionPlayer, Mission Briefings & LiveCoach |
| `js/pose-detector.js`, `js/motion-bus.js`, `js/motion-bridge.js` | MediaPipe Pose wrapper, combat priority, `activeMoves` filtering & origin-checked iframe seam |
| `js/rppg.js`, `js/aum-analyzer.js`, `js/effort.js`, `js/personalize.js`, `js/study-logger.js` | contactless heart rate, AUM FFT analyzer, effort, adaptive difficulty & optional Sanctuary study logger |
| `tools/`, `scripts/`, `tests/`, `docs/` | Apps Script backend (`Code.gs`), seam latency probe (`seam-latency.html`), security verifier (`verify-community-game.mjs`), 90 unit tests & guides |

## Deploy
The app is static (with `manifest.webmanifest` + `sw.js` PWA caching) and deploys automatically to **GitHub Pages** via `.github/workflows/deploy.yml` on every push to `main`.

## Contributing, Citing & Support
- Contributions welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) or open a [GitHub issue](https://github.com/SanketSalviNITK/Fit_Arcade/issues).
- If you use FIT-ARCADE in research, please cite [CITATION.cff](CITATION.cff).
- **Enjoying FIT-ARCADE?** Leave a **⭐ Star** on GitHub to help others discover hardware-free exergaming!

## License
[MIT](LICENSE) © 2026 Sanket Salvi
