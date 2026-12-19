# Resonance Sanctuary (Game #9 — rPPG + AUM Cool-Down) — Design Spec

**Date:** 2026-12-20  
**Target Files:** `games/resonance-sanctuary.html`, `js/aum-analyzer.js`

## 1. Story & Fitness Role
Post-Boss Cool-Down finale (**Act IV**): after Nova purges VEX-9 in Game #8, the city grid is overloaded with chaotic noise. Nova steps into the **Resonance Sanctuary** overlooking the skyline to calm her heart rate below recovery threshold (live **rPPG**) and complete **5 long, steady harmonic "AUM" chants** (`Inhale 4 s → Chant AUM 6 s → Settle 2 s`) to align the 5 city resonance rings and permanently restore order.

## 2. Signal & Biofeedback Design
- **AUM Acoustic Analyzer (`js/aum-analyzer.js`):** Pure FFT frame analyzer taking Web Audio `AnalyserNode` byte magnitudes (`0..255`), `sampleRate`, and `fftSize`.
  - Computes normalized `level`, low/mid/high band ratios (`80–450 Hz`, `450–1500 Hz`, `1800–4500 Hz`), harmonic `tonality` (peak-to-mean concentration), and spectral `centroidHz`.
  - Classifies each frame as `'silent'`, `'aum'` (clean sustained low-to-mid harmonic tone with minimal high-frequency speech/consonant energy), or `'interference'` (talking, sharp consonants, clapping, background chatter — visibly spikes crimson on the live Power Graph and pauses ring charge).
  - Tracks live `vowelStage` (`'AAA'` > 620 Hz → `'OOO'` 340–620 Hz → `'MMM'` < 340 Hz) during each long exhale.
- **rPPG Heart-Rate Recovery (`MotionBus` → `MotionBridge` `bio` channel):**
  - Hub forwards `{ bpm, zone, confidence, restHR, targetHR }` (`targetHR = restHR + 20`, clamped `70..105 bpm`) to the active game.
  - Game displays live BPM, recovery threshold bar, and a `CALM ✓` lock once HR stabilizes at or below `targetHR`.
- **Keyboard / Practice Mode Fallback:**
  - Holding `SPACE` during the chant window simulates a clean descending `AAA → OOO → MMM` harmonic AUM wave; pressing `X` (or any letter key) injects live broadband speech/noise interference so the crimson Power Graph rejection is immediately testable without a microphone. Simulated HR gently cools from `114 → 74 bpm` across the 5 breaths when no live rPPG camera feed is active.
- **Audio Bleed Prevention:** `GameAudio` automatically mutes background chiptune music for `games/resonance-sanctuary.html` so speaker music never pollutes the player's microphone FFT!
