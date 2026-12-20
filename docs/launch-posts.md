# FIT-ARCADE — GitHub Launch & Distribution Kit

Everything below is ready to copy-paste as soon as GitHub Pages is live at `https://sanketsalvinitk.github.io/Fit_Arcade/`.

---

## 1. GitHub Repository Settings (Do This First — 2 Minutes)

1. **Social Preview Image:**
   - Open `https://github.com/SanketSalviNITK/Fit_Arcade/settings`
   - Scroll to **Social preview** → **Edit** → **Upload an image** → select `docs/media/social-preview.png` (`1280×640`).
2. **About Section** (gear icon on right sidebar of repo home):
   - **Description:** `Turn any webcam into a 9-game 16-bit full-body fitness arcade with contactless rPPG heart rate, voiced Arcane 2.5D story cutscenes & a 21-day habit engine. 100% browser.`
   - **Website:** `https://sanketsalvinitk.github.io/Fit_Arcade/`
   - **Topics (paste all):**
     `exergaming`, `mediapipe`, `computer-vision`, `rppg`, `phaser3`, `threejs`, `browser-game`, `fitness`, `pixel-art`, `gamification`, `javascript`, `web-audio`, `pwa`, `open-source-game`

---

## 2. Hacker News (`Show HN`)

**Best timing:** Tuesday–Thursday, 18:30–20:30 IST (9:00–11:00 AM US Eastern).

**URL:** `https://sanketsalvinitk.github.io/Fit_Arcade/`

**Title:**
> Show HN: FIT-ARCADE – 9-game webcam exergame deck with rPPG heart rate & 100% local pose tracking

**First Comment (post immediately after submitting):**
> Hi HN! I built FIT-ARCADE so anyone with a laptop webcam can play full-body motion-controlled arcade games with zero hardware, zero wearables, and zero install.
>
> **How it works under the hood:**
> - **Decoupled Motion Seam (`MotionBus` ↔ `MotionBridge`):** Pose estimation (MediaPipe Pose, 22 full-body moves with combat priority like `Guard > Uppercut > Cross-Punch > Jab`) runs in the hub and streams normalized pose events over `postMessage` into sandboxed game iframes. Any HTML5 keyboard game becomes motion-controlled by declaring a small `window.MOTION_MAP` — without touching the game's core loop.
> - **Contactless Heart Rate (`rPPG`):** Estimates pulse from forehead skin-color micro-shifts in the webcam stream (supports `green`, `POS`, and `CHROM` extractors with head-motion gating) and feeds an `EffortEstimator` + adaptive difficulty controller.
> - **Acoustic Cool-Down (Chapter 9):** Uses Web Audio FFT harmonic-to-noise ratio (`AumAnalyzer`) to guide 5 long AUM breathing cycles while tracking heart-rate recovery.
> - **Playable from a desk too:** One click switches between Webcam Exergame Mode and Keyboard Arcade Mode (all 9 games: 7 Phaser 3, 1 Three.js 3D hoverboard, 1 Biofeedback canvas).
> - **Zero-Server Persistence:** Runs 100% locally in the browser (`localStorage` + PWA), with an optional zero-server Google Sheets Apps Script backend for profiles, leaderboards, and opt-in research telemetry.
>
> Repo (MIT, 74 Node unit tests): https://github.com/SanketSalviNITK/Fit_Arcade
>
> Would love feedback on the motion seam architecture, rPPG accuracy in different lighting, or ideas for new games!

---

## 3. Reddit (`r/webdev` Showoff Saturday, `r/javascript`, `r/gamedev`, `r/ComputerVision`, `r/SideProject`)

**Format:** Upload `assets/video/showcase.mp4` directly as a **native Reddit video post** (native videos get 4–8× more reach than link posts).

**Title (pick per subreddit):**
- `r/webdev` / `r/javascript`: `I turned a plain laptop webcam into a 9-game 16-bit fitness arcade with contactless heart-rate sensing (rPPG) and voiced Arcane 2.5D cutscenes — 100% in the browser, MIT open source`
- `r/ComputerVision`: `Built an open-source browser exergaming deck combining MediaPipe full-body pose (22 moves) + contactless forehead rPPG (POS/CHROM/green) + Web Audio FFT breath analysis`
- `r/gamedev`: `Built 9 handcrafted 16-bit arcade games playable with full-body webcam moves OR keyboard — plus a voiced Story Mode and a 21-Day Boss Shield habit campaign [MIT Open Source]`

**Top Comment:**
> **Play live in browser (no install / works on keyboard too):** https://sanketsalvinitk.github.io/Fit_Arcade/
> **Source code (MIT):** https://github.com/SanketSalviNITK/Fit_Arcade
>
> Everything (MediaPipe Pose, optical rPPG heart rate, and AUM microphone FFT) runs 100% locally in your browser — no video or audio ever leaves your device.
>
> Happy to answer questions about the Phaser 3 / Three.js setup, the `postMessage` motion-bridge pattern, or the contactless heart-rate signal processing!

---

## 4. LinkedIn Post

**Attachment:** Upload `assets/video/showcase.mp4` natively (or `docs/media/social-preview.png`). Put both links in the **first comment** so LinkedIn doesn't throttle reach.

**Post Text:**
> Most fitness games require expensive consoles, depth cameras, or wearables. What if a plain laptop webcam and a browser tab were enough?
>
> Excited to open-source **FIT-ARCADE** — a 100% browser-based, hardware-free exergaming platform combining computer vision, contactless physiological sensing, and retro game design:
>
> 🕹️ **9 Handcrafted Arcade Games** (Phaser 3 + Three.js 3D + Biofeedback Canvas) controlled by **22 full-body movements** via MediaPipe Pose — or instant Keyboard Mode at your desk
> 💓 **Contactless Webcam Heart Rate (rPPG)** comparing `green`, `POS`, and `CHROM` extractors with motion gating to auto-adapt game pace
> 🧘 **Acoustic Cool-Down** using Web Audio FFT to measure harmonic AUM breathing while guiding heart rate down
> 🎬 **Story Campaign + 21-Day Omega Habit Protocol** with voiced Arcane 2.5D ↔ 16-Bit cutscenes, Cryo-Shield rest-day protection, and boss milestones on Days 7, 14 & 21
> 🔒 **100% On-Device Privacy** + opt-in research telemetry & zero-server Google Sheets leaderboard
>
> Built with zero external backend dependencies and 74 automated unit tests.
>
> Try it live in your browser & check out the MIT repo in the comments below — stars, feedback, and game PRs are super welcome! ⭐
>
> #OpenSource #ComputerVision #WebDev #Exergaming #HCI #JavaScript #MediaPipe #GameDev #FitnessTech

**First Comment:**
> ▶️ Play live (no install): https://sanketsalvinitk.github.io/Fit_Arcade/
> ⭐ GitHub Repo (MIT): https://github.com/SanketSalviNITK/Fit_Arcade

---

## 5. X / Twitter Thread (3 Posts)

**Tweet 1 (attach `assets/video/showcase.mp4`):**
> I built an open-source 9-game 16-bit fitness arcade that turns any laptop webcam into a full-body controller — with contactless heart-rate sensing (rPPG), voiced Arcane 2.5D cutscenes, and a 21-day boss-shield habit campaign.
>
> Zero hardware. Zero install. 100% in your browser.
>
> Play live: https://sanketsalvinitk.github.io/Fit_Arcade/

**Tweet 2 (attach `docs/media/shot-guide-moves.jpg`):**
> How it works under the hood:
> • MediaPipe Pose tracks 22 moves (arm flaps, lat pulls, squats, jabs, uppercuts, guards, Superman thrusts)
> • Optical rPPG estimates BPM from forehead frames (`green`/`POS`/`CHROM`)
> • Web Audio FFT scores harmonic AUM breathing for cool-down
> • Keyboard Mode works at a desk in 1 click

**Tweet 3 (attach `docs/media/shot-omega.jpg`):**
> The entire engine is MIT open-source (74 unit tests, PWA, optional zero-server Google Sheets leaderboard, and a clean `MOTION_MAP` seam so you can plug in any HTML5 game in 6 lines of JS).
>
> If you like hardware-free web experiments, a ⭐ on GitHub helps a ton:
> https://github.com/SanketSalviNITK/Fit_Arcade

---

## 6. Awesome Lists & Directories for Long-Term Discovery

- **Product Hunt:** Launch with `docs/media/social-preview.png`, `assets/video/showcase.mp4`, and the 6 gallery screenshots in `docs/media/`.
- **GitHub Awesome Lists (open small, clean PRs):**
  - `awesome-phaser`
  - `awesome-javascript-games` / `awesome-web-games`
  - `awesome-mediapipe`
  - `awesome-selfhosted` / `awesome-open-source-games`
- **Dev.to / Hashnode:** Publish a technical breakdown of the `MotionBus ↔ MotionBridge` iframe seam + contactless `rPPG` implementation, embedding `docs/media/readme-hero.gif` and linking directly to the repo.
