# FIT-ARCADE

[![Tests](https://github.com/SanketSalviNITK/Fit_Arcade/actions/workflows/ci.yml/badge.svg)](https://github.com/SanketSalviNITK/Fit_Arcade/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A browser-based, **markerless motion-controlled fitness arcade**. Your webcam turns real
movements (jump, squat, punch, lean, push-up, arm-raise) into controls for seven arcade
games. It also estimates your heart rate from the same camera (rPPG) and adapts each
game's pace to your effort. **No console, no wearables, no install: just a browser and a camera.**

**Try it:** <https://sanketsalvinitk.github.io/Fit_Arcade/>

## Statement of need
Exergames help people stay active, but research and deployment are held back by special
hardware (depth cameras, wearables, consoles) and by games that are tightly coupled to one
sensor. FIT-ARCADE is an open, hardware-free platform for researchers, educators and
developers who need to:

- run **motion-controlled exercise sessions** on any laptop with a webcam;
- **add or swap games** without touching pose-estimation code. Existing keyboard games
  become motion-controlled by declaring a key mapping (the *motion seam*);
- study **personalization**: the platform estimates effort from rep cadence plus
  camera-based heart rate and adapts difficulty in a closed loop;
- **collect multimodal data** (pose, posture, heart-rate estimate, effort, game events) with
  an opt-in research logger.

## Features
- 7 games (6 × Phaser 3, 1 × Three.js) driven by 20 detected motions
- Guided full-body calibration and an animated pose coach
- Workout circuit (warm-up → HIIT → cool-down) with a configurable duration and a
  rhythmic or random pacing mode
- Camera heart rate (rPPG) with a pluggable extractor (green / POS / CHROM) and motion gating
- Effort model and adaptive difficulty personalized by age, resting HR and fitness level
- MET-based calorie estimate; optional height/weight → BMI
- Opt-in research data logger and a zero-dependency collector (`tools/collector.mjs`)

## Privacy
All camera and pose processing runs **in your browser**. No video or images are uploaded.
Profile and progress are stored in your browser's `localStorage`. The research logger is
**off by default**: when enabled, it sends derived signals (not video) only to a collector
endpoint that you run yourself (see [docs/research-logging.md](docs/research-logging.md)).

## Install and run
Requires [Node.js](https://nodejs.org/) ≥ 22 and a modern browser (Chrome, Edge or Firefox).

```bash
git clone https://github.com/SanketSalviNITK/Fit_Arcade.git
cd Fit_Arcade
npm install
npm run dev        # Vite dev server → open the printed URL
```
The webcam requires **HTTPS or `localhost`** (a browser security rule). Stand far enough
from the camera that your full body is visible.

## Tests
```bash
npm test
```
The unit tests use Node's built-in test runner and need no camera. They cover pose→event edge
detection and rep counting (`MotionBus`), pose→keyboard translation and message validation
(`MotionBridge`), heart-rate recovery and motion gating on synthetic signals for all three
rPPG extractors, the effort model, and the personalization and adaptive-difficulty logic.
CI runs them on every push.

## Usage examples
**Add your own game:** place it in `games/`, declare a motion→key map, and include the bridge. Your game code
stays unchanged:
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
webcam → PoseDetector (MediaPipe) → MotionBus ──postMessage──► MotionBridge (game iframe) → KeyboardEvent → game
                        │                  ◄──── score / game-over ────
                        ├→ RppgEstimator → EffortEstimator → DifficultyController ──control──► game pace
                        └→ DataLogger (opt-in)
```

| Path | What |
|---|---|
| `index.html` | hub markup: onboarding, calibration, HUD, summary |
| `games/*.html` | 7 standalone games (6 Phaser 3 + 1 Three.js, loaded in iframes) |
| `assets/sprites/`, `assets/models/` | 2D game sprites (grouped per game) and 3D `.glb` models |
| `js/app.js`, `js/hub.js`, `js/circuit.js`, `js/summary.js` | hub UI, calibration, game launcher, workout circuit, progression/share card |
| `js/pose-detector.js` | MediaPipe Pose wrapper + posture classifier |
| `js/motion-bus.js`, `js/motion-bridge.js` | the motion seam (hub side / game side) |
| `js/rppg.js`, `js/effort.js`, `js/personalize.js` | heart rate, effort, adaptive difficulty |
| `js/data-logger.js`, `tools/collector.mjs` | opt-in research logging |
| `tests/` | unit tests |
| `docs/`, `joss/`, `papers/` | guides, JOSS draft, and conference/journal manuscripts |

## Deploy
The site is static and deploys to **GitHub Pages** via `.github/workflows/deploy.yml` on
every push to `main`. Any static host with HTTPS also works.

## Contributing and support
See [CONTRIBUTING.md](CONTRIBUTING.md). Report bugs and ask questions via
[GitHub issues](https://github.com/SanketSalviNITK/Fit_Arcade/issues).

## Citing
If you use FIT-ARCADE in research, please cite it. The metadata is in [CITATION.cff](CITATION.cff).

## License
[MIT](LICENSE) © 2026 Sanket Salvi
