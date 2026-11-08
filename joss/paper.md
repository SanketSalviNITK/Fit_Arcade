---
title: 'FIT-ARCADE: A browser-based, webcam-only platform for motion-controlled and physiologically adaptive exergames'
tags:
  - JavaScript
  - exergames
  - markerless motion capture
  - pose estimation
  - remote photoplethysmography
  - adaptive difficulty
authors:
  - name: Sanket Salvi
    corresponding: true
    # orcid: 0000-0000-0000-0000   # TODO: add ORCID
    affiliation: 1
  # TODO: add co-authors ONLY if they made significant contributions to the software
  # (JOSS authorship policy). Contributors to the SDPS paper alone are acknowledged below.
affiliations:
  - name: Department of Computer Engineering and Technology, School of Computer Science and Engineering, Dr. Vishwanath Karad MIT World Peace University, Pune, India
    index: 1
date: 8 November 2026
bibliography: paper.bib
---

# Summary

FIT-ARCADE is an open-source, browser-based platform for motion-controlled exercise
games (exergames) that needs only a standard webcam. It runs MediaPipe Pose
[@bazarevsky2020blazepose] in the browser to track 33 body landmarks, classifies them into
20 discrete motions (jumps, squats, punches, leans, high knees, push-forward and others),
and uses these motions to play seven arcade games built with Phaser 3 [@phaser] and
Three.js [@threejs]. From the same camera feed it estimates heart rate with remote
photoplethysmography (rPPG), fuses heart rate with rep cadence into an effort signal, and
adapts game pace in a closed loop so that each player stays near a target intensity. All
video processing happens on the user's device. The platform is a static site: it can be
used at a public URL, self-hosted on any HTTPS server, or run locally with one command.

# Statement of need

Exergames can increase physical activity [@peng2011exergames], but research on them is
held back by three practical problems. First, most systems depend on special hardware such
as depth cameras, consoles or wearables, which raises cost and limits who can take part in
studies. Second, game logic is usually tightly coupled to one sensor, so changing the
sensor or adding a game means rewriting code. Third, difficulty is normally fixed, even
though suitable intensity varies widely with age and fitness [@hunicke2005dda].

FIT-ARCADE is designed for researchers in exercise science, human-computer interaction and
digital health, and for educators and developers who need a reproducible exergame setup
without special hardware. It provides:

1. **A motion seam.** Games are ordinary keyboard games. A game declares a mapping from
   motions to keys (`window.MOTION_MAP`) and loads a small bridge script; it never touches
   the camera. Existing web games become motion-controlled without changes to their game
   logic, and the pose pipeline can be replaced without touching any game.
2. **Camera-only physiological sensing.** A forehead region of interest feeds a pluggable
   pulse extractor: green channel [@verkruysse2008] by default, with POS [@wang2017pos] and
   CHROM [@dehaan2013chrom] selectable as baselines. Heart rate is estimated with a
   band-limited periodogram that handles uneven webcam frame timing, and readings are
   gated by head motion, because rPPG is unreliable during vigorous movement.
3. **Personalization.** A baseline pace is derived from age, resting heart rate and
   self-reported fitness. During play, effort (rep cadence blended with heart-rate reserve
   [@karvonen1957] when the heart-rate estimate is confident) drives a bounded proportional
   controller that keeps the pace within about ±20% of that baseline. Calories are
   estimated with a MET model [@ainsworth2011compendium].
4. **Research instrumentation.** An opt-in logger records time-stamped pose, posture,
   heart-rate, effort and game-event streams as JSON Lines, with visual sync markers for
   alignment with external sensors. A zero-dependency Node.js collector stores the
   streams locally.

# State of the field

Depth-camera exergames such as Kinect-based rehabilitation systems [@chang2012kinect]
showed what full-body play can do, but they rely on hardware that is no longer
manufactured. Pose-estimation libraries such as OpenPose [@cao2017openpose] and MediaPipe
provide landmarks but no link to games, effort models or study workflows. rPPG toolboxes
such as pyVHR [@boccignone2022pyvhr] and rPPG-Toolbox [@liu2023rppgtoolbox] are Python
frameworks for offline analysis and benchmarking of recorded video, not real-time
interactive use in a browser. Commercial webcam fitness apps are closed source and cannot
be modified or instrumented for research. We are not aware of another open platform that
combines markerless pose control, in-browser rPPG and closed-loop adaptive difficulty in
a single installation-free web application with research logging.

# Software design

FIT-ARCADE is written in plain JavaScript with no application framework. Each module is a
classic browser script, served by Vite during development and deployed as static files.
The hub page owns the camera. `PoseDetector` wraps MediaPipe Pose and classifies landmarks
into posture flags relative to a per-user standing calibration. `MotionBus` turns the
flags into edge-triggered events and rep counts and streams a normalized pose message to
the active game iframe via `postMessage`. Inside the game, `MotionBridge` validates the
message source and dispatches synthetic `KeyboardEvent`s with explicit legacy `keyCode`s,
so engines such as Phaser 3 respond as if a key had been pressed. A reverse channel carries
score and game-over events back to the hub, and a control channel carries the adaptive
pace and rhythm mode. `RppgEstimator`, `EffortEstimator` and `DifficultyController` form
the sensing and personalization chain. Keeping them free of DOM access lets the test
suite run them under Node.js with synthetic inputs, without a camera. The architecture and
its transdisciplinary design rationale are described in @salvi2026sdps. This paper covers
the software itself.

Unit tests use Node's built-in test runner. They cover edge detection and rep counting,
pose-to-key translation and message validation, recovery of synthetic pulse signals for
all three rPPG extractors, motion gating, the effort model, and the bounds of the
personalization and difficulty logic. Continuous integration runs the tests on every
push. A guide in the repository documents how to add a game in four steps.

# Research impact statement

FIT-ARCADE underpins a peer-reviewed paper on its transdisciplinary architecture
[@salvi2026sdps]. That paper reports a median added motion-seam latency of 1.65 ms over 600
measured events. The platform is publicly deployed at
<https://sanketsalvinitk.github.io/Fit_Arcade/>, so participants can take part in studies
from their own devices without installing anything. Its logger and collector support a
companion study, in preparation, of camera-based sensing and adaptive personalization.
They also provide automatic pose labels for planned research on WiFi-based pose sensing.
<!-- TODO (author): before submitting, add concrete evidence of use, e.g. studies run,
     participants, courses or external users. JOSS now weighs demonstrated research impact. -->

# AI usage disclosure

Generative AI was used extensively. Most of the source code, the unit tests, the
documentation and the first draft of this paper were written by Anthropic Claude models
through the Claude Code agent, working under the author's direction. One model acted as
an orchestrator: it planned each change and handed well-defined implementation and
code-search tasks to smaller subagent models.

The author set the research goals and requirements and made the design decisions. These
included keeping games unmodified behind the motion seam, making calibration the first
step of every workout circuit, offering rhythmic and random pacing modes, asking for
height and weight as optional inputs instead of inferring them from the camera, and
shipping a green-channel rPPG default. The author play-tested every game with a webcam
and reported defects, such as postures that were not detected in two games and music
that kept playing during rest breaks. Each defect was fixed and re-tested. The author
reviewed and approved the changes and this paper.

Correctness was checked in four ways: unit tests that run in continuous integration on
every push; checks of the running application in a browser after interface changes;
deterministic code searches before removing files, which caught one wrong deletion
proposed by an AI code audit; and the author's manual play-testing. The author takes
full responsibility for the software and for this paper.

# Acknowledgements

We thank Anuradha Nagare, Pramod Jain SA, Sagar Apune, Mansi Sharma, Vibhanshi Moon and
Ruchi Shukla for their contributions to the design research described in @salvi2026sdps.
<!-- TODO: add funding sources, or state that this work received no specific funding. -->

# References
