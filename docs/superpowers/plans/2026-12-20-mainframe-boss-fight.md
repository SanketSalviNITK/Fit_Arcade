# Mainframe Boss Fight (Game #8) Implementation Plan

> **For agentic workers:** Execute task-by-task cleanly with TDD for bridge/unit helpers and live Playwright visual + E2E verification for the Phaser 3 game.

**Goal:** Build FIT-ARCADE's 8th game (`games/mainframe-boss.html`) — a 3-phase 16-bit arena showdown against the rogue AI core **VEX-9** using Nova's full 6-move counter kit (`Jump`, `Squat`, `Guard Reflect`, `Punch Deflect`, `Uppercut Break`, `Arms Up Cure Surge`), wired into the Hub, Audio, and `MotionBridge`.

**Architecture:** Self-contained Phaser 3.55.2 scene matching the existing 7 games (`MOTION_MAP` + `motion-bridge.js` + `coach.js` + `hero-sprites.js`), backed by handcrafted 16-bit pixel-art assets generated via Python (`tools/build_boss_sprites.py`) and an additive `MotionBridge.reportVictory()` upward event for future Story Mode integration.

**Tech Stack:** Phaser 3.55.2, Vanilla JS, Web Audio API (`js/game-audio.js`), Node `node:test`, Python (Pillow + NumPy), Playwright headless Chrome verification.

**Spec:** `docs/superpowers/specs/2026-12-20-mainframe-boss-fight-design.md`

## Global Constraints
- `800×600` (`4:3`) `pixelArt: true` Phaser canvas, matching all other 2D games.
- Works seamlessly in both **Exergame (Camera)** and **Keyboard (Arcade)** modes with direct `keydown` listeners so fast taps never drop.
- All attacks telegraphed `~1.0–1.2 s` ahead with clear visual lane markers + `Coach.cue(...)`.
- Getting hit reduces score/combo and triggers hurt blink — never forces an abrupt game-over mid-workout; defeating VEX-9 (`0 HP`) triggers the Victory celebration and emits `MotionBridge.reportVictory`.
- All existing 36 unit tests must stay passing (`npm test`).

## Review Focus
- Fast synthetic/motion key taps (`Space`, `F`, `ArrowRight`, `E`, `Q`, `ArrowUp`) must register reliably via `keydown` listeners rather than only `JustDown`.
- Pause/resume (`MotionBridge`) must cleanly freeze boss attacks, timers, and animations without leaving stuck telegraphs or stuck held keys.
- Holding `Squat` (`ArrowDown`) or `Guard` (`KeyG`) must work via both keyboard and `window.poseDetector.posture` shim.
- Boss phase transitions (`200 HP` and `100 HP`) must trigger guaranteed **Cure Upload (`↑`)** staggers and never skip directly from Phase 1 to Victory without visual clarity.
- Victory state must cleanly stop boss attacks, play Nova's `hero_victory`, emit `reportVictory`, and allow clean restart via `Space`.

---

### Task 1: Generate 16-Bit Boss & Mainframe Pixel-Art Assets
**Files:**
- Create: `tools/build_boss_sprites.py`
- Output:
  - `assets/sprites/boss/mainframe_bg.png` (`800×600`, 2× nearest from `400×300`)
  - `assets/sprites/boss/vex9_core_anim.png` (`768×192`, 4 frames of `192×192`)
  - `assets/sprites/boss/vex9_node_anim.png` (`256×64`, 4 frames of `64×64`)
  - `assets/sprites/boss/energy_bolt_anim.png` (`256×64`, 4 frames of `64×64`)
- Visually inspect generated PNGs with `read_file` to verify crisp 16-bit silhouette, transparency, and zero artifacts.

### Task 2: Add `MotionBridge.reportVictory` & Unit Test (TDD)
**Files:**
- Modify: `js/motion-bridge.js` (add `reportVictory(score, meta)` posting `{ source: 'fitarcade-game', kind: 'victory', score, ...meta }`)
- Modify: `js/motion-bus.js` (emit `'game:victory'` on incoming `kind === 'victory'` from `fitarcade-game`)
- Modify: `tests/motion-bridge.test.mjs` & `tests/motion-bus.test.mjs`
- Run `npm test` to verify failing test first, implement, then verify all tests pass.

### Task 3: Build `games/mainframe-boss.html` (3-Phase Boss Showdown)
**Files:**
- Create: `games/mainframe-boss.html`
- Features:
  - Full `MOTION_MAP` (`jump`, `squat`, `guard`, `punchLeft`, `punchRight`, `crossPunchLeft`, `crossPunchRight`, `uppercutLeft`, `uppercutRight`, `armsOverhead`) + keyboard bindings (`SPACE`, `↓`, `G`, `→/F`, `E/Q`, `↑`).
  - 6 telegraphed attack/counter loops: Floor Shockwave (`Jump`), High Plasma Sweep (`Squat`), Lock-On Core Laser (`Guard` reflect), Energy Bolt (`Punch` deflect), Armored Shield Drone (`Uppercut` shatter), Core Stagger (`Arms Up` Cure Drive Beam).
  - 3 phases (`PHASE 1: FIREWALL`, `PHASE 2: OVERDRIVE`, `PHASE 3: MELTDOWN`), segmented Boss HP bar (`300 HP`), combo multiplier, hitstop/sparks/shake VFX, Victory core-shatter sequence + `MotionBridge.reportVictory`.

### Task 4: Wire Hub, Boss Synth Music & 8-Game Library Grid
**Files:**
- Modify: `js/hub.js` (add `games/mainframe-boss.html` to `GAME_META` & `GAME_PRIMARY_MOVE`)
- Modify: `js/game-audio.js` (add intense 164 BPM sawtooth/square boss battle synth track + victory fanfare on `game:victory`)
- Modify: `index.html` (update cartridge count `7 GAMES` → `8 GAMES`, welcome copy `8 HANDCRAFTED 16-BIT ARCADE GAMES`)
- Modify: `css/style.css` (balance 8th Boss Fight card nicely on desktop grid)

### Task 5: Live Headless Chrome Playtest, Visual QA & Push
- Run `npm test` and `node --check` on all JS files.
- Run a Playwright E2E script testing `games/mainframe-boss.html` through Jump, Squat, Punch Deflect, Guard Reflect, Uppercut Break, Cure Drive Beam, Phase transitions, Victory state, and launching via Hub in Keyboard Mode (`0` console/page/404 errors).
- Inspect live screenshots of Phase 1, Cure Upload Beam, and Victory, fix any visual rough edges, commit cleanly, and push to `origin/main`.
