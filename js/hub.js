/**
 * Hub Orchestrator — wires the MotionBus, rPPG estimator, MoveDemo pose coach,
 * universal MotionHUD, game launcher (launchMVP / quitMVP), biometric profile,
 * and opt-in research logging settings.
 */

if (typeof motionBus !== 'undefined') motionBus.start();
if (typeof rppgEstimator !== 'undefined') rppgEstimator.start();

// ---- Expected-move demo (left HeroRig pose-coach box) ----
const MOVE_LABELS = {
    jump: 'JUMP', squat: 'SQUAT / SLIDE', pushup: 'PUSH ARMS FWD', armsOverhead: 'RAISE ARMS',
    punch: 'PUNCH', punchLeft: 'PUNCH LEFT', punchRight: 'PUNCH RIGHT',
    crossPunch: 'CROSS PUNCH', crossPunchLeft: 'CROSS PUNCH LEFT', crossPunchRight: 'CROSS PUNCH RIGHT',
    uppercut: 'UPPERCUT', uppercutLeft: 'UPPERCUT LEFT', uppercutRight: 'UPPERCUT RIGHT',
    kick: 'KICK', kickLeft: 'KICK LEFT', kickRight: 'KICK RIGHT',
    guard: 'GUARD SHIELD', wideStance: 'WIDE SUMO STANCE',
    highKnee: 'HIGH KNEES', bicepCurl: 'BICEP CURL',
    leanLeft: 'LEAN LEFT', leanRight: 'LEAN RIGHT', idle: 'GET READY'
};

// Each game's default move to show before the first live cue arrives.
const GAME_PRIMARY_MOVE = {
    'games/rooftop-runner.html':   'jump',
    'games/wall-climber.html':     'jump',
    'games/industrial-rope.html':  'jump',
    'games/street-brawler.html':   'punchLeft',
    'games/cyber-train.html':      'pushup',
    'games/jetpack-flappy.html':   'armsOverhead',
    'games/hoverboard-alley.html': 'leanLeft'
};

// Show the demanded move on the pose-coach, then relax back to idle so it
// only animates a move WHEN one is actually needed (not a perpetual loop).
let _moveDemoIdleTimer = null;
function showExpectedMove(move) {
    if (typeof MoveDemo === 'undefined' || !move) return;
    MoveDemo.show(move);
    const dl = document.getElementById('move-demo-label');
    if (dl) dl.innerText = MOVE_LABELS[move] || move;
    if (_moveDemoIdleTimer) clearTimeout(_moveDemoIdleTimer);
    if (move !== 'idle') {
        _moveDemoIdleTimer = setTimeout(() => {
            MoveDemo.show('idle');
            const l = document.getElementById('move-demo-label');
            if (l) l.innerText = 'GET READY';
        }, 1800);
    }
}

// Games broadcast the currently-expected move; drive the demo + its label.
window.addEventListener('message', (e) => {
    const d = e.data;
    if (!d || d.source !== 'fitarcade-game' || d.kind !== 'expectMove') return;
    showExpectedMove(d.move);
});

// Heart-rate training zones -> neon colours (shared by HUD chip + summary).
const ZONE_COLORS = {
    'REST':     'var(--primary-cyan)',
    'WARM':     'var(--success-green)',
    'FAT BURN': 'var(--accent-yellow)',
    'CARDIO':   'var(--primary-neon-pink)',
    'PEAK':     '#ff3b3b'
};

// Per-game presentation: marquee title + aspect ratio + move instructions.
const GAME_META = {
    'games/rooftop-runner.html':   { title: 'ROOFTOP RUNNER',    ar: 2,      moves: 'JUMP over AC units &amp; gaps &bull; SQUAT to slide under drones &bull; PUNCH to smash barriers &bull; ARMS UP for overdrive' },
    'games/wall-climber.html':     { title: 'NEON WALL CLIMBER', ar: 1.3333, moves: 'JUMP to climb &bull; CROSS PUNCH LEFT / RIGHT to leap walls &bull; GUARD to block falling debris' },
    'games/industrial-rope.html':  { title: 'INDUSTRIAL ROPE',   ar: 1.3333, moves: 'HIGH KNEE, CURL or JUMP to climb &bull; LEAN LEFT / RIGHT to swing across ropes' },
    'games/street-brawler.html':   { title: 'STREET BRAWLER',    ar: 1.3333, moves: 'JAB thugs &bull; UPPERCUT armored brutes &bull; KICK low crawlers &bull; GUARD or SQUAT lasers' },
    'games/cyber-train.html':      { title: 'CYBER-TRAIN CRAWL', ar: 1.3333, moves: 'HOLD PUSH-UP to plank over wires &bull; HOLD WIDE STANCE or SQUAT to flatten under beams' },
    'games/jetpack-flappy.html':   { title: 'JETPACK FLAPPY',    ar: 1.3333, moves: 'ARMS UP or JUMP to fire jetpack &bull; PUNCH to blast drones &bull; SQUAT to dive' },
    'games/hoverboard-alley.html': { title: 'HOVERBOARD ALLEY',  ar: 1.3333, moves: 'LEAN LEFT / RIGHT to carve lanes &bull; JUMP to bunny-hop obstacles' }
};

// ------------------------------------------
// Universal Motion HUD controller (fitness stats tracked by the hub, over any game)
// ------------------------------------------
const MotionHUD = {
    _unsub: [],
    _timer: null,
    _paused: false,
    _elapsed: 0,
    _reps: 0,
    _score: 0,
    _bpm: 0,
    _zone: 'REST',
    _effort: 0,

    _fmt(sec) {
        const m = Math.floor(sec / 60).toString().padStart(2, '0');
        const s = (sec % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    },
    _kcal() { return estimateKcal(this._reps, this._elapsed, window.USER_WEIGHT_KG); },
    setPaused(p) { this._paused = !!p; },
    _render() {
        document.getElementById('hud-reps').innerText = this._reps;
        document.getElementById('hud-score').innerText = Number(this._score).toLocaleString();
        document.getElementById('hud-kcal').innerText = this._kcal();
        document.getElementById('hud-time').innerText = this._fmt(this._elapsed);
        const bpmEl = document.getElementById('hud-bpm');
        const bpmStat = document.getElementById('hud-bpm-stat');
        if (bpmEl) bpmEl.innerText = this._bpm > 0 ? this._bpm : '--';
        if (bpmStat) {
            const color = ZONE_COLORS[this._zone] || 'var(--primary-cyan)';
            bpmStat.style.borderColor = color;
            bpmStat.style.boxShadow = '0 0 12px ' + color;
            bpmEl.style.color = color;
            bpmEl.style.textShadow = '0 0 8px ' + color;
        }
        const effEl = document.getElementById('hud-effort');
        const effStat = document.getElementById('hud-effort-stat');
        if (effEl && effStat) {
            effEl.innerText = Math.round(this._effort * 100) + '%';
            const ec = this._effort < 0.4 ? 'var(--primary-cyan)' : this._effort < 0.7 ? 'var(--accent-yellow)' : '#ff3b3b';
            effStat.style.borderColor = ec;
            effStat.style.boxShadow = '0 0 12px ' + ec;
            effEl.style.color = ec;
            effEl.style.textShadow = '0 0 8px ' + ec;
        }
    },
    start() {
        if (this._timer) clearInterval(this._timer);
        this._unsub.forEach(fn => fn && fn());
        this._unsub = [];

        this._elapsed = 0; this._reps = 0; this._score = 0; this._effort = 0; this._paused = false;
        this._render();
        document.getElementById('motion-hud').classList.add('active');

        this._timer = setInterval(() => { if (!this._paused) { this._elapsed++; this._render(); } }, 1000);

        if (typeof motionBus !== 'undefined') {
            this._unsub.push(motionBus.on('reps', (n) => {
                this._reps = n; this._render();
                const el = document.getElementById('hud-reps').parentElement;
                el.classList.remove('rep-pulse'); void el.offsetWidth; el.classList.add('rep-pulse');
            }));
            this._unsub.push(motionBus.on('game:score', (s) => { this._score = s; this._render(); }));
        }
        if (typeof rppgEstimator !== 'undefined') {
            this._unsub.push(rppgEstimator.onUpdate(({ bpm, zone, confidence }) => {
                if (confidence >= 0.3 || bpm > 0) { this._bpm = bpm; this._zone = zone; this._render(); }
            }));
        }
        if (typeof effortEstimator !== 'undefined') {
            this._unsub.push(effortEstimator.onUpdate((e) => { this._effort = e; this._render(); }));
        }
    },
    stop() {
        document.getElementById('motion-hud').classList.remove('active');
        if (this._timer) clearInterval(this._timer);
        this._timer = null;
        this._paused = false;
        this._unsub.forEach(fn => fn && fn());
        this._unsub = [];
    }
};

// ------------------------------------------
// Step-Back Countdown, Pause/Resume & Live Move Feedback Badge
// ------------------------------------------
let _gameDesiredPaused = false;
let _gameUserPaused = false;
let _countdownTimer = null;
let _countdownDoneCb = null;
let _moveBadgeTimer = null;

function setGameDesiredPaused(paused) {
    _gameDesiredPaused = !!paused;
    if (typeof motionBus !== 'undefined') {
        motionBus.sendControl(_gameDesiredPaused ? 'pause' : 'resume');
    }
}

function focusGameFrame() {
    try {
        const frame = document.getElementById('game-frame');
        if (frame && frame.contentWindow) frame.contentWindow.focus();
    } catch (e) {}
}

// Keep newly loaded iframes synced to desired pause state (prevents running during countdown/rest).
if (typeof motionBus !== 'undefined') {
    motionBus.on('game:ready', () => {
        motionBus.sendControl(_gameDesiredPaused ? 'pause' : 'resume');
        if (!_gameDesiredPaused) focusGameFrame();
    });

    // Live "Move Detected!" neon badge on the tracking rail
    motionBus.on('*', (evt) => {
        if (_gameDesiredPaused || !motionBus.edgeMap || !motionBus.edgeMap[evt]) return;
        const badge = document.getElementById('live-move-badge');
        if (!badge) return;
        const label = MOVE_LABELS[evt] || evt.toUpperCase();
        badge.innerText = '⚡ ' + label + '!';
        badge.classList.remove('flash');
        void badge.offsetWidth;
        badge.classList.add('flash');
        if (_moveBadgeTimer) clearTimeout(_moveBadgeTimer);
        _moveBadgeTimer = setTimeout(() => {
            badge.classList.remove('flash');
            badge.innerText = window.KEYBOARD_MODE ? '⌨ KEYBOARD MODE' : 'READY · MOVE TO PLAY';
        }, 900);
    });
}

function _clearCountdown() {
    if (_countdownTimer) { clearInterval(_countdownTimer); _countdownTimer = null; }
    const ov = document.getElementById('game-countdown');
    if (ov) ov.classList.remove('active');
}

function _finishCountdown() {
    _clearCountdown();
    const cb = _countdownDoneCb;
    _countdownDoneCb = null;
    setGameDesiredPaused(false);
    MotionHUD.setPaused(false);
    if (typeof GameAudio !== 'undefined') GameAudio.setPaused(false);
    focusGameFrame();
    if (typeof cb === 'function') cb();
}

function skipCountdown() {
    if (!_countdownTimer) return;
    if (typeof audio !== 'undefined') audio.playCountdown(true);
    _finishCountdown();
}

function startStepBackCountdown(seconds, onDone) {
    _clearCountdown();
    const ov = document.getElementById('game-countdown');
    const numEl = document.getElementById('countdown-num');
    const promptEl = document.getElementById('countdown-prompt');
    if (!ov || !numEl || !seconds || seconds <= 0) {
        setGameDesiredPaused(false);
        MotionHUD.setPaused(false);
        if (typeof GameAudio !== 'undefined') GameAudio.setPaused(false);
        focusGameFrame();
        if (typeof onDone === 'function') onDone();
        return;
    }

    _countdownDoneCb = onDone || null;
    setGameDesiredPaused(true);
    MotionHUD.setPaused(true);
    if (typeof GameAudio !== 'undefined') GameAudio.setPaused(true);

    if (promptEl) {
        promptEl.innerText = window.KEYBOARD_MODE ? 'GET READY · KEYBOARD CONTROLS' : 'STEP BACK INTO FRAME';
    }

    let left = seconds;
    const paint = (text, isGo) => {
        numEl.innerText = text;
        numEl.classList.toggle('go', !!isGo);
        numEl.style.animation = 'none';
        void numEl.offsetWidth;
        numEl.style.animation = '';
        if (typeof audio !== 'undefined' && typeof audio.playCountdown === 'function') {
            audio.playCountdown(!!isGo);
        }
    };

    ov.classList.add('active');
    paint(String(left), false);

    _countdownTimer = setInterval(() => {
        left--;
        if (left > 0) {
            paint(String(left), false);
        } else {
            paint('GO!', true);
            clearInterval(_countdownTimer);
            _countdownTimer = null;
            setTimeout(() => _finishCountdown(), 420);
        }
    }, 850);
}

function togglePauseMVP() {
    // Ignore pause toggle while countdown or circuit rest breather is showing
    const cd = document.getElementById('game-countdown');
    const br = document.getElementById('circuit-breather');
    if ((cd && cd.classList.contains('active')) || (br && br.classList.contains('active'))) return;

    _gameUserPaused = !_gameUserPaused;
    const ov = document.getElementById('game-pause-overlay');
    const btn = document.getElementById('btn-pause-mvp');
    if (ov) ov.classList.toggle('active', _gameUserPaused);
    if (btn) {
        btn.innerText = _gameUserPaused ? '▶ RESUME' : '⏸ PAUSE';
        btn.classList.toggle('green', _gameUserPaused);
    }
    setGameDesiredPaused(_gameUserPaused);
    MotionHUD.setPaused(_gameUserPaused);
    if (typeof GameAudio !== 'undefined') GameAudio.setPaused(_gameUserPaused);
    if (typeof setCircuitPaused === 'function') setCircuitPaused(_gameUserPaused);
    if (typeof audio !== 'undefined') audio.playClick();
    if (!_gameUserPaused) focusGameFrame();
}

window.addEventListener('keydown', (e) => {
    const screenGame = document.getElementById('screen-game');
    if (!screenGame || !screenGame.classList.contains('active')) return;
    if (e.code === 'Space' && _countdownTimer) {
        e.preventDefault();
        skipCountdown();
    } else if (e.code === 'Escape') {
        e.preventDefault();
        togglePauseMVP();
    }
});

function launchMVP(filename, opts) {
    // Gentle one-time nudge: an uncalibrated single-game launch offers calibration first (skipped in Keyboard Mode).
    if (!window.KEYBOARD_MODE && typeof poseDetector !== 'undefined' && !(poseDetector.baselines && poseDetector.baselines.calibrated)
        && !window.__calibNudged && typeof app !== 'undefined') {
        window.__calibNudged = true;
        if (confirm('For the most accurate motion control, calibrate first (~30s). Calibrate now?\n\n(Press Cancel to play without calibrating.)')) {
            app.goToCalibration();
            return;
        }
    }
    if (typeof app !== 'undefined') {
        app.showScreen('game');
    } else {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        document.getElementById('screen-game').classList.add('active');
    }

    // Reset pause UI state cleanly
    _gameUserPaused = false;
    const pauseOv = document.getElementById('game-pause-overlay');
    if (pauseOv) pauseOv.classList.remove('active');
    const pauseBtn = document.getElementById('btn-pause-mvp');
    if (pauseBtn) { pauseBtn.innerText = '⏸ PAUSE'; pauseBtn.classList.remove('green'); }

    const badge = document.getElementById('live-move-badge');
    if (badge) {
        badge.classList.remove('flash');
        badge.innerText = window.KEYBOARD_MODE ? '⌨ KEYBOARD MODE' : 'READY · MOVE TO PLAY';
    }

    const meta = GAME_META[filename] || { title: 'FIT-ARCADE', ar: 1.3333 };
    const stage = document.getElementById('game-stage');
    if (stage) stage.style.setProperty('--ar-num', meta.ar);
    const titleEl = document.getElementById('hud-title');
    if (titleEl) titleEl.innerText = meta.title;

    const instr = document.getElementById('game-instructions-text');
    if (instr) instr.innerHTML =
        '<p style="color: var(--primary-neon-pink); margin-bottom: 0.6rem;">HOW TO PLAY</p>' +
        '<p style="color: #fff; line-height: 1.6;">' + (meta.moves || 'Move in front of the camera to play.') + '</p>';

    const demoCv = document.getElementById('move-demo-canvas');
    if (typeof MoveDemo !== 'undefined' && demoCv) {
        MoveDemo.init(demoCv);
        MoveDemo.start();
        const pm = GAME_PRIMARY_MOVE[filename] || 'idle';
        showExpectedMove(pm);
    }

    // Start single-game workout tracking so standalone play earns XP, streak & summary card too!
    const inCircuit = typeof circuitActive !== 'undefined' && circuitActive;
    if (!inCircuit && typeof WorkoutSession !== 'undefined') {
        WorkoutSession.start(meta.title);
        WorkoutSession.countGame();
    }

    const countdownSec = (opts && typeof opts.countdownSec === 'number')
        ? opts.countdownSec
        : (window.KEYBOARD_MODE ? 2 : 3);
    setGameDesiredPaused(countdownSec > 0);

    const frame = document.getElementById('game-frame');
    frame.src = filename;

    if (typeof motionBus !== 'undefined') motionBus.attachFrame(frame);
    if (typeof GameAudio !== 'undefined') GameAudio.start(filename);
    if (window.__researchOn && typeof DataLogger !== 'undefined') DataLogger.start({ game: filename });
    MotionHUD.start();
    if (typeof DifficultyController !== 'undefined') DifficultyController.start();

    startStepBackCountdown(countdownSec, opts && opts.onCountdownDone);
}

function quitMVP() {
    _clearCountdown();
    _gameUserPaused = false;
    setGameDesiredPaused(false);
    const pauseOv = document.getElementById('game-pause-overlay');
    if (pauseOv) pauseOv.classList.remove('active');
    const pauseBtn = document.getElementById('btn-pause-mvp');
    if (pauseBtn) { pauseBtn.innerText = '⏸ PAUSE'; pauseBtn.classList.remove('green'); }

    const wasCircuit = typeof circuitActive !== 'undefined' && circuitActive;
    let singleStats = null;
    if (wasCircuit) {
        if (typeof stopCircuitIfActive === 'function') stopCircuitIfActive();
    } else if (typeof WorkoutSession !== 'undefined' && WorkoutSession.active) {
        WorkoutSession.captureScore();
        singleStats = WorkoutSession.end();
    }

    document.getElementById('game-frame').src = '';

    if (typeof motionBus !== 'undefined') motionBus.detachFrame();
    if (typeof GameAudio !== 'undefined') GameAudio.stop();
    if (typeof DataLogger !== 'undefined') DataLogger.stop();
    MotionHUD.stop();
    if (typeof DifficultyController !== 'undefined') DifficultyController.stop();
    if (typeof MoveDemo !== 'undefined') MoveDemo.stop();

    // Reward single-game workouts with XP, streak, history & shareable summary card!
    if (singleStats && (singleStats.elapsed >= 5 || singleStats.reps > 0 || singleStats.score > 0)
        && typeof recordWorkout === 'function' && typeof populateSummary === 'function') {
        const prog = recordWorkout(singleStats);
        populateSummary(singleStats, prog);
        if (typeof renderProgress === 'function') renderProgress();
        if (typeof app !== 'undefined') app.showScreen('summary');
        else {
            document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
            document.getElementById('screen-summary').classList.add('active');
        }
        return;
    }

    if (typeof app !== 'undefined') {
        app.showScreen('home');
    } else {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        document.getElementById('screen-home').classList.add('active');
    }
}

// ==========================================================
// BIOMETRIC PROFILE — personalize HR zones (maxHR = 220 - age) + effort model.
// ==========================================================
(function initProfile() {
    let prof = {};
    try { prof = JSON.parse(localStorage.getItem('fitarcade.profile') || '{}'); } catch (e) {}
    const ageEl = document.getElementById('input-age');
    const restEl = document.getElementById('input-resthr');
    const fitEl = document.getElementById('input-fitness');
    const paceEl = document.getElementById('pace-readout');
    const hEl = document.getElementById('input-height');
    const wEl = document.getElementById('input-weight');
    const bmiEl = document.getElementById('bmi-readout');
    if (prof.age && ageEl) ageEl.value = prof.age;
    if (prof.restHR && restEl) restEl.value = prof.restHR;
    if (prof.fitness && fitEl) fitEl.value = prof.fitness;
    if (prof.heightCm && hEl) hEl.value = prof.heightCm;
    if (prof.weightKg && wEl) wEl.value = prof.weightKg;

    const apply = () => {
        const age = ageEl ? parseInt(ageEl.value, 10) : 30;
        const rest = restEl ? parseInt(restEl.value, 10) : 65;
        const fit = fitEl ? fitEl.value : 'intermediate';
        const heightCm = hEl && hEl.value ? parseInt(hEl.value, 10) : null;
        const weightKg = wEl && wEl.value ? parseInt(wEl.value, 10) : null;
        if (typeof rppgEstimator !== 'undefined') { rppgEstimator.setAge(age); rppgEstimator.setRestHR(rest); }
        const basePace = computeBasePace(age, rest, fit);
        if (typeof DifficultyController !== 'undefined') DifficultyController.basePace = basePace;
        if (paceEl) paceEl.innerText = basePace.toFixed(2) + 'x';

        let bmi = null;
        if (heightCm && weightKg) { const m = heightCm / 100; bmi = weightKg / (m * m); }
        if (bmiEl) bmiEl.innerText = bmi ? bmi.toFixed(1) + '  ·  ' + bmiClass(bmi) : '—';
        window.USER_WEIGHT_KG = weightKg || null;

        try { localStorage.setItem('fitarcade.profile', JSON.stringify({ age, restHR: rest, fitness: fit, heightCm, weightKg })); } catch (e) {}
        if (window.Cloud?.user) window.Cloud.saveProfile({ age, resting_hr: rest, fitness_level: fit, base_pace: basePace, height_cm: heightCm, weight_kg: weightKg });
    };
    if (ageEl) ageEl.addEventListener('change', apply);
    if (restEl) restEl.addEventListener('change', apply);
    if (fitEl) fitEl.addEventListener('change', apply);
    if (hEl) hEl.addEventListener('change', apply);
    if (wEl) wEl.addEventListener('change', apply);
    apply();
    if (typeof renderProgress === 'function') renderProgress();
    if (typeof renderPlan === 'function') renderPlan();
    if (typeof renderRhythmToggle === 'function') renderRhythmToggle();
})();

// ---- Research logging wiring (opt-in; drives js/data-logger.js) ----
(function initResearchLogging() {
    const toggle = document.getElementById('toggle-research-logging');
    const urlEl = document.getElementById('input-research-collector');
    const dlBtn = document.getElementById('btn-research-download');
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('fitarcade.research') || '{}'); } catch (e) {}

    window.__researchOn = !!saved.enabled;
    if (toggle) toggle.checked = window.__researchOn;
    if (urlEl && saved.url) urlEl.value = saved.url;
    if (typeof DataLogger !== 'undefined' && saved.url) DataLogger.setCollector(saved.url);

    const persist = () => {
        try { localStorage.setItem('fitarcade.research', JSON.stringify({ enabled: window.__researchOn, url: (urlEl && urlEl.value) || '' })); } catch (e) {}
    };
    if (toggle) toggle.addEventListener('change', () => {
        window.__researchOn = toggle.checked;
        if (!window.__researchOn && typeof DataLogger !== 'undefined') DataLogger.stop();
        persist();
    });
    if (urlEl) urlEl.addEventListener('change', () => {
        if (typeof DataLogger !== 'undefined') DataLogger.setCollector(urlEl.value);
        persist();
    });
    if (dlBtn) dlBtn.addEventListener('click', () => {
        if (typeof DataLogger !== 'undefined') DataLogger.download();
    });
})();
