---
title: 'FIT-ARCADE: A browser-based, webcam-only platform for motion-controlled and physiologically adaptive exergames'
tags:
  - JavaScript
  - exergames
  - markerless motion capture
  - pose estimation
  - remote photoplethysmography
  - adaptive difficulty
  - biofeedback
authors:
  - name: Sanket Salvi
    orcid: 0000-0002-0898-2059
    corresponding: true
    affiliation: 1
affiliations:
  - name: Department of Computer Engineering and Technology, School of Computer Science and Engineering, Dr. Vishwanath Karad MIT World Peace University, Pune, India
    index: 1
date: 20 December 2026
bibliography: paper.bib
---

# Summary

FIT-ARCADE is an open-source, browser-based platform for motion-controlled exergames
requiring only a standard webcam and microphone. It runs MediaPipe Tasks Vision
`PoseLandmarker` [@bazarevsky2020blazepose] on-device with GPU acceleration to track 33
body-and-face landmarks (plus metric 3D world coordinates), classifies 22 full-body
motions (arm flaps, lat pull-downs, squats, jumps, continuous leans, punches, uppercuts,
kicks, guard blocks, and standing push-ups), and maps them onto nine arcade stages built
with Phaser 3 [@phaser], Three.js [@threejs], and HTML5 Canvas. From the same webcam stream,
it estimates heart rate via remote photoplethysmography (rPPG), fuses heart rate with rep
cadence into an effort signal, and adapts game pace in a closed loop. A dedicated
cool-down stage pairs rPPG recovery with Web Audio FFT analysis of paced vocal breathing
(`AUM`). All video and audio processing stays on-device. FIT-ARCADE deploys as a static
progressive web application (PWA) with an instant Keyboard Mode at
<https://fitarcade.onlysanket.in>.

# Statement of need

Exergames promote moderate-to-vigorous physical activity [@peng2011exergames], yet
research and deployment face four barriers: dedicated hardware (depth cameras, consoles,
wearables) raises cost and limits remote studies; game logic is tightly coupled to a
single sensor; fixed difficulty ignores individual age and fitness [@hunicke2005dda];
and novelty decay limits multi-week adherence [@lally2010habits].

FIT-ARCADE serves researchers in exercise science, HCI, and digital health, plus
educators and developers seeking a reproducible, hardware-free exergame workbench:

1. **Decoupled motion seam.** Games remain ordinary keyboard games. Each stage declares
   `window.MOTION_MAP` and loads a lightweight bridge without touching the camera, so
   games and pose pipelines evolve independently.
2. **Multimodal camera-and-mic biofeedback.** A pose-derived forehead ROI feeds a
   pluggable rPPG extractor—green channel [@verkruysse2008] by default, with POS
   [@wang2017pos] and CHROM [@dehaan2013chrom] baselines—using a non-uniform-timestamp
   periodogram and pose-velocity motion gating. For cool-down [@zaccaro2018breath], an
   FFT analyzer distinguishes harmonic `AUM` breathing from speech or noise while
   tracking heart-rate recovery.
3. **Closed-loop adaptation and longitudinal scaffolding.** Age, resting heart rate, and
   fitness set a baseline pace; effort (rep cadence blended with heart-rate reserve
   [@karvonen1957]) drives a bounded ($\pm 20\%$) proportional controller, with MET
   calorie estimation [@ainsworth2011compendium]. Preset circuits, a 9-chapter campaign,
   and a 21-day protocol with missed-day streak buffers support longitudinal studies
   [@lally2010habits].
4. **Opt-in instrumentation.** A logger exports time-stamped pose, posture, heart-rate,
   effort, and game events as JSON Lines with sync markers to a zero-dependency Node.js
   collector or an optional Google Sheets Apps Script backend.

# State of the field

Depth-camera rehabilitation platforms such as Kinect systems [@chang2012kinect] rely on
discontinued hardware. Open pose libraries like OpenPose [@cao2017openpose] and webcam
biomechanics tools such as Sports2D [@pagnon2024sports2d] compute joint landmarks and
angles in Python for kinematic analysis rather than closed-loop game interaction.
Similarly, open physiological packages—including Biosiglive [@ceglia2023biosiglive] for
hardware-backed real-time biosignals, biopeaks [@brammer2020biopeaks] for offline heart
and breathing feature extraction, WearableHRV [@sinichi2024wearablehrv] for wearable
heart-rate validation, and rPPG toolboxes such as pyVHR [@boccignone2022pyvhr] and
rPPG-Toolbox [@liu2023rppgtoolbox]—either require external sensors or target desktop
Python analysis rather than live browser control. Commercial webcam fitness apps are
closed source and uninstrumentable. FIT-ARCADE complements this ecosystem by unifying
markerless pose control, motion-gated browser rPPG, acoustic breath cool-down,
closed-loop difficulty, and opt-in research logging in one installation-free web
application.

# Software design

FIT-ARCADE is written in modular vanilla JavaScript, served via Vite during development
and deployed as static files with service-worker caching (`sw.js`;
\autoref{fig:architecture}). The hub owns the webcam and microphone. `PoseDetector` runs `@mediapipe/tasks-vision`
`PoseLandmarker` (`GPU` delegate with automatic `CPU`/legacy fallback, live
`Lite`/`Full`/`Heavy` hot-swapping, and 2-pose foreground torso locking) and derives 22
calibrated posture flags using 2D and metric 3D `worldLandmarks` with hysteresis and
combat-action priority (`Guard > Uppercut > Cross-Punch > Jab`). We selected
`PoseLandmarker` over 17-keypoint COCO detectors such as YOLO-Pose [@maji2022yolopose]
and RTMPose [@jiang2023rtmpose] because its unified 33-landmark output supplies facial
points for zero-overhead forehead rPPG alongside metric 3D depth in one browser pass,
while the decoupled seam keeps alternative ONNX WebGPU backends pluggable. `MotionBus`
emits edge-triggered events, filters rep counts to each game's declared `activeMoves`,
and streams pose frames across an origin-validated `postMessage` seam. Inside the
iframe, `MotionBridge` dispatches synthetic `KeyboardEvent`s with legacy `keyCode`s so
engines like Phaser 3 and Three.js respond natively, while returning score and victory
events.

![(a) Closed-loop on-device architecture showing browser sensing, the origin-validated `postMessage` motion seam, nine unmodified game stages, adaptive control, and telemetry modules. (b) Live hub dashboard and session analytics interface.\label{fig:architecture}](figure1-architecture.png){width=100%}

Core logic modules (`RppgEstimator`, `AumAnalyzer`, `EffortEstimator`,
`DifficultyController`, `OmegaProtocol`, `Engagement`, `AuthProfile`, `SheetsBackend`)
avoid hard DOM dependencies so 78 automated Node.js unit tests run in CI (Node 22 and
24) without a camera, covering gesture priority, 2-pose foreground locking, metric 3D
depth, GPU-to-CPU fallback, seam translation, synthetic pulse recovery across all three
rPPG methods, motion gating, `AUM` harmonic classification, personalization bounds,
longitudinal logic, and offline sync. The architectural design
rationale appears in @salvi2026sdps; this paper documents the software itself.

# Research impact statement

FIT-ARCADE underpins a peer-reviewed architecture paper [@salvi2026sdps] reporting a
median motion-seam latency of 1.65 ms across 600 live Phaser 3 frames. Public deployment
at <https://fitarcade.onlysanket.in> enables remote study participation with zero
installation, supporting ongoing work on motion-gated rPPG validation, adaptive
exertion, and automated pose labeling for WiFi-based sensing.
<!-- TODO (author): before submitting to JOSS, add concrete adoption evidence
     (e.g., pilot participant counts, courses, external users, or Zenodo archive DOI). -->

# AI usage disclosure

Generative AI assisted extensively under the author's direction. Initial modules, core
games, and early drafts were built with Anthropic Claude (Claude Code); v2 expansion
(22-motion gestures, boss and `AUM` cool-down stages, 21-day longitudinal protocol,
Google Sheets backend, tests, and manuscript updates) used Google Gemini (Antigravity).
The author defined all research goals and architectural constraints, play-tested games,
and reviewed all code and prose. Correctness was verified via 78 CI unit tests, headless
Chrome end-to-end checks asserting zero runtime errors, CrossRef/DataCite bibliography
audits, and manual inspection. The author takes full responsibility for the software and
manuscript.

# Acknowledgements

We thank Anuradha Nagare, Sagar Apune, Anita Thengade, Mansi Sharma, Vibhanshi Moon,
Ruchi Shukla, and Sharvari Mendhe for contributions to the design research in
@salvi2026sdps. This work received no specific external funding.

# References
