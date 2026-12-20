/**
 * Circuit Runner — sequences FIT-ARCADE's 7 games into a structured
 * Warm-Up → HIIT → Cool-Down full-body workout with configurable total
 * duration, random vs. rhythmic pacing, and session-level stat tracking.
 */

const CIRCUIT_PRESETS = {
    full: {
        id: 'full',
        label: 'FULL-BODY',
        name: 'FULL-BODY INTERMEDIATE',
        phases: [
            { name: 'WARM-UP', color: 'var(--success-green)', work: 30, rest: 12, target: 0.40, games: [
                { file: 'games/jetpack-flappy.html',   exercise: 'ARM FLAPS & BLASTS',      target: 'Shoulders / Upper Back' },
                { file: 'games/hoverboard-alley.html', exercise: 'CONTINUOUS LEAN CARVES',  target: 'Obliques / Balance' },
                { file: 'games/industrial-rope.html',  exercise: 'LAT PULLS & HIGH KNEES',  target: 'Back / Biceps / Cardio' }
            ]},
            { name: 'HIIT', color: 'var(--primary-neon-pink)', work: 38, rest: 18, target: 0.62, games: [
                { file: 'games/rooftop-runner.html', exercise: 'PARKOUR HIIT (JUMP / SLIDE / PUNCH)', target: 'Legs / Full Body' },
                { file: 'games/street-brawler.html', exercise: '5-MOVE COMBAT (JAB / UPPERCUT / KICK)', target: 'Upper Body / Core' },
                { file: 'games/wall-climber.html',   exercise: 'WALL LEAPS & GUARD BLOCKS',           target: 'Shoulders / Plyo' },
                { file: 'games/cyber-train.html',    exercise: 'SUPERMAN THRUSTS & SQUAT HOLDS',      target: 'Chest / Core / Legs' }
            ]},
            { name: 'COOL-DOWN', color: 'var(--primary-cyan)', work: 45, rest: 10, target: 0.25, games: [
                { file: 'games/resonance-sanctuary.html', exercise: 'rPPG HEART RATE & 5× AUM BREATH', target: 'Autonomic Recovery' }
            ]}
        ]
    },
    upper: {
        id: 'upper',
        label: 'UPPER HIIT',
        name: 'UPPER BODY & BACK HIIT',
        phases: [
            { name: 'WARM-UP', color: 'var(--success-green)', work: 30, rest: 10, target: 0.42, games: [
                { file: 'games/jetpack-flappy.html',  exercise: 'ARM FLAPS & BLASTS',     target: 'Shoulders / Upper Back' },
                { file: 'games/industrial-rope.html', exercise: 'LAT PULL-DOWNS & CURLS', target: 'Lats / Biceps' }
            ]},
            { name: 'HIIT', color: 'var(--primary-neon-pink)', work: 40, rest: 16, target: 0.65, games: [
                { file: 'games/street-brawler.html', exercise: 'JAB / UPPERCUT / GUARD',   target: 'Arms / Chest / Core' },
                { file: 'games/wall-climber.html',   exercise: 'PIPE CLIMBS & GUARD',      target: 'Shoulders / Back' },
                { file: 'games/cyber-train.html',    exercise: 'SUPERMAN CHEST THRUSTS',   target: 'Chest / Core' }
            ]}
        ]
    },
    lower: {
        id: 'lower',
        label: 'LEGS & CARDIO',
        name: 'LEGS, CORE & CARDIO BLAST',
        phases: [
            { name: 'WARM-UP', color: 'var(--success-green)', work: 30, rest: 10, target: 0.42, games: [
                { file: 'games/hoverboard-alley.html', exercise: 'CONTINUOUS LEAN CARVES', target: 'Obliques / Balance' },
                { file: 'games/industrial-rope.html',  exercise: 'HIGH KNEES CARDIO',      target: 'Hip Flexors / Cardio' }
            ]},
            { name: 'HIIT', color: 'var(--primary-neon-pink)', work: 40, rest: 16, target: 0.65, games: [
                { file: 'games/rooftop-runner.html', exercise: 'JUMPS & SQUAT SLIDES', target: 'Quads / Glutes' },
                { file: 'games/cyber-train.html',    exercise: 'WIDE SUMO SQUAT HOLDS', target: 'Legs / Core' }
            ]},
            { name: 'COOL-DOWN', color: 'var(--primary-cyan)', work: 40, rest: 8, target: 0.25, games: [
                { file: 'games/resonance-sanctuary.html', exercise: 'rPPG & AUM RECOVERY', target: 'Heart-Rate Drop' }
            ]}
        ]
    },
    desk: {
        id: 'desk',
        label: 'DESK RESET',
        name: '5-MIN SEATED-FRIENDLY DESK RESET',
        phases: [
            { name: 'MOBILITY', color: 'var(--success-green)', work: 30, rest: 10, target: 0.38, games: [
                { file: 'games/jetpack-flappy.html', exercise: 'SHOULDER ARM FLAPS', target: 'Posture / Delts' },
                { file: 'games/street-brawler.html', exercise: 'UPPER BODY JABS',    target: 'Circulation / Arms' }
            ]},
            { name: 'BREATHE', color: 'var(--primary-cyan)', work: 45, rest: 8, target: 0.22, games: [
                { file: 'games/resonance-sanctuary.html', exercise: '5× AUM STRESS RESET', target: 'Focus / Calm HR' }
            ]}
        ]
    },
    zen: {
        id: 'zen',
        label: 'ZEN FLOW',
        name: 'GENTLE BALANCE & AUM COOL-DOWN',
        phases: [
            { name: 'FLOW', color: 'var(--success-green)', work: 30, rest: 10, target: 0.30, games: [
                { file: 'games/hoverboard-alley.html', exercise: 'GENTLE TORSO BALANCE', target: 'Core Mobility' }
            ]},
            { name: 'SANCTUARY', color: 'var(--primary-cyan)', work: 60, rest: 8, target: 0.20, games: [
                { file: 'games/resonance-sanctuary.html', exercise: 'rPPG HEART RATE & 5× AUM', target: 'Vagal Recovery' }
            ]}
        ]
    }
};

const ALL_CIRCUIT_STAGES = [
    { file: 'games/jetpack-flappy.html',      exercise: 'ARM FLAPS & BLASTS',            target: 'Shoulders / Upper Back', phase: 'WARM-UP' },
    { file: 'games/hoverboard-alley.html',    exercise: 'CONTINUOUS LEAN CARVES',        target: 'Obliques / Balance',     phase: 'WARM-UP' },
    { file: 'games/industrial-rope.html',     exercise: 'LAT PULLS & HIGH KNEES',        target: 'Back / Biceps / Cardio', phase: 'WARM-UP' },
    { file: 'games/rooftop-runner.html',      exercise: 'PARKOUR HIIT',                  target: 'Legs / Full Body',       phase: 'HIIT' },
    { file: 'games/street-brawler.html',      exercise: '5-MOVE COMBAT',                 target: 'Upper Body / Core',      phase: 'HIIT' },
    { file: 'games/wall-climber.html',        exercise: 'WALL LEAPS & GUARD BLOCKS',     target: 'Shoulders / Plyo',       phase: 'HIIT' },
    { file: 'games/cyber-train.html',         exercise: 'SUPERMAN THRUSTS & SQUATS',     target: 'Chest / Core / Legs',    phase: 'HIIT' },
    { file: 'games/mainframe-boss.html',      exercise: 'VEX-9 BOSS SHOWDOWN',           target: 'Full-Body Boss',         phase: 'HIIT' },
    { file: 'games/resonance-sanctuary.html', exercise: 'rPPG HEART RATE & 5× AUM',      target: 'Autonomic Recovery',     phase: 'COOL-DOWN' }
];

function loadCustomStageFiles() {
    try {
        const arr = JSON.parse(localStorage.getItem('fitarcade.customStages') || 'null');
        if (Array.isArray(arr) && arr.length > 0) return arr;
    } catch (_) {}
    return ['games/jetpack-flappy.html', 'games/rooftop-runner.html', 'games/street-brawler.html', 'games/resonance-sanctuary.html'];
}

function buildCustomProgram(selectedFiles) {
    const set = new Set(selectedFiles && selectedFiles.length ? selectedFiles : loadCustomStageFiles());
    const phaseMeta = {
        'WARM-UP':   { color: 'var(--success-green)',    work: 30, rest: 10, target: 0.40 },
        'HIIT':      { color: 'var(--primary-neon-pink)', work: 38, rest: 16, target: 0.62 },
        'COOL-DOWN': { color: 'var(--primary-cyan)',     work: 45, rest: 8,  target: 0.25 }
    };
    const phases = [];
    for (const pName of ['WARM-UP', 'HIIT', 'COOL-DOWN']) {
        const games = ALL_CIRCUIT_STAGES.filter(s => s.phase === pName && set.has(s.file));
        if (games.length) phases.push(Object.assign({ name: pName, games }, phaseMeta[pName]));
    }
    return { id: 'custom', label: 'CUSTOM', name: 'CUSTOM CIRCUIT', phases };
}

let activeCircuitPreset = (() => {
    try {
        const saved = localStorage.getItem('fitarcade.circuitPreset');
        if (saved === 'custom' || (saved && CIRCUIT_PRESETS[saved])) return saved;
    } catch (_) {}
    return 'full';
})();

let WORKOUT_PROGRAM = activeCircuitPreset === 'custom' ? buildCustomProgram() : CIRCUIT_PRESETS[activeCircuitPreset];

function setCircuitPreset(presetId) {
    if (presetId === 'custom') {
        activeCircuitPreset = 'custom';
        WORKOUT_PROGRAM = buildCustomProgram();
    } else if (CIRCUIT_PRESETS[presetId]) {
        activeCircuitPreset = presetId;
        WORKOUT_PROGRAM = CIRCUIT_PRESETS[presetId];
    } else {
        return;
    }
    try { localStorage.setItem('fitarcade.circuitPreset', activeCircuitPreset); } catch (_) {}
    if (typeof audio !== 'undefined') audio.playClick();
    renderCircuitPresets();
    renderCustomStagePicker();
    renderPlan();
}

function toggleCustomStage(file, checked) {
    const cur = new Set(loadCustomStageFiles());
    if (checked) cur.add(file);
    else if (cur.size > 1) cur.delete(file); // Always keep at least 1 stage
    const list = Array.from(cur);
    try { localStorage.setItem('fitarcade.customStages', JSON.stringify(list)); } catch (_) {}
    activeCircuitPreset = 'custom';
    WORKOUT_PROGRAM = buildCustomProgram(list);
    try { localStorage.setItem('fitarcade.circuitPreset', 'custom'); } catch (_) {}
    renderCircuitPresets();
    renderCustomStagePicker();
    renderPlan();
}

function renderCustomStagePicker() {
    const box = document.getElementById('custom-stage-picker');
    if (!box) return;
    box.style.display = activeCircuitPreset === 'custom' ? 'grid' : 'none';
    if (activeCircuitPreset !== 'custom') return;
    const selected = new Set(loadCustomStageFiles());
    box.innerHTML = ALL_CIRCUIT_STAGES.map(st => {
        const title = (typeof GAME_META !== 'undefined' && GAME_META[st.file] && GAME_META[st.file].title) || st.exercise;
        const on = selected.has(st.file);
        return `<label class="stage-pick-chip ${on ? 'on' : ''}">
            <input type="checkbox" ${on ? 'checked' : ''} onchange="toggleCustomStage('${st.file}', this.checked)">
            <span>${title}</span>
        </label>`;
    }).join('');
}

function renderCircuitPresets() {
    const host = document.getElementById('circuit-preset-pills');
    if (!host) return;
    host.querySelectorAll('.preset-pill').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.preset === activeCircuitPreset);
    });
    renderCustomStagePicker();
}

let circuitActive = false;
let circuitPaused = false;
let circuitInterval = null;
let workoutSteps = [];
let workoutStepIndex = 0;

// ---- Customizable total workout length ----
// Each game's WORK time and REST time scale proportionally to fit the chosen duration.
const DUR_MIN = 2, DUR_MAX = 30;
const MIN_WORK = 8, MIN_REST = 4;

function formatTime(seconds) {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
}

function programBaseTotalSec() {
    let t = 0;
    WORKOUT_PROGRAM.phases.forEach(ph => ph.games.forEach(() => { t += ph.work + ph.rest; }));
    return t;
}

let circuitTargetMin = (() => {
    const saved = parseFloat(localStorage.getItem('fitarcade.durationMin'));
    if (saved >= DUR_MIN && saved <= DUR_MAX) return Math.round(saved);
    return Math.max(DUR_MIN, Math.round(programBaseTotalSec() / 60));
})();

function circuitScale() {
    const base = programBaseTotalSec();
    return base > 0 ? (circuitTargetMin * 60) / base : 1;
}

function scaledWork(phaseWork) { return Math.max(MIN_WORK, Math.round(phaseWork * circuitScale())); }
function scaledRest(phaseRest) { return Math.max(MIN_REST, Math.round(phaseRest * circuitScale())); }

function setCircuitDuration(min) {
    circuitTargetMin = Math.max(DUR_MIN, Math.min(DUR_MAX, Math.round(min || circuitTargetMin)));
    const inp = document.getElementById('input-duration');
    if (inp) inp.value = circuitTargetMin;
    try { localStorage.setItem('fitarcade.durationMin', String(circuitTargetMin)); } catch (e) {}
    renderPlan();
}

function onDurationChange() {
    const inp = document.getElementById('input-duration');
    setCircuitDuration(inp ? parseFloat(inp.value) : circuitTargetMin);
}

function adjustDuration(delta) { setCircuitDuration(circuitTargetMin + delta); }

// ---- Movement style: rhythmic (beat-synced obstacles) vs random (game-driven) ----
window.RHYTHM_MODE = (localStorage.getItem('fitarcade.rhythmMode') === 'rhythmic') ? 'rhythmic' : 'random';

function setRhythmMode(mode) {
    window.RHYTHM_MODE = (mode === 'rhythmic') ? 'rhythmic' : 'random';
    try { localStorage.setItem('fitarcade.rhythmMode', window.RHYTHM_MODE); } catch (e) {}
    if (typeof audio !== 'undefined') audio.playClick();
    renderRhythmToggle();
    // If a game is already running, apply the change immediately.
    if (typeof GameAudio !== 'undefined' && GameAudio._active) GameAudio.broadcastRhythm();
}

function renderRhythmToggle() {
    const seg = document.getElementById('mmc-seg');
    if (!seg) return;
    seg.querySelectorAll('.mmc-opt').forEach(b => {
        b.classList.toggle('active', b.dataset.mode === window.RHYTHM_MODE);
    });
}

function buildWorkoutSteps(program) {
    const steps = [];
    program.phases.forEach(phase => {
        phase.games.forEach((g, gi) => {
            steps.push({
                phase: phase.name, phaseColor: phase.color,
                work: scaledWork(phase.work), rest: scaledRest(phase.rest),
                file: g.file, exercise: g.exercise, target: g.target,
                effortTarget: phase.target,
                phaseStart: gi === 0
            });
        });
    });
    return steps;
}

// ---- Workout stat tracker (feeds the shareable summary for BOTH circuits & single games) ----
const WorkoutSession = {
    active: false, stats: null, _unsub: [],
    start(programName) {
        this._unsub.forEach(f => f && f()); this._unsub = [];
        this.active = true;
        this.stats = {
            reps: 0, score: 0, startT: Date.now(), elapsed: 0,
            hrSum: 0, hrCount: 0, hrPeak: 0, games: 0, program: programName || WORKOUT_PROGRAM.name
        };
        if (typeof motionBus !== 'undefined')
            this._unsub.push(motionBus.on('rep', () => { this.stats.reps++; }));
        if (typeof rppgEstimator !== 'undefined')
            this._unsub.push(rppgEstimator.onUpdate(({ bpm, confidence }) => {
                if (bpm > 0 && confidence >= 0.3) {
                    this.stats.hrSum += bpm; this.stats.hrCount++;
                    this.stats.hrPeak = Math.max(this.stats.hrPeak, bpm);
                }
            }));
    },
    countGame() { if (this.stats) this.stats.games++; },
    captureScore() {
        if (this.stats && typeof motionBus !== 'undefined') {
            const sc = motionBus.gameScore || 0;
            this.stats.score += sc;
            if (typeof Store !== 'undefined' && typeof _activeGameFile !== 'undefined' && _activeGameFile && sc > 0) {
                Store.recordBestScore(_activeGameFile, sc);
            }
        }
    },
    end() {
        this.active = false;
        if (this.stats) this.stats.elapsed = Math.round((Date.now() - this.stats.startT) / 1000);
        this._unsub.forEach(f => f && f()); this._unsub = [];
        return this.stats;
    }
};

// ---- Phased circuit runner ----
// The circuit begins with calibration unless running in Keyboard Mode.
function startWorkoutFlow() {
    if (typeof audio !== 'undefined') { audio.init(); audio.playClick(); }
    if (!window.KEYBOARD_MODE && typeof app !== 'undefined' && typeof app.goToCalibration === 'function') {
        app.pendingCircuit = true;
        app.goToCalibration();
    } else {
        startCircuit();
    }
}

function startCircuit() {
    circuitActive = true;
    circuitPaused = false;
    workoutSteps = buildWorkoutSteps(WORKOUT_PROGRAM);
    workoutStepIndex = 0;
    WorkoutSession.start(WORKOUT_PROGRAM.name);
    runWorkStep();
}

function setCircuitPaused(paused) {
    circuitPaused = !!paused;
}

function stopCircuitIfActive() {
    if (!circuitActive) return;
    clearInterval(circuitInterval);
    circuitActive = false;
    circuitPaused = false;
    WorkoutSession.end();
    const hud = document.getElementById('circuit-hud');
    const breather = document.getElementById('circuit-breather');
    if (hud) hud.classList.remove('active');
    if (breather) breather.classList.remove('active');
}

function runWorkStep() {
    clearInterval(circuitInterval);
    const step = workoutSteps[workoutStepIndex];
    const startTimer = () => {
        let timeLeft = step.work;
        const hudTimer = document.getElementById('circuit-timer');
        if (hudTimer) hudTimer.innerText = formatTime(timeLeft);
        circuitInterval = setInterval(() => {
            if (circuitPaused) return;
            timeLeft--;
            if (hudTimer) hudTimer.innerText = formatTime(timeLeft);
            if (timeLeft <= 0) {
                WorkoutSession.captureScore();
                workoutStepIndex++;
                if (workoutStepIndex >= workoutSteps.length) endCircuit();
                else runRestStep();
            }
        }, 1000);
    };

    launchMVP(step.file, { countdownSec: workoutStepIndex === 0 ? 3 : 2, onCountdownDone: startTimer });
    WorkoutSession.countGame();
    if (typeof DifficultyController !== 'undefined') DifficultyController.setTarget(step.effortTarget);

    const titleEl = document.getElementById('hud-title');
    if (titleEl) titleEl.innerHTML = '<span style="color:' + step.phaseColor + '">' + step.phase + '</span> &middot; ' + step.exercise;

    const hud = document.getElementById('circuit-hud');
    const hudTimer = document.getElementById('circuit-timer');
    const hudLabel = document.querySelector('#circuit-hud .circuit-hud-label');
    document.getElementById('circuit-breather').classList.remove('active');
    hud.classList.add('active');
    if (hudLabel) hudLabel.innerText = step.phase + ' · WORK';
    if (hudTimer) hudTimer.innerText = formatTime(step.work);
}

function runRestStep() {
    clearInterval(circuitInterval);
    const next = workoutSteps[workoutStepIndex];

    if (typeof GameAudio !== 'undefined') GameAudio.stop();
    if (typeof setGameDesiredPaused === 'function') setGameDesiredPaused(true); // freeze preloaded next game behind breather!
    document.getElementById('circuit-hud').classList.remove('active');
    document.getElementById('circuit-breather').classList.add('active');

    const title = document.querySelector('#circuit-breather .breather-title');
    if (title) {
        if (next.phaseStart) { title.innerText = 'NEXT PHASE: ' + next.phase; title.style.color = next.phaseColor; }
        else { title.innerText = 'REST & RECOVER'; title.style.color = ''; }
    }
    document.getElementById('breather-next-game').innerText = next.exercise + '  ·  ' + next.target;
    document.getElementById('game-frame').src = next.file;

    let timeLeft = next.rest;
    const bt = document.getElementById('breather-timer');
    bt.innerText = formatTime(timeLeft);
    circuitInterval = setInterval(() => {
        if (circuitPaused) return;
        timeLeft--;
        bt.innerText = formatTime(timeLeft);
        if (timeLeft <= 0) runWorkStep();
    }, 1000);
}

function endCircuit() {
    clearInterval(circuitInterval);
    circuitActive = false;
    document.getElementById('circuit-hud').classList.remove('active');
    document.getElementById('circuit-breather').classList.remove('active');
    if (typeof GameAudio !== 'undefined') GameAudio.stop();
    if (typeof DataLogger !== 'undefined') DataLogger.stop();

    const stats = WorkoutSession.end();

    // Tear down game + HUD without bouncing to home.
    document.getElementById('game-frame').src = '';
    if (typeof motionBus !== 'undefined') motionBus.detachFrame();
    MotionHUD.stop();
    if (typeof DifficultyController !== 'undefined') DifficultyController.stop();
    if (typeof MoveDemo !== 'undefined') MoveDemo.stop();

    const prog = recordWorkout(stats);
    populateSummary(stats, prog);
    renderProgress();
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById('screen-summary').classList.add('active');
}

// ---- Home "Today's Plan" card (built from WORKOUT_PROGRAM) ----
function renderPlan() {
    const host = document.getElementById('plan-phases');
    if (!host || typeof WORKOUT_PROGRAM === 'undefined') return;
    let total = 0;
    let stageCount = 0;
    host.innerHTML = WORKOUT_PROGRAM.phases.map(phase => {
        const w = scaledWork(phase.work), r = scaledRest(phase.rest);
        phase.games.forEach(() => { total += w + r; stageCount++; });
        const ex = phase.games.map(g =>
            '<div class="plan-ex"><span>' + g.exercise + '</span><small>' + g.target + '</small></div>'
        ).join('');
        return '<div class="plan-phase" style="--phase-color:' + phase.color + '">' +
            '<div class="plan-phase-name">' + phase.name + ' &middot; ' + w + 's work</div>' + ex + '</div>';
    }).join('');
    const durEl = document.getElementById('plan-duration');
    if (durEl) durEl.innerText = '~' + Math.max(1, Math.round(total / 60)) + ' MIN';
    const countEl = document.getElementById('plan-stage-count');
    if (countEl) countEl.innerText = stageCount + (stageCount === 1 ? ' STAGE' : ' STAGES');
    const inp = document.getElementById('input-duration');
    if (inp && document.activeElement !== inp) inp.value = circuitTargetMin;
    renderCircuitPresets();
}
