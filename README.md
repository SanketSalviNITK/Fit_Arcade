# FIT-ARCADE

[![Tests](https://github.com/SanketSalviNITK/Fit_Arcade/actions/workflows/ci.yml/badge.svg)](https://github.com/SanketSalviNITK/Fit_Arcade/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A browser-based, **markerless full-body motion-controlled fitness arcade**—with both **Webcam Exergame Mode** and **Keyboard Arcade Mode**. Your webcam turns 22 full-body movements (arm flaps, lat pull-downs, squats, jumps, continuous torso leans, punches, uppercuts, kicks, guard blocks, standing Superman thrusts) into controls for **9 arcade stages**, estimates heart rate from your forehead (rPPG), analyzes harmonic AUM breathing via microphone FFT, and adapts gameplay pace to your effort. **No console, no wearables, no install: just a browser.**

**Try it:** <https://sanketsalvinitk.github.io/Fit_Arcade/>

## Statement of need
Exergames help people stay active, but research and deployment are held back by special hardware (depth cameras, wearables, consoles) and by games that are tightly coupled to one sensor. FIT-ARCADE is an open, hardware-free platform for researchers, educators and developers who need to:

- run **full-body motion-controlled exercise sessions** on any laptop with a webcam (or test immediately in Keyboard Mode);
- **add or swap games** without touching pose-estimation code. Existing keyboard games become motion-controlled by declaring a key mapping (the *motion seam*);
- study **personalization & multimodal biofeedback**: the platform estimates effort from rep cadence plus camera-based heart rate (rPPG), adapts difficulty in a closed loop, and supports acoustic AUM breath analysis;
- **collect multimodal data** (pose, posture, heart-rate estimate, effort, game events) with an opt-in research logger.

## Features
- **9 Full-Body Arcade Stages** (7 × Phaser 3, 1 × Three.js 3D, 1 × Biofeedback Canvas) driven by **22 detected motions** with combat priority (`Guard > Uppercut > Cross-Punch > Jab`) and per-game `activeMoves` rep filtering:
  1. **Jetpack Flappy** — Arm flaps / overhead thrust, blaster punches & squat dives
  2. **Hoverboard Alley (3D)** — Continuous 3-lane torso-lean steering (with hysteresis) & bunny hops
  3. **Industrial Rope** — Lat pull-downs, high knees, curls & cable swings above toxic gas
  4. **Rooftop Runner** — Parkour jumps, squat slides, barrier smashes & boost orbs
  5. **Street Brawler** — 5-move combat HIIT (jabs, uppercuts, kicks, guard shield & squats)
  6. **Neon Wall Climber** — Hanging pipe climbs, wall-to-wall leaps & debris guard blocks
  7. **Cyber-Train Crawl** — Standing Superman Push-Up flying pose & low girder flattens
  8. **Mainframe Showdown (VEX-9)** — 3-phase full-body final boss fight
  9. **Resonance Sanctuary** — Webcam rPPG heart-rate recovery + 5× long harmonic AUM chants on a live 48-bar FFT power graph
- **Story Campaign Mode (*Operation: Cure Drive*):** 4-Act, 9-chapter narrative featuring **Arcane-style 2.5D voiced cutscenes** (with live **Arcane 2.5D ↔ 16-Bit Retro** toggle), **21 studio-mastered voiceover clips**, **9 Arcane → 16-Bit Reality Shift transition MP4 videos**, and **1–3★ chapter ratings**.
- **Interactive Nova Mission Briefings & Live Coach:** 14 looping Nova motion GIFs, interactive Exergame warm-up cards that light up green as you test each move on camera, and a real-time left-rail Live Coach.
- **Guided Full-Body Circuit Mode:** Warm-Up → HIIT → rPPG/AUM Cool-Down across 8 stages with configurable duration, rhythmic or random pacing, per-game Personal Bests, XP/streaks, and a shareable summary card.
- **Privacy-First Biofeedback & Research:** Local-only webcam/mic processing, pluggable rPPG (`green` / `POS` / `CHROM`) with motion gating, MET calorie & BMI calculator, split Music/Voice volume controls, PWA caching, and opt-in research logger (`tools/collector.mjs`).

## Privacy
All camera, microphone, and pose processing runs **locally in your browser**. No video or audio is uploaded. Profile, high scores, and Story Mode progress are stored in your browser's `localStorage`. The research logger is **off by default**: when enabled, it sends derived signals only to a collector endpoint that you run yourself (see [docs/research-logging.md](docs/research-logging.md)).

## Install and run
Requires [Node.js](https://nodejs.org/) ≥ 22 and a modern browser (Chrome, Edge or Firefox).

```bash
git clone https://github.com/SanketSalviNITK/Fit_Arcade.git
cd Fit_Arcade
npm install
npm run dev        # Vite dev server → open the printed URL
```
The webcam and microphone require **HTTPS or `localhost`**. Stand 5–8 ft back so your head, arms, and hips stay visible—or click **Keyboard Mode** to play immediately from a desk.

## Tests
```bash
npm test
```
The unit tests use Node's built-in test runner and require no camera. They cover `PoseDetector` full-body gestures & combat priority, `MotionBus` edge detection & `activeMoves` filtering, `MotionBridge` translation, `HeroSprites` atlas integrity, `AumAnalyzer` harmonic vs. interference classification, all three rPPG extractors, `EffortEstimator`, personalization, `StoryEngine` campaign/cutscene/transition assets, and `MissionBriefing` coach GIFs. CI runs them on every push.

## Usage examples
**Add your own game:** place it in `games/`, declare a motion→key map, and include the bridge. Your game code stays unchanged:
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

**Drive a game without a camera** (from the hub's browser console):
```js
launchMVP('games/rooftop-runner.html');
motionBus.debugFire('jump');
motionBus.debugFire('squat', 800);   // hold for 800 ms
```

**Compare rPPG extractors:** `rppgEstimator.setMethod('pos')` (or `'chrom'`, `'green'`).

**Record research data:** see [docs/research-logging.md](docs/research-logging.md).

## Architecture
```
webcam → PoseDetector (MediaPipe, 22 moves) → MotionBus ──postMessage──► MotionBridge (game iframe) → game
  │                                               │      ◄──── ready(moves) / score / victory ────
  ├→ RppgEstimator → EffortEstimator → DifficultyController ──control──► adaptive pace
  ├→ DataLogger (opt-in)
mic ──► AumAnalyzer (FFT harmonic purity) ──► Resonance Sanctuary cool-down
```

| Path | What |
|---|---|
| `index.html` | hub markup: welcome mode picker, Story Mode, Mission Briefings, calibration, HUD, summary |
| `games/*.html` | 9 standalone stages (7 Phaser 3, 1 Three.js 3D, 1 Biofeedback Canvas) |
| `assets/sprites/`, `assets/models/` | unified 26-action 16-bit Nova sheet, optimized stage sprites, and 3D `.glb` models |
| `assets/story/`, `assets/audio/`, `assets/video/` | Arcane 2.5D cutscene plates, 21 mastered voiceover MP3s, 9 Reality Shift transition MP4s |
| `assets/coach/moves/` | 14 looping Nova motion coach GIFs |
| `js/app.js`, `js/hub.js`, `js/circuit.js`, `js/summary.js`, `js/store.js` | hub UI, calibration wizard, launcher, 8-stage circuit, personal bests & share card |
| `js/story-data.js`, `js/story-engine.js`, `js/mission-briefing.js` | Story Campaign, dual Arcane/16-bit cutscene engine, TransitionPlayer, Mission Briefings & LiveCoach |
| `js/pose-detector.js`, `js/motion-bus.js`, `js/motion-bridge.js` | MediaPipe Pose wrapper, combat priority, `activeMoves` filtering & iframe seam |
| `js/rppg.js`, `js/aum-analyzer.js`, `js/effort.js`, `js/personalize.js` | heart rate, AUM FFT analyzer, effort, adaptive difficulty |
| `js/data-logger.js`, `tools/` | opt-in research logging & reproducible asset build pipelines |
| `tests/` | automated Node unit tests |
| `docs/`, `joss/`, `papers/` | guides, JOSS draft, and conference/journal manuscripts |

## Deploy
The site is static (with `manifest.webmanifest` + `sw.js` PWA caching) and deploys to **GitHub Pages** via `.github/workflows/deploy.yml` on every push to `main`. Any static host with HTTPS also works.

## Contributing and support
See [CONTRIBUTING.md](CONTRIBUTING.md). Report bugs and ask questions via [GitHub issues](https://github.com/SanketSalviNITK/Fit_Arcade/issues).

## Citing
If you use FIT-ARCADE in research, please cite it. The metadata is in [CITATION.cff](CITATION.cff).

## License
[MIT](LICENSE) © 2026 Sanket Salvi
