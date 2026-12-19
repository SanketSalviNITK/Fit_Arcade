# Mainframe Boss Fight (Game #8) — Design Spec

**Date:** 2026-12-20  
**Target File:** `games/mainframe-boss.html`  
**Villain Name:** **VEX-9** (Rogue AI Core — our call; easily renameable in one constant)

---

## 1. Intent & Why

Build FIT-ARCADE's 8th game — a climactic **Mainframe Boss Fight** where Nova confronts the rogue AI **VEX-9** inside the Mainframe Citadel Core and uploads the Cure Drive to restore order to the city.

This serves two purposes:
1. Stands on its own as a high-energy **Full-Body Climax** cartridge in the Arcade Library (playable in both Exergame and Keyboard modes).
2. Acts as the **Act III Finale** for the upcoming Story Mode campaign (emitting a clean completion signal so Story Mode can transition directly into the Epilogue cutscene).

---

## 2. Goals, Non-Goals & Anti-Goals

**Goals**
- Feel like a true 16-bit arcade final boss (multi-phase choreography, unmistakable visual telegraphs, dramatic shield-break stagger, Cure Drive surge climax, exploding core victory).
- Synthesize Nova's signature moves from Games 1–7 (`Jump`, `Squat`, `Punch`, `Uppercut`, `Guard`, `Arms Up`) so every player already knows the vocabulary.
- Work identically and responsively in **Exergame (Camera)** and **Keyboard (Arcade)** modes, with direct `keydown` listeners so fast motion/keyboard taps never drop.
- Integrate cleanly with `MotionBridge` (pause/resume, difficulty scaling, rhythmic mode, score reporting), `Coach` cues, `GameAudio` (dedicated intense boss synth track), `HeroSprites`, and `GAME_META` in `js/hub.js`.

**Non-Goals**
- Story Mode cutscenes, chapter progression UI, or prologue/epilogue screens (those are the next project immediately after this game ships).
- Unforgiving instant-death game-overs (FIT-ARCADE is an exergame: getting hit costs score/combo and triggers a brief hurt flash & shield drain, keeping the workout flowing rather than kicking players out mid-set — while defeating VEX-9 triggers an authentic **VICTORY** finish!).

**Anti-Goals**
- Cluttered or unreadable bullet-hell attacks that cannot be read from 6–8 feet back in front of a webcam. Every attack must have a crisp **1.0–1.2 s visual telegraph** + color-coded lane + Coach cue.
- Recycled generic geometric shapes for the boss — VEX-9 and its Mainframe chamber must match the handcrafted 16-bit pixel-art quality of Nova and the upgraded games.

---

## 3. Approaches Considered

1. **Full-Body 3-Phase Arena Showdown (Selected):** Side-view 16-bit chamber (`800×600`), Nova on the left facing an animated hovering VEX-9 Core on the right with orbiting armor nodes, 3 escalating phases, counter-based moves (`Jump`, `Squat`, `Guard`, `Punch`, `Uppercut`, `Arms Up` Cure Surge), and a Victory finale. Best balance of workout climax, visual spectacle, and clarity.
2. **Focused 3-Move Counter Duel (Rejected):** Only Jump/Guard/Punch on a fixed beat — lower cognitive load, but lacks the "final exam" payoff of a boss fight.
3. **Collapsing Corridor Chase Boss (Rejected):** Continuous runner format — overlaps too closely with Rooftop Runner and weakens Boss HP / Cure Upload readability.

---

## 4. Gameplay & 3-Phase Choreography

### Stage Layout (`800×600`, `pixelArt: true`, aspect ratio `4:3`)
- **Background:** 16-bit Mainframe Server Citadel (`assets/sprites/boss/mainframe_bg.png`, `800×600`) with pulsing cyan/crimson data towers, dark catwalk floor (`y = 486`), and ambient rising data particles.
- **Hero (Nova):** Positioned at `x = 175, y = 486` (`scale = 1.25`), facing right toward VEX-9. Full `HeroSprites` animations: `idle`, `jump`, `squat`, `jab`, `uppercut`, `guard`, `arms_overhead`, `hurt`, `victory`.
- **Boss (VEX-9 Core):** Hovering at `x = 635, y = 315`, animated 4-frame 16-bit cybernetic eye/core (`assets/sprites/boss/vex9_core_anim.png`, `192×192` per frame) surrounded by 2 orbiting animated armor shield nodes (`assets/sprites/boss/vex9_node_anim.png`, `64×64` per frame). Color tint & eye expression shift across phases (Cyan-Crimson → Overdrive Orange → Meltdown Red).
- **Top HUD:** Left: `SCORE` & `COMBO` · Center-Right: Wide **VEX-9 CORE HP BAR** (`300 HP` total, segmented into 3 phases with phase badge `PHASE 1: FIREWALL` → `PHASE 2: OVERDRIVE` → `PHASE 3: MELTDOWN`).

### Dual-Mode Controls (`MOTION_MAP` + Keyboard)

| Boss Attack / Opportunity | Visual Telegraph (~1.1 s) | Counter Move (Exergame) | Keyboard | Result |
| :--- | :--- | :--- | :--- | :--- |
| **Floor Shockwave** | Red ground rail charges + low pulse wave rushes along catwalk (`y = 470`) | **Jump** | `SPACE` | Clean leap over wave (`+50 DODGE!`) |
| **High Plasma Sweep** | Crimson laser sightline at head height (`y = 395`) then wide horizontal beam | **Squat (hold)** | `↓ HOLD` | Duck cleanly under beam (`+50 DUCK!`) |
| **Lock-On Core Laser** | Yellow crosshair locks onto Nova's torso, beam fires | **Guard (hold)** | `G HOLD` | Energy shield reflects beam back at VEX-9 (`25 DMG`, `+100 REFLECT!`) |
| **Energy Bolt** | Glowing cyan/magenta plasma orb launches at chest height (`y = 415`) | **Punch** (`punchLeft`/`punchRight`/`crossPunch`) | `→` or `F` | Deflects orb back into VEX-9 (`20 DMG`, `+75 COUNTER!`) |
| **Armored Shield Drone** | Heavy armored node dives in with gold armor aura (`y = 410`) | **Uppercut** (`uppercutLeft`/`uppercutRight`) | `E` or `Q` | Shatters armor (`30 DMG`, `+125 ARMOR BREAK!`, builds stagger) |
| **Core Staggered (Cure Upload!)** | VEX-9's shield drops, core turns cyan & displays `RAISE ARMS — UPLOAD CURE!` (`3.2 s` window) | **Arms Overhead** (`armsOverhead`) | `↑` | Nova fires a bright cyan Cure Drive beam from both raised hands into VEX-9 (`55 DMG`, `+250 CURE SURGE!`) |

### 3 Escalating Phases
- **Phase 1 — Firewall (`300 → 200 HP`):** Introduces Floor Shockwave, High Plasma Sweep, and Energy Bolts at a steady, readable cadence (`~2.4 s` between attacks; `~2.0 s` in rhythmic mode). At `200 HP`, VEX-9 briefly staggers → first **Cure Upload (`↑`)** opportunity + phase transition shockwave!
- **Phase 2 — Overdrive (`200 → 100 HP`):** Adds Lock-On Core Laser (**Guard to reflect!**) and Armored Shield Drones (**Uppercut to shatter!**). Slightly tighter attack cadence (`~2.0 s`), faster projectile travel, orange core aura. At `100 HP`, second **Cure Upload** stagger!
- **Phase 3 — Core Meltdown (`100 → 0 HP`):** Faster combo sequences (e.g. Shockwave → Bolt, Beam → Lock-On Laser) and more frequent Cure Upload openings so the player finishes strong.
- **Victory (`0 HP`):** Slow-motion hitstop (`350 ms`), chained 16-bit explosions across VEX-9's core, screen flash to clean bright cyan, Nova plays `hero_victory`, floating `VEX-9 PURGED · ORDER RESTORED!` banner + `+500 BOSS CLEAR BONUS`, and emits `MotionBridge.reportScore(score)` + a clean `fitarcade-game` `kind: 'victory'` message (safe no-op in Quick Play, used by Story Mode later to launch the Epilogue!). After a `3.5 s` victory celebration, shows a crisp `PLAY AGAIN (SPACE)` prompt in standalone mode.

---

## 5. Assets & Architecture

- **Asset Generator (`tools/build_boss_sprites.py`):**
  - `assets/sprites/boss/mainframe_bg.png` (`800×600`, crisp 2× pixel art from `400×300`): Dark cyberpunk server citadel with vertical glowing data pillars, cable conduits, central boss pedestal ring, and gridded metal catwalk.
  - `assets/sprites/boss/vex9_core_anim.png` (`768×192`, 4 frames of `192×192`): Armored octagonal cybernetic AI core with pulsing crimson eye, animated iris aperture, floating data rings, and energy arcs.
  - `assets/sprites/boss/vex9_node_anim.png` (`256×64`, 4 frames of `64×64`): Rotating armored shield drone / turret node.
  - `assets/sprites/boss/energy_bolt_anim.png` (`256×64`, 4 frames of `64×64`): Spinning high-energy plasma orb projectile.
- **Game File (`games/mainframe-boss.html`):** Self-contained Phaser 3 scene matching the exact architecture of the other 7 games (`MOTION_MAP`, `motion-bridge.js`, `coach.js`, `hero-sprites.js`, `game-frame.css`).
- **Hub Integration:**
  - Add `games/mainframe-boss.html` to `GAME_META` and `GAME_PRIMARY_MOVE` in `js/hub.js` (updates library count to `8 GAMES` in `index.html`, balances the 8-card grid naturally into clean rows!).
  - Add a driving boss-battle synth track entry for `games/mainframe-boss.html` in `js/game-audio.js`.
  - Add `MotionBridge.reportVictory(payload)` helper in `js/motion-bridge.js` (optional/additive, backward-compatible with all existing tests).
- **Testing & Verification:**
  - Unit tests (`npm test`): verify `MotionBridge.reportVictory` and keep all existing 36+ tests green.
  - Live headless Chrome E2E playtest: launch `games/mainframe-boss.html` directly and via the Hub in Keyboard Mode, execute Jump / Squat / Guard Reflect / Punch Deflect / Uppercut Break / Cure Surge, verify Boss HP decreases cleanly across all 3 phases and reaches Victory with `0` console/page errors, and visually inspect live screenshots of all phases.
