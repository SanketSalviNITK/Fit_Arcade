# Story Mode ("Operation: Cure Drive") & 16-Bit Cutscene Engine — Design Spec

**Date:** 2026-12-20  
**Target Files:** `js/story-data.js`, `js/story-engine.js`, `tools/build_story_assets.py`, `index.html`, `css/style.css`, `js/hub.js`

## 1. Overview
Adds a dedicated **Story Campaign Mode** alongside FIT-ARCADE's Full-Body Circuit and 9-Game Arcade Library. Players follow **Nova** across all 9 games in a 4-Act cyberpunk narrative:
- **Prologue:** World-building & Nova setup — rogue AI **VEX-9** hijacks the neon city; Nova intercepts the location of the **Cure Drive**.
- **Act I — Reach the Cure (Ch 1–3):** Jetpack Flappy → Hoverboard Alley → Industrial Rope → *Mid-Story Turning Point: Cure Drive Acquired!*
- **Act II — Storm the Mainframe (Ch 4–7):** Rooftop Runner → Street Brawler → Neon Wall Climber → Cyber-Train Crawl.
- **Act III — The Rogue AI Core (Ch 8):** Mainframe Showdown (plays until `game:victory` — VEX-9 purged!).
- **Act IV — Stabilize the Grid (Ch 9):** Resonance Sanctuary (plays until `game:victory` — 5× AUM + rPPG HR recovery!).
- **Epilogue:** Order Restored cutscene → full Workout Complete Summary & XP reward.

## 2. Hybrid 16-Bit Cutscene Engine
- Runs directly on an `800×600` pixel-art `<canvas>` overlay (`#story-cutscene`) inside `#game-viewport`.
- Combines live scrolling 16-bit game backdrops, animated `HeroSprites` Nova choreography, floating `vex9_core_anim` / glowing `cure_drive` props, glitch scanlines when VEX-9 speaks, and a classic SNES/Capcom bottom dialogue box with **talking speaker portraits** (`portrait_nova.png`, `portrait_vex9.png`) and typewriter text.
- **Zero Friction:** `SPACE` or click advances/completes dialogue instantly; `SKIP CUTSCENE` jumps straight into gameplay. Between timed campaign chapters (Ch 1–7), cutscenes also serve as the player's natural rest/transition beat while preloading the next stage.
- **Persistence:** Saves highest unlocked chapter and campaign completion in `localStorage` (`fitarcade.storyProgress`) with a clean Chapter Selector modal so players can start fresh, continue, or replay any chapter.
