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
    armFlap: 'ARM FLAP / FLY', latPull: 'ROPE PULL-DOWN',
    leanLeft: 'LEAN LEFT', leanRight: 'LEAN RIGHT', idle: 'GET READY'
};

// Each game's default move to show before the first live cue arrives (derived from js/games-registry.js).
const GAME_PRIMARY_MOVE = (typeof GamesRegistry !== 'undefined')
    ? GamesRegistry.toPrimaryMoveMap()
    : { 'games/rooftop-runner.html': 'jump' };

// Show the demanded move on the pose-coach, then relax back to idle so it
// only animates a move WHEN one is actually needed (not a perpetual loop).
let _moveDemoIdleTimer = null;
function showExpectedMove(move) {
    if (!move) return;
    if (typeof MoveDemo !== 'undefined') MoveDemo.show(move);
    if (typeof LiveCoach !== 'undefined') LiveCoach.show(move);
    const dl = document.getElementById('move-demo-label');
    if (dl) dl.innerText = MOVE_LABELS[move] || move;
    if (_moveDemoIdleTimer) clearTimeout(_moveDemoIdleTimer);
    if (move !== 'idle') {
        _moveDemoIdleTimer = setTimeout(() => {
            if (typeof MoveDemo !== 'undefined') MoveDemo.show('idle');
            const fallback = (_activeGameFile && GAME_PRIMARY_MOVE[_activeGameFile]) || 'idle';
            if (typeof LiveCoach !== 'undefined') LiveCoach.show(fallback);
            const l = document.getElementById('move-demo-label');
            if (l) l.innerText = MOVE_LABELS[fallback] || 'GET READY';
        }, 2200);
    }
}

// Games broadcast the currently-expected move; drive the demo + its label.
window.addEventListener('message', (e) => {
    // Same origin and active-iframe checks as MotionBus game messages.
    if (typeof motionBus !== 'undefined' && !motionBus._isFromActiveGame(e)) return;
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

// Per-game presentation derived from the single registry (js/games-registry.js).
const GAME_META = (typeof GamesRegistry !== 'undefined')
    ? GamesRegistry.toMetaMap()
    : {};

let _activeGameFile = null;
let _arcadeFilter = 'all';

function _escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[ch]);
}

function _safeHttpUrl(u) {
    const s = String(u || '').trim();
    return /^https?:\/\/[^\s"'<>]+$/i.test(s) ? s : '';
}

function setArcadeFilter(mode) {
    _arcadeFilter = (mode === 'official' || mode === 'community') ? mode : 'all';
    document.querySelectorAll('.arcade-filter-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.arcadeFilter === _arcadeFilter);
    });
    renderGameGrid();
}

function openSubmitGameModal() {
    const m = document.getElementById('submit-game-modal');
    if (m) m.classList.add('active');
}

function closeSubmitGameModal() {
    const m = document.getElementById('submit-game-modal');
    if (m) m.classList.remove('active');
}

/** Render crisp 16-bit Arcade Cartridge Cards into #game-grid, adapting control chips to Exergame vs Keyboard mode. */
function renderGameGrid() {
    const grid = document.getElementById('game-grid');
    if (!grid) return;
    const allEntries = Object.entries(GAME_META);
    document.querySelectorAll('[data-game-count]').forEach((el) => {
        el.innerText = `${allEntries.length} GAMES`;
    });
    const entries = allEntries.filter(([, m]) => {
        if (_arcadeFilter === 'community') return !!m.community;
        if (_arcadeFilter === 'official') return !m.community;
        return true;
    });
    if (entries.length === 0 && _arcadeFilter === 'community') {
        grid.innerHTML = `
            <div class="community-empty-card">
                <h3>BE THE FIRST COMMUNITY DEVELOPER</h3>
                <p>No community-contributed cartridges published yet. Open Creator Studio to grab our official 16-bit Nova Sprite Kit, upload your game, and track live plays &amp; 1–5★ ratings.</p>
                <button type="button" class="btn-arcade yellow" onclick="openCreatorStudio('kit')">⚡ OPEN CREATOR STUDIO</button>
            </div>
        `;
        return;
    }
    const isKb = !!window.KEYBOARD_MODE;
    grid.innerHTML = entries.map(([file, m]) => {
        const chips = m.controls.slice(0, 3).map(c =>
            isKb
                ? `<span class="ctrl-chip"><kbd>${c.key}</kbd> ${c.short || c.action}</span>`
                : `<span class="ctrl-chip">${c.move}</span>`
        ).join('');
        const best = (typeof Store !== 'undefined' && typeof Store.getBestScore === 'function') ? Store.getBestScore(file) : 0;
        const bestBadge = best > 0 ? `<span class="game-best-pill">BEST ${best.toLocaleString()}</span>` : '';
        const communityBadge = m.community ? '<span class="game-community-pill">COMMUNITY</span>' : '';
        const cStats = (typeof CreatorStudioUI !== 'undefined') ? CreatorStudioUI.getCardStats(file) : null;
        const statsBits = [];
        if (cStats && cStats.plays > 0) statsBits.push(`▶ ${cStats.plays}`);
        if (cStats && cStats.ratingCount > 0) statsBits.push(`★ ${cStats.avgRating.toFixed(1)} (${cStats.ratingCount})`);
        const statsPill = statsBits.length ? `<div class="game-stats-row">${statsBits.join(' · ')}</div>` : '';
        let authorRow = '';
        if (m.author && m.author.name) {
            const safeName = _escapeHtml(m.author.name);
            const safeHandle = m.author.handle ? ` (@${_escapeHtml(m.author.handle)})` : '';
            const safeUrl = _safeHttpUrl(m.author.url);
            authorRow = safeUrl
                ? `<div class="game-author-row">by <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">${safeName}${safeHandle}</a></div>`
                : `<div class="game-author-row">by <span>${safeName}${safeHandle}</span></div>`;
        }
        return `
            <article class="game-card" style="--card-accent:${m.accent}" onclick="launchGameWithBriefing('${file}')" role="button" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();launchGameWithBriefing('${file}');}">
                <div class="game-card-banner" style="background-image:url('${m.banner}')">
                    <span class="game-target">${m.target}</span>
                    ${communityBadge}
                    ${bestBadge}
                    <span class="game-play-pill">PLAY</span>
                </div>
                <div class="game-card-body">
                    <h3 class="game-title">${m.title}</h3>
                    ${authorRow}
                    ${statsPill}
                    <p class="game-desc">${m.desc}</p>
                    <div class="game-ctrl-chips">${chips}</div>
                </div>
            </article>
        `;
    }).join('');
}

function refreshGameCardsMode() {
    renderGameGrid();
}

function renderControlTable(meta) {
    if (!meta || !meta.controls) return '<p>Play using your camera or keyboard.</p>';
    const isKb = !!window.KEYBOARD_MODE;
    const header = isKb ? 'KEYBOARD CONTROLS' : 'BODY MOVEMENTS';
    const rows = meta.controls.map(c =>
        `<div class="ctrl-row"><span class="ctrl-act">${c.action}</span><span class="ctrl-val">${isKb ? `<kbd>${c.key}</kbd>` : c.move}</span></div>`
    ).join('');
    return `<div class="ctrl-head">${header}</div><div class="ctrl-list">${rows}</div>`;
}

function refreshActiveGameInstructions() {
    if (!_activeGameFile) return;
    const instr = document.getElementById('game-instructions-text');
    if (instr && GAME_META[_activeGameFile]) {
        instr.innerHTML = renderControlTable(GAME_META[_activeGameFile]);
    }
    const badge = document.getElementById('live-move-badge');
    if (badge && !badge.classList.contains('flash')) {
        badge.innerText = window.KEYBOARD_MODE ? 'KEYBOARD MODE ACTIVE' : 'READY · MOVE TO PLAY';
    }
}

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
                if (typeof motionBus !== 'undefined' && typeof motionBus.sendBio === 'function') {
                    const rest = rppgEstimator.restHR || 65;
                    const targetHR = Math.min(105, Math.max(70, rest + 20));
                    motionBus.sendBio({ bpm, zone, confidence, restHR: rest, targetHR });
                }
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
    if ((typeof CutscenePlayer !== 'undefined' && CutscenePlayer.active) ||
        (typeof TransitionPlayer !== 'undefined' && TransitionPlayer.active) ||
        (typeof MissionBriefing !== 'undefined' && MissionBriefing.active)) {
        return;
    }
    try {
        const frame = document.getElementById('game-frame');
        if (frame && frame.contentWindow) frame.contentWindow.focus();
    } catch (e) {}
}

function launchGameWithBriefing(filename) {
    if (typeof MissionBriefing !== 'undefined' && MissionBriefing.open) {
        MissionBriefing.open(filename, { onStart: () => launchMVP(filename) });
    } else {
        launchMVP(filename);
    }
}

function openActiveBriefing() {
    if (!_activeGameFile || typeof MissionBriefing === 'undefined') return;
    const wasPaused = _gameUserPaused;
    setGameDesiredPaused(true);
    MissionBriefing.open(_activeGameFile, {
        force: true,
        onStart: () => {
            if (!wasPaused) {
                setGameDesiredPaused(false);
                focusGameFrame();
            }
        }
    });
}

// Keep newly loaded iframes synced to desired pause state (prevents running during countdown/rest).
if (typeof motionBus !== 'undefined') {
    motionBus.on('game:ready', () => {
        motionBus.sendControl(_gameDesiredPaused ? 'pause' : 'resume');
        if (!_gameDesiredPaused) focusGameFrame();
    });

    // Live "Move Detected!" neon badge on the tracking rail (filtered to active game moves)
    motionBus.on('*', (evt) => {
        if (_gameDesiredPaused || !motionBus.edgeMap || !motionBus.edgeMap[evt]) return;
        if (typeof motionBus.isMoveActive === 'function' && !motionBus.isMoveActive(evt)) return;
        const badge = document.getElementById('live-move-badge');
        if (!badge) return;
        const label = MOVE_LABELS[evt] || evt.toUpperCase();
        badge.innerText = label + '!';
        badge.classList.remove('flash');
        void badge.offsetWidth;
        badge.classList.add('flash');
        if (_moveBadgeTimer) clearTimeout(_moveBadgeTimer);
        _moveBadgeTimer = setTimeout(() => {
            badge.classList.remove('flash');
            badge.innerText = window.KEYBOARD_MODE ? 'KEYBOARD MODE ACTIVE' : 'READY · MOVE TO PLAY';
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
        btn.innerText = _gameUserPaused ? 'RESUME' : 'PAUSE';
        btn.classList.toggle('green', _gameUserPaused);
    }
    setGameDesiredPaused(_gameUserPaused);
    MotionHUD.setPaused(_gameUserPaused);
    if (typeof GameAudio !== 'undefined') GameAudio.setPaused(_gameUserPaused);
    if (typeof setCircuitPaused === 'function') setCircuitPaused(_gameUserPaused);
    if (typeof StoryMode !== 'undefined' && StoryMode.active) StoryMode.setPaused(_gameUserPaused);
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
    if (typeof CreatorStudioUI !== 'undefined' && typeof CreatorStudioUI.stopHandsFreeRating === 'function') {
        CreatorStudioUI.stopHandsFreeRating();
    }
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
    if (pauseBtn) { pauseBtn.innerText = 'PAUSE'; pauseBtn.classList.remove('green'); }

    const badge = document.getElementById('live-move-badge');
    if (badge) {
        badge.classList.remove('flash');
        badge.innerText = window.KEYBOARD_MODE ? 'KEYBOARD MODE ACTIVE' : 'READY · MOVE TO PLAY';
    }

    _activeGameFile = filename;
    const meta = GAME_META[filename] || { title: 'FIT-ARCADE', ar: 1.3333 };
    const stage = document.getElementById('game-stage');
    if (stage) stage.style.setProperty('--ar-num', meta.ar);
    const titleEl = document.getElementById('hud-title');
    if (titleEl) titleEl.innerText = meta.title;
    const authorEl = document.getElementById('hud-author-credit');
    if (authorEl) {
        if (meta.author && meta.author.name) {
            const safeName = _escapeHtml(meta.author.name);
            const safeUrl = _safeHttpUrl(meta.author.url);
            authorEl.innerHTML = safeUrl
                ? `Community Game · by <a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${safeName}</a>`
                : `Community Game · by ${safeName}`;
            authorEl.style.display = 'block';
        } else {
            authorEl.innerHTML = '';
            authorEl.style.display = 'none';
        }
    }

    const instr = document.getElementById('game-instructions-text');
    if (instr) instr.innerHTML = renderControlTable(meta);

    const demoCv = document.getElementById('move-demo-canvas');
    if (typeof MoveDemo !== 'undefined' && demoCv) {
        MoveDemo.init(demoCv);
        MoveDemo.start();
        const pm = GAME_PRIMARY_MOVE[filename] || 'idle';
        showExpectedMove(pm);
    }

    // Start single-game workout tracking so standalone play earns XP, streak & summary card too!
    const inCircuit = typeof circuitActive !== 'undefined' && circuitActive;
    const inStory = typeof StoryMode !== 'undefined' && StoryMode.active;
    if (!inCircuit && !inStory && typeof WorkoutSession !== 'undefined') {
        WorkoutSession.start(meta.title);
        WorkoutSession.countGame();
    }

    const deferStart = !!(opts && opts.deferStart);
    const countdownSec = deferStart
        ? 0
        : ((opts && typeof opts.countdownSec === 'number')
            ? opts.countdownSec
            : (window.KEYBOARD_MODE ? 2 : 3));
    setGameDesiredPaused(deferStart || countdownSec > 0);

    const frame = document.getElementById('game-frame');
    frame.dataset.loaded = '0';
    frame.addEventListener('load', () => { frame.dataset.loaded = '1'; }, { once: true });

    const isCommunitySandboxed = filename.startsWith('community:') && typeof CreatorStudioUI !== 'undefined' && typeof CreatorStudio !== 'undefined';
    if (isCommunitySandboxed) {
        const cg = CreatorStudioUI.getApprovedCommunityGame(filename);
        if (cg && cg.codeHtml) {
            frame.removeAttribute('src');
            frame.setAttribute('sandbox', 'allow-scripts');
            frame.srcdoc = CreatorStudio.prepareSandboxedHtml(cg.codeHtml);
        }
    } else {
        frame.removeAttribute('sandbox');
        frame.removeAttribute('srcdoc');
        let targetSrc = filename;
        if (filename === 'games/resonance-sanctuary.html' && typeof StudyLogger !== 'undefined' && typeof location !== 'undefined') {
            targetSrc += StudyLogger.buildForwardQuery(location.search);
        }
        frame.src = targetSrc;
    }

    window.__lastPlayedGameKey = filename;
    window.__lastPlayedGameTitle = meta.title;
    if (typeof CreatorStudio !== 'undefined') CreatorStudio.recordPlay(filename).catch(() => {});

    if (typeof motionBus !== 'undefined') motionBus.attachFrame(frame, { sandboxed: isCommunitySandboxed });
    if (!deferStart && typeof GameAudio !== 'undefined') GameAudio.start(filename);
    if (window.__researchOn && typeof DataLogger !== 'undefined') DataLogger.start({ game: filename });
    MotionHUD.start();
    if (typeof DifficultyController !== 'undefined') DifficultyController.start();

    if (!deferStart) {
        startStepBackCountdown(countdownSec, opts && opts.onCountdownDone);
    }
}

function quitMVP() {
    _clearCountdown();
    if (typeof MissionBriefing !== 'undefined') MissionBriefing.close();
    _gameUserPaused = false;
    setGameDesiredPaused(false);
    const pauseOv = document.getElementById('game-pause-overlay');
    if (pauseOv) pauseOv.classList.remove('active');
    const pauseBtn = document.getElementById('btn-pause-mvp');
    if (pauseBtn) { pauseBtn.innerText = 'PAUSE'; pauseBtn.classList.remove('green'); }

    const wasCircuit = typeof circuitActive !== 'undefined' && circuitActive;
    const wasStory = typeof StoryMode !== 'undefined' && StoryMode.active;
    const wasOmega = typeof OmegaRunner !== 'undefined' && OmegaRunner.active;
    let singleStats = null;
    if (wasCircuit) {
        if (typeof stopCircuitIfActive === 'function') stopCircuitIfActive();
    } else if (wasStory) {
        StoryMode.stop();
        if (typeof WorkoutSession !== 'undefined' && WorkoutSession.active) {
            WorkoutSession.captureScore();
            singleStats = WorkoutSession.end();
        }
    } else if (wasOmega) {
        OmegaRunner.stop();
        if (typeof WorkoutSession !== 'undefined' && WorkoutSession.active) {
            WorkoutSession.captureScore();
            singleStats = WorkoutSession.end();
        }
    } else if (typeof WorkoutSession !== 'undefined' && WorkoutSession.active) {
        WorkoutSession.captureScore();
        singleStats = WorkoutSession.end();
    }

    const gf = document.getElementById('game-frame');
    if (gf) {
        gf.removeAttribute('sandbox');
        gf.removeAttribute('srcdoc');
        gf.src = '';
    }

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
        renderGameGrid();
        if (typeof app !== 'undefined') app.showScreen('summary');
        else {
            document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
            document.getElementById('screen-summary').classList.add('active');
        }
        return;
    }

    renderGameGrid();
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
    renderGameGrid();
    if (typeof renderStoryHubState === 'function') renderStoryHubState();
    if (typeof renderProgress === 'function') renderProgress();
    if (typeof renderEngagementHub === 'function') renderEngagementHub();
    if (typeof renderProfileHeader === 'function') renderProfileHeader();
    if (typeof renderOmegaHub === 'function') renderOmegaHub();
    if (typeof renderPlan === 'function') renderPlan();
    if (typeof renderRhythmToggle === 'function') renderRhythmToggle();
})();

// ---- Story Campaign Hub UI Helpers ----
function renderStoryHubState(prog) {
    if (typeof StoryMode === 'undefined' || typeof STORY_CAMPAIGN === 'undefined') return;
    const p = prog || StoryMode.getProgress();
    const pill = document.getElementById('story-progress-pill');
    const playBtn = document.getElementById('btn-story-play');
    const contBtn = document.getElementById('btn-story-continue-modal');
    if (pill) {
        pill.innerText = p.completed
            ? 'CAMPAIGN COMPLETE · ALL 9 CHAPTERS'
            : (p.unlocked > 0 ? `CHAPTER ${p.unlocked + 1} / 9 UNLOCKED` : 'PROLOGUE READY · 9 CHAPTERS');
    }
    const label = p.completed
        ? 'REPLAY STORY'
        : (p.unlocked > 0 ? `CONTINUE CH ${p.unlocked + 1}` : 'PLAY STORY MODE');
    if (playBtn) {
        const span = playBtn.querySelector('span');
        if (span) span.innerText = label;
    }
    if (contBtn) contBtn.innerText = p.unlocked > 0 ? `CONTINUE CH ${p.unlocked + 1}` : 'START CHAPTER 1';

    const list = document.getElementById('story-chapter-list');
    if (list) {
        list.innerHTML = STORY_CAMPAIGN.chapters.map((ch, i) => {
            const done = (p.completedChapters || []).includes(i) || p.completed;
            const current = i === p.unlocked && !p.completed;
            const cls = done ? 'done' : (current ? 'current' : '');
            const sc = (p.stars && Number(p.stars[i])) || (done ? 1 : 0);
            const starHtml = sc > 0 ? `<span class="story-ch-stars" aria-label="${sc} of 3 stars">${'★'.repeat(sc)}${'☆'.repeat(3 - sc)}</span>` : '';
            return `
                <button type="button" class="story-ch-card ${cls}" onclick="startStoryFlow(${i})">
                    <span class="story-ch-act">CH ${ch.num} · ${ch.act.split('·')[0].trim()} ${starHtml}</span>
                    <span class="story-ch-title">${ch.title}</span>
                    <span class="story-ch-meta">${done ? 'CLEARED ✓' : ch.objective}</span>
                </button>
            `;
        }).join('');
    }
}

function openStoryModal() {
    renderStoryHubState();
    const modal = document.getElementById('story-modal');
    if (modal) modal.classList.add('active');
    if (typeof audio !== 'undefined') audio.playClick();
}

function closeStoryModal() {
    const modal = document.getElementById('story-modal');
    if (modal) modal.classList.remove('active');
    if (typeof audio !== 'undefined') audio.playClick();
}

function startStoryFlow(chapterIdx) {
    if (typeof audio !== 'undefined') { audio.init(); audio.playClick(); }
    if (typeof StoryMode === 'undefined') return;
    const idx = (typeof chapterIdx === 'number') ? chapterIdx : (StoryMode.getProgress().completed ? 0 : StoryMode.getProgress().unlocked);
    StoryMode.start(idx);
}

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

// ---- Google Sheets Backend Settings & Global Leaderboard Wiring ----
function renderSheetsStatus(customText, tone) {
    if (typeof SheetsBackend === 'undefined') return;
    const el = document.getElementById('sheets-status-msg');
    if (!el) return;
    const cfg = SheetsBackend.loadConfig();
    const qLen = SheetsBackend.loadQueue().length;
    el.classList.remove('ok', 'err');
    if (tone) el.classList.add(tone);
    if (customText) {
        el.innerText = customText;
        return;
    }
    if (!SheetsBackend.isConfigured()) {
        el.innerText = 'Not connected — paste your Apps Script /exec URL (see docs/google-sheets-backend.md).';
    } else if (qLen > 0) {
        el.innerText = `Connected (${cfg.nickname}) · ${qLen} queued workout(s) waiting to sync.`;
    } else {
        el.classList.add('ok');
        el.innerText = `Connected as ${cfg.nickname} (${cfg.playerId})${cfg.participantId ? ' · Study ID: ' + cfg.participantId : ''}.`;
    }
}

(function initSheetsBackendUI() {
    if (typeof SheetsBackend === 'undefined') return;
    const nickEl = document.getElementById('input-sheets-nick');
    const pidEl = document.getElementById('input-sheets-pid');
    const partEl = document.getElementById('input-sheets-partid');
    const urlEl = document.getElementById('input-sheets-url');
    const tokEl = document.getElementById('input-sheets-token');
    const autoEl = document.getElementById('toggle-sheets-autosync');

    const hydrate = () => {
        const c = SheetsBackend.loadConfig();
        if (nickEl) nickEl.value = c.nickname || '';
        if (pidEl) pidEl.value = c.playerId || '';
        if (partEl) partEl.value = c.participantId || '';
        if (urlEl) urlEl.value = c.endpointUrl || '';
        if (tokEl) tokEl.value = c.token || '';
        if (autoEl) autoEl.checked = c.autoSync !== false;
        renderSheetsStatus();
    };
    const persist = () => {
        SheetsBackend.saveConfig({
            nickname: nickEl ? nickEl.value : undefined,
            playerId: pidEl ? pidEl.value : undefined,
            participantId: partEl ? partEl.value : undefined,
            endpointUrl: urlEl ? urlEl.value : undefined,
            token: tokEl ? tokEl.value : undefined,
            autoSync: autoEl ? autoEl.checked : true
        });
        renderSheetsStatus();
    };

    [nickEl, pidEl, partEl, urlEl, tokEl].forEach(el => { if (el) el.addEventListener('change', persist); });
    if (autoEl) autoEl.addEventListener('change', persist);

    const btnTest = document.getElementById('btn-sheets-test');
    if (btnTest) btnTest.addEventListener('click', async () => {
        persist();
        renderSheetsStatus('Testing Google Sheets connection...');
        const r = await SheetsBackend.ping();
        if (r.ok) renderSheetsStatus(`✓ Connected to ${r.data.service || 'Google Sheets'} (${(r.data.tabs || []).length} tabs ready).`, 'ok');
        else renderSheetsStatus(`✗ ${r.error}`, 'err');
    });

    const btnSync = document.getElementById('btn-sheets-sync');
    if (btnSync) btnSync.addEventListener('click', async () => {
        persist();
        renderSheetsStatus('Syncing profile, scores & queued sessions...');
        const r = await SheetsBackend.syncNow();
        if (r.ok) renderSheetsStatus(`✓ Synced ${r.synced} record(s) to Google Sheets.`, 'ok');
        else renderSheetsStatus(`✗ ${r.error}`, 'err');
    });

    const btnPull = document.getElementById('btn-sheets-pull');
    if (btnPull) btnPull.addEventListener('click', async () => {
        persist();
        renderSheetsStatus('Pulling cross-device profile from Google Sheets...');
        const r = await SheetsBackend.pullProfile();
        if (r.ok) {
            hydrate();
            if (typeof renderProgress === 'function') renderProgress();
            if (typeof renderGameGrid === 'function') renderGameGrid();
            if (typeof renderStoryHubState === 'function') renderStoryHubState();
            renderSheetsStatus(r.data && r.data.profile ? `✓ Restored profile for ${r.data.profile.nickname} (LVL ${r.data.profile.level}).` : '✓ Connected — no remote profile found yet for this ID.', 'ok');
        } else {
            renderSheetsStatus(`✗ ${r.error}`, 'err');
        }
    });

    hydrate();
    // Flush any queued offline workouts gently on boot
    if (SheetsBackend.isConfigured() && SheetsBackend.loadQueue().length > 0) {
        SheetsBackend.flushQueue().then(() => renderSheetsStatus()).catch(() => {});
    }
})();

function openLeaderboardModal() {
    const modal = document.getElementById('leaderboard-modal');
    if (modal) modal.classList.add('active');
    if (typeof audio !== 'undefined') audio.playClick();
    refreshLeaderboard();
}

function closeLeaderboardModal() {
    const modal = document.getElementById('leaderboard-modal');
    if (modal) modal.classList.remove('active');
    if (typeof audio !== 'undefined') audio.playClick();
}

async function refreshLeaderboard() {
    const body = document.getElementById('lb-body');
    const sel = document.getElementById('lb-game-select');
    const tag = document.getElementById('lb-player-tag');
    if (!body || typeof SheetsBackend === 'undefined') return;
    const cfg = SheetsBackend.loadConfig();
    if (tag) tag.innerText = `YOU: ${cfg.nickname} (${cfg.playerId})`;

    if (!SheetsBackend.isConfigured()) {
        body.innerHTML = '<div class="lb-empty">Connect your Google Sheets Web App URL in Settings to load the live Global Arcade Leaderboard.</div>';
        return;
    }

    body.innerHTML = '<div class="lb-empty">Loading rankings from Google Sheets...</div>';
    const game = sel ? sel.value : 'all';
    const res = await SheetsBackend.fetchLeaderboard(game, 15);
    if (!res.ok) {
        body.innerHTML = `<div class="lb-empty err">Could not load leaderboard: ${res.error}</div>`;
        return;
    }
    if (!res.entries.length) {
        body.innerHTML = '<div class="lb-empty">No scores logged yet for this board — finish a stage and click SYNC NOW to claim #1!</div>';
        return;
    }
    const medals = ['🥇', '🥈', '🥉'];
    body.innerHTML = res.entries.map((row, idx) => `
        <div class="lb-row ${idx < 3 ? 'top' : ''}">
            <span class="lb-rank">${medals[idx] || '#' + (idx + 1)}</span>
            <span class="lb-name">${String(row.nickname || 'NOVA').replace(/[<>&]/g, '')}</span>
            <span class="lb-detail">${String(row.detail || '').replace(/[<>&]/g, '')}</span>
            <span class="lb-score">${Number(row.score || 0).toLocaleString()}</span>
        </div>
    `).join('');
}

// ---- Daily Challenge, Workout Analytics & Trophy Case UI ----
function renderEngagementHub() {
    if (typeof Engagement === 'undefined') return;
    const ch = Engagement.getDailyChallenge();
    const st = Engagement.loadDailyState();
    const cur = Math.min(ch.target, Number(st[ch.metric]) || 0);
    const pct = Math.min(100, Math.round((cur / ch.target) * 100));

    const box = document.getElementById('daily-challenge-box');
    const title = document.getElementById('daily-title');
    const rew = document.getElementById('daily-reward');
    const fill = document.getElementById('daily-bar-fill');
    const txt = document.getElementById('daily-progress-text');

    if (box) box.classList.toggle('done', !!st.claimed);
    if (title) title.innerText = ch.title;
    if (rew) rew.innerText = st.claimed ? 'CLAIMED ✓' : `+${ch.xp} XP`;
    if (fill) fill.style.width = pct + '%';
    if (txt) txt.innerText = st.claimed ? `${ch.target} / ${ch.target} · COMPLETE` : `${cur} / ${ch.target}`;

    const unlocked = Engagement.loadAchievements();
    const count = Object.keys(unlocked).length;
    const total = Engagement.ACHIEVEMENTS.length;
    const btnT = document.getElementById('btn-trophies-open');
    if (btnT) btnT.innerText = `TROPHIES (${count}/${total})`;
    const anCnt = document.getElementById('an-badge-count');
    if (anCnt) anCnt.innerText = `${count}/${total}`;
}

function openAnalyticsModal(tab) {
    renderAnalyticsContent();
    switchAnalyticsTab(tab || 'stats');
    const modal = document.getElementById('analytics-modal');
    if (modal) modal.classList.add('active');
    if (typeof audio !== 'undefined') audio.playClick();
}

function closeAnalyticsModal() {
    const modal = document.getElementById('analytics-modal');
    if (modal) modal.classList.remove('active');
    if (typeof audio !== 'undefined') audio.playClick();
}

function switchAnalyticsTab(tab) {
    document.querySelectorAll('.an-tab').forEach(b => b.classList.toggle('active', b.dataset.anTab === tab));
    document.querySelectorAll('.an-pane').forEach(p => p.classList.toggle('active', p.id === `an-pane-${tab}`));
}

let _analyticsMetric = 'reps';
function setAnalyticsMetric(m) {
    _analyticsMetric = (m === 'kcal' || m === 'avgHR') ? m : 'reps';
    document.querySelectorAll('.an-metric-btn').forEach(b => b.classList.toggle('active', b.dataset.anMetric === _analyticsMetric));
    renderAnalyticsContent();
}

function renderAnalyticsContent() {
    if (typeof Engagement === 'undefined' || typeof Store === 'undefined') return;
    const hist = Store.getHistory();
    const bests = Store.getBestScores ? Store.getBestScores() : {};
    const an = Engagement.computeAnalytics(hist, bests);

    const kpi = document.getElementById('an-kpi-row');
    if (kpi) {
        kpi.innerHTML = [
            { l: 'SESSIONS', v: an.totalSessions },
            { l: 'TOTAL REPS', v: an.totalReps.toLocaleString() },
            { l: 'CALORIES', v: `${an.totalKcal} kcal` },
            { l: 'AVG / PEAK HR', v: an.meanHR ? `${an.meanHR} / ${an.peakHR}` : '-- bpm' }
        ].map(x => `<div class="an-kpi"><span>${x.v}</span><label>${x.l}</label></div>`).join('');
    }

    // Crisp inline SVG Trend Chart supporting REPS / KCAL / AVG HR toggle
    const chartEl = document.getElementById('an-svg-chart');
    if (chartEl) {
        if (!an.recent.length) {
            chartEl.innerHTML = '<div class="lb-empty">Complete a workout to populate your reps, calories &amp; heart-rate trends.</div>';
        } else {
            const W = 520, H = 138, pad = 22;
            const barColor = _analyticsMetric === 'kcal' ? '#ff6a00' : (_analyticsMetric === 'avgHR' ? '#ff2a6d' : '#00e5ff');
            const vals = an.recent.map(r => Number(r[_analyticsMetric]) || 0);
            const maxV = Math.max(10, ...vals);
            const step = (W - pad * 2) / Math.max(1, an.recent.length);
            const bw = Math.max(12, Math.min(28, step * 0.56));
            const bars = an.recent.map((r, i) => {
                const val = vals[i];
                const bh = Math.max(4, Math.round((val / maxV) * (H - 42)));
                const x = Math.round(pad + i * step + (step - bw) / 2);
                const y = H - 22 - bh;
                const dLbl = String(r.date || '').slice(5);
                return `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="3" fill="${barColor}" opacity="0.86"/>
                        <text x="${x + bw / 2}" y="${y - 4}" text-anchor="middle" fill="#ffb800" font-size="9" font-family="monospace">${val}</text>
                        <text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle" fill="#8b95b2" font-size="9" font-family="monospace">${dLbl}</text>`;
            }).join('');
            chartEl.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Recent workout trend chart">${bars}</svg>`;
        }
    }

    // SVG Muscle-Group Coverage Donut Ring + Legend
    const ringEl = document.getElementById('an-muscle-ring');
    if (ringEl) {
        const cov = (an.muscleCoverage || []).filter(c => c.value > 0);
        if (!cov.length) {
            ringEl.innerHTML = '<div class="lb-empty">Play stages to visualize your full-body muscle-group coverage ring.</div>';
        } else {
            const R = 42, C = 2 * Math.PI * R;
            let offset = 0;
            const segs = cov.map(c => {
                const len = (c.pct / 100) * C;
                const s = `<circle cx="56" cy="56" r="${R}" fill="none" stroke="${c.color}" stroke-width="13" stroke-dasharray="${len.toFixed(1)} ${(C - len).toFixed(1)}" stroke-dashoffset="${(-offset).toFixed(1)}" transform="rotate(-90 56 56)"/>`;
                offset += len;
                return s;
            }).join('');
            const legend = cov.map(c => `<div class="muscle-leg-row"><span class="muscle-dot" style="background:${c.color}"></span><span>${c.label}</span><strong>${c.pct}%</strong></div>`).join('');
            ringEl.innerHTML = `
                <svg viewBox="0 0 112 112" width="112" height="112" class="muscle-svg" role="img" aria-label="Muscle coverage ring">
                    <circle cx="56" cy="56" r="${R}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="13"/>
                    ${segs}
                    <text x="56" y="54" text-anchor="middle" fill="#f8fafc" font-size="13" font-weight="bold" font-family="monospace">${cov.length}/6</text>
                    <text x="56" y="67" text-anchor="middle" fill="#8b95b2" font-size="8" font-family="monospace">ZONES</text>
                </svg>
                <div class="muscle-legend">${legend}</div>
            `;
        }
    }

    const bestsEl = document.getElementById('an-bests-list');
    if (bestsEl) {
        bestsEl.innerHTML = an.topGames.length
            ? '<div class="an-chart-head">PERSONAL BESTS BY STAGE</div>' + an.topGames.map(([f, sc]) => {
                const title = (typeof GAME_META !== 'undefined' && GAME_META[f] && GAME_META[f].title) || f;
                return `<div class="an-best-row"><span>${title}</span><strong>${Number(sc).toLocaleString()}</strong></div>`;
            }).join('')
            : '';
    }

    const unlocked = Engagement.loadAchievements();
    const grid = document.getElementById('an-badges-grid');
    if (grid) {
        grid.innerHTML = Engagement.ACHIEVEMENTS.map(b => {
            const ts = unlocked[b.id];
            return `
                <div class="an-badge-card ${ts ? 'unlocked' : 'locked'}">
                    <span class="an-badge-icon">${b.icon}</span>
                    <div class="an-badge-info">
                        <div class="an-badge-name">${b.name}</div>
                        <div class="an-badge-desc">${b.desc}</div>
                        <div class="an-badge-state">${ts ? 'UNLOCKED ✓' : 'LOCKED'}</div>
                    </div>
                </div>
            `;
        }).join('');
    }
    renderEngagementHub();
}

function _downloadBlob(content, mime, filename) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportWorkoutsCSV() {
    if (typeof Engagement === 'undefined' || typeof Store === 'undefined') return;
    _downloadBlob(Engagement.toCSV(Store.getHistory()), 'text/csv;charset=utf-8', 'fit-arcade-workouts.csv');
}

function exportWorkoutsJSON() {
    if (typeof Store === 'undefined') return;
    const payload = {
        exportedAt: new Date().toISOString(),
        progress: Store.getProgress(),
        bestScores: Store.getBestScores ? Store.getBestScores() : {},
        story: (typeof StoryEngine !== 'undefined') ? StoryEngine.loadProgress() : {},
        achievements: (typeof Engagement !== 'undefined') ? Engagement.loadAchievements() : {},
        history: Store.getHistory()
    };
    _downloadBlob(JSON.stringify(payload, null, 2), 'application/json', 'fit-arcade-backup.json');
}

// ---- Sign Up / Log In & Personalized Player Profile UI ----
let _selectedSignupAvatar = 'nova_arcane';
let _selectedEditAvatar = 'nova_arcane';

function renderAvatarGrid(hostId, selectedId, onPickFnName) {
    const host = document.getElementById(hostId);
    if (!host || typeof AuthProfile === 'undefined') return;
    host.innerHTML = AuthProfile.AVATARS.map(a => `
        <button type="button" class="avatar-opt ${a.id === selectedId ? 'active' : ''}" onclick="${onPickFnName}('${a.id}')" title="${a.label}">
            <img src="${a.img}" alt="${a.label}" />
            <span>${a.label}</span>
        </button>
    `).join('');
}

function pickSignupAvatar(id) {
    _selectedSignupAvatar = id;
    renderAvatarGrid('signup-avatar-grid', id, 'pickSignupAvatar');
}

function pickEditAvatar(id) {
    _selectedEditAvatar = id;
    renderAvatarGrid('edit-avatar-grid', id, 'pickEditAvatar');
}

function populateGoalSelect(elId, current) {
    const el = document.getElementById(elId);
    if (!el || typeof AuthProfile === 'undefined') return;
    el.innerHTML = AuthProfile.GOALS.map(g => `<option value="${g}" ${g === current ? 'selected' : ''}>${g}</option>`).join('');
}

function renderProfileHeader() {
    if (typeof AuthProfile === 'undefined') return;
    const sess = AuthProfile.getSession();
    const btn = document.getElementById('btn-profile-open');
    const avImg = document.getElementById('hdr-profile-avatar');
    const lbl = document.getElementById('hdr-profile-label');
    const recHead = document.getElementById('prog-player-heading');

    if (sess) {
        const av = AuthProfile.getAvatarSpec(sess.avatar);
        const lvl = (typeof Store !== 'undefined') ? levelInfo(Store.getProgress().xp || 0).level : 1;
        if (avImg) { avImg.src = av.img; avImg.style.display = 'inline-block'; }
        if (lbl) lbl.innerText = `@${sess.username} · LVL ${lvl}`;
        if (btn) btn.classList.add('signed-in');
        if (recHead) recHead.innerText = `${sess.nickname.toUpperCase()} · @${sess.username}`;
    } else {
        if (avImg) avImg.style.display = 'none';
        if (lbl) lbl.innerText = 'SIGN IN';
        if (btn) btn.classList.remove('signed-in');
        if (recHead) recHead.innerText = 'PLAYER RECORD';
    }
}

function switchAuthTab(tab) {
    document.querySelectorAll('[data-auth-tab]').forEach(b => b.classList.toggle('active', b.dataset.authTab === tab));
    const lf = document.getElementById('auth-login-form');
    const sf = document.getElementById('auth-signup-form');
    const err = document.getElementById('auth-error-msg');
    if (lf) lf.style.display = tab === 'login' ? 'flex' : 'none';
    if (sf) sf.style.display = tab === 'signup' ? 'flex' : 'none';
    if (err) err.style.display = 'none';
}

function openProfileModal(defaultTab) {
    if (typeof AuthProfile === 'undefined') return;
    const sess = AuthProfile.getSession();
    const authView = document.getElementById('prof-auth-view');
    const signedView = document.getElementById('prof-signed-view');
    const modal = document.getElementById('profile-modal');

    if (sess) {
        if (authView) authView.style.display = 'none';
        if (signedView) signedView.style.display = 'flex';
        renderSignedProfileView(sess);
    } else {
        if (authView) authView.style.display = 'flex';
        if (signedView) signedView.style.display = 'none';
        populateGoalSelect('signup-goal', AuthProfile.GOALS[0]);
        renderAvatarGrid('signup-avatar-grid', _selectedSignupAvatar, 'pickSignupAvatar');
        const suOpt = document.getElementById('signup-research-optin');
        const suCons = document.getElementById('signup-consent-check');
        if (suOpt) suOpt.checked = false;
        if (suCons) suCons.checked = false;
        toggleSignupResearchConsent();
        const badge = document.getElementById('auth-backend-badge');
        const sheetsOn = typeof SheetsBackend !== 'undefined' && SheetsBackend.isConfigured();
        if (badge) {
            badge.classList.toggle('cloud', sheetsOn);
            badge.innerText = sheetsOn
                ? '✓ Google Sheets Connected — accounts sync live across all devices & Global Leaderboard'
                : 'Local Device Account · Connect Google Sheets in Settings anytime for cross-device cloud login';
        }
        switchAuthTab(defaultTab || 'login');
    }

    if (modal) modal.classList.add('active');
    if (typeof audio !== 'undefined') audio.playClick();
}

function closeProfileModal() {
    const modal = document.getElementById('profile-modal');
    if (modal) modal.classList.remove('active');
}

function renderSignedProfileView(sess) {
    const av = AuthProfile.getAvatarSpec(sess.avatar);
    const prog = (typeof Store !== 'undefined') ? Store.getProgress() : {};
    const lvl = (typeof levelInfo === 'function') ? levelInfo(prog.xp || 0).level : 1;
    const story = (typeof StoryEngine !== 'undefined') ? StoryEngine.loadProgress() : {};
    const achCount = (typeof Engagement !== 'undefined') ? Object.keys(Engagement.loadAchievements()).length : 0;

    const set = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
    const img = document.getElementById('prof-avatar-img');
    if (img) img.src = av.img;
    set('prof-display-name', sess.nickname || sess.username);
    set('prof-handle', '@' + sess.username);
    set('prof-goal-pill', sess.goal || 'Full-Body Fitness');
    set('prof-sync-pill', sess.mode === 'sheets' ? 'GOOGLE SHEETS SYNC ✓' : 'LOCAL ACCOUNT');
    const cohortTag = sess.participantId
        ? (AuthProfile.isOpenResearchId(sess.participantId) ? 'OPEN RESEARCH: ' : 'STUDY ID: ') + sess.participantId + (sess.consentAcceptedAt ? ' ✓' : '')
        : '';
    set('prof-id-line', `SYNC ID: ${sess.playerId}${cohortTag ? ' · ' + cohortTag : ''}`);

    const strip = document.getElementById('prof-stats-strip');
    if (strip) {
        const chCleared = story.completed ? 9 : (story.completedChapters || []).length;
        strip.innerHTML = [
            { v: `LVL ${lvl}`, l: `${prog.xp || 0} XP` },
            { v: `${prog.streak || 0}d`, l: 'STREAK' },
            { v: `${chCleared}/9`, l: 'STORY CH' },
            { v: `${achCount}/12`, l: 'TROPHIES' }
        ].map(x => `<div class="an-kpi"><span>${x.v}</span><label>${x.l}</label></div>`).join('');
    }

    const nickIn = document.getElementById('edit-prof-nick');
    const partIn = document.getElementById('edit-prof-partid');
    const editOpt = document.getElementById('edit-research-optin');
    const editCons = document.getElementById('edit-consent-check');
    if (nickIn) nickIn.value = sess.nickname || '';
    if (partIn) partIn.value = sess.participantId || '';
    const isOpted = !!(sess.consentAcceptedAt || sess.participantId);
    if (editOpt) editOpt.checked = isOpted;
    if (editCons) editCons.checked = !!sess.consentAcceptedAt;
    toggleEditResearchConsent();
    populateGoalSelect('edit-prof-goal', sess.goal);
    _selectedEditAvatar = sess.avatar || 'nova_arcane';
    renderAvatarGrid('edit-avatar-grid', _selectedEditAvatar, 'pickEditAvatar');

    // Fetch live Global Rank chip when Google Sheets is configured
    const rankPill = document.getElementById('prof-rank-pill');
    if (rankPill) rankPill.style.display = 'none';
    if (typeof SheetsBackend !== 'undefined' && SheetsBackend.isConfigured() && rankPill) {
        SheetsBackend.fetchLeaderboard('all', 50).then(res => {
            if (!res.ok || !res.entries) return;
            const idx = res.entries.findIndex(e => String(e.nickname).toLowerCase() === String(sess.nickname).toLowerCase());
            if (idx >= 0) {
                rankPill.innerText = `GLOBAL RANK #${idx + 1}`;
                rankPill.style.display = 'inline-flex';
            }
        }).catch(() => {});
    }
}

function showAuthError(msg) {
    const el = document.getElementById('auth-error-msg');
    if (!el) return;
    el.className = 'sheets-status-msg err';
    el.innerText = msg;
    el.style.display = 'block';
}

async function handleAuthLogin(e) {
    e.preventDefault();
    const u = document.getElementById('login-username')?.value || '';
    const p = document.getElementById('login-password')?.value || '';
    const res = await AuthProfile.logIn(u, p);
    if (!res.ok) { showAuthError(res.error); return; }
    renderProfileHeader();
    if (typeof renderProgress === 'function') renderProgress();
    if (typeof renderGameGrid === 'function') renderGameGrid();
    if (typeof renderStoryHubState === 'function') renderStoryHubState();
    if (typeof renderEngagementHub === 'function') renderEngagementHub();
    if (typeof renderSheetsStatus === 'function') renderSheetsStatus();
    if (typeof Engagement !== 'undefined') Engagement.showToast(`Welcome back, ${res.session.nickname}!`, `Signed in as @${res.session.username}`, '👋');
    openProfileModal();
}

function toggleSignupResearchConsent() {
    const opt = document.getElementById('signup-research-optin');
    const box = document.getElementById('signup-consent-box');
    if (box) box.style.display = (opt && opt.checked) ? 'block' : 'none';
}

function toggleEditResearchConsent() {
    const opt = document.getElementById('edit-research-optin');
    const box = document.getElementById('edit-consent-box');
    if (box) box.style.display = (opt && opt.checked) ? 'block' : 'none';
}

async function handleAuthSignup(e) {
    e.preventDefault();
    const researchOptIn = !!document.getElementById('signup-research-optin')?.checked;
    const consentAccepted = !!document.getElementById('signup-consent-check')?.checked;
    const res = await AuthProfile.signUp({
        username: document.getElementById('signup-username')?.value || '',
        nickname: document.getElementById('signup-nickname')?.value || '',
        password: document.getElementById('signup-password')?.value || '',
        goal: document.getElementById('signup-goal')?.value || '',
        participantId: researchOptIn ? (document.getElementById('signup-partid')?.value || '') : '',
        researchOptIn,
        consentAccepted,
        avatar: _selectedSignupAvatar
    });
    if (!res.ok) { showAuthError(res.error); return; }
    renderProfileHeader();
    if (typeof renderSheetsStatus === 'function') renderSheetsStatus();
    const researchNote = res.session.participantId ? ` (${res.session.participantId})` : '';
    if (typeof Engagement !== 'undefined') Engagement.showToast(`Account Created!`, `Welcome to FIT-ARCADE, ${res.session.nickname}${researchNote}`, '⚡');
    openProfileModal();
}

async function saveProfileEdits() {
    const researchOptIn = !!document.getElementById('edit-research-optin')?.checked;
    const consentAccepted = !!document.getElementById('edit-consent-check')?.checked;
    const res = await AuthProfile.updateProfile({
        nickname: document.getElementById('edit-prof-nick')?.value || '',
        goal: document.getElementById('edit-prof-goal')?.value || '',
        participantId: researchOptIn ? (document.getElementById('edit-prof-partid')?.value || '') : '',
        researchOptIn,
        consentAccepted,
        avatar: _selectedEditAvatar
    });
    const msg = document.getElementById('prof-save-msg');
    if (res.ok) {
        renderProfileHeader();
        renderSignedProfileView(res.session);
        if (typeof renderSheetsStatus === 'function') renderSheetsStatus();
        if (msg) { msg.className = 'sheets-status-msg ok'; msg.innerText = '✓ Profile saved & synced.'; msg.style.display = 'block'; }
    } else if (msg) {
        msg.className = 'sheets-status-msg err'; msg.innerText = res.error; msg.style.display = 'block';
    }
}

function handleSignOut() {
    AuthProfile.signOut();
    renderProfileHeader();
    closeProfileModal();
    if (typeof Engagement !== 'undefined') Engagement.showToast('Signed Out', 'Switched back to Guest mode', '🔓');
}

// ---- 21-Day Omega Protocol Hub & Expedition Map UI ----
function renderOmegaHub() {
    if (typeof OmegaProtocol === 'undefined') return;
    const cryoCheck = OmegaProtocol.checkCryoProtection();
    if (cryoCheck.shielded && typeof Engagement !== 'undefined') {
        Engagement.showToast('CRYO-SHIELD ACTIVATED!', 'Your 21-Day streak survived a rest day intact.', '🛡️');
    }

    const st = cryoCheck.state;
    const spec = OmegaProtocol.getCurrentDaySpec();
    const sh = OmegaProtocol.shieldStats();
    const readyToday = OmegaProtocol.canPlayToday();

    const set = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
    const startBadge = document.getElementById('omega-new-player-badge');
    if (startBadge) startBadge.style.display = (st.completedDays.length === 0 && !st.graduated) ? 'inline-flex' : 'none';
    set('omega-day-pill', st.graduated ? '21 / 21 COMPLETE 👑' : `DAY ${spec.day} / 21`);
    set('omega-cryo-pill', `🛡️ CRYO-SHIELDS ×${st.cryoShields}`);
    set('omega-today-title', st.graduated
        ? '21-DAY HABIT FORGED · OMEGA SLAYER'
        : `DAY ${spec.day} · ${spec.title.toUpperCase()}${spec.boss ? ' ⚔️ BOSS' : ''}`);
    set('omega-today-copy', st.graduated
        ? 'VEX-9 Omega is permanently dismantled! Replay any day or toggle Express Mode for direct daily circuits.'
        : (readyToday
            ? `${spec.act} — ${spec.stages.length} stages (~${Math.max(2, spec.stages.length * 2)} min). "${spec.line.slice(0, 118)}${spec.line.length > 118 ? '…' : ''}"`
            : `Today's shield layer is shattered! Return tomorrow for Day ${spec.day} (${spec.title}), or open the 21-Day Map.`));

    const playBtn = document.getElementById('btn-omega-play');
    const playLbl = document.getElementById('btn-omega-play-label');
    if (playLbl) {
        playLbl.innerText = st.graduated ? 'REPLAY OMEGA' : (readyToday ? `START DAY ${spec.day}` : 'DONE TODAY ✓');
    }
    if (playBtn) playBtn.classList.toggle('done-today', !readyToday && !st.graduated);

    const expBtn = document.getElementById('btn-omega-express');
    if (expBtn) {
        expBtn.innerText = st.expressMode ? 'EXPRESS: ON' : 'EXPRESS: OFF';
        expBtn.classList.toggle('accent-amber', !!st.expressMode);
    }
    const expChk = document.getElementById('chk-omega-express');
    if (expChk) expChk.checked = !!st.expressMode;

    set('omega-shield-label', sh.remaining === 0
        ? 'VEX-9 OMEGA QUANTUM SHIELD · 0 / 21 (SHATTERED!)'
        : `VEX-9 OMEGA QUANTUM SHIELD · ${sh.remaining} / 21 LAYERS REMAINING`);
    set('omega-shield-pct', `${sh.pct}%`);

    const track = document.getElementById('omega-track-21');
    if (track) {
        const doneSet = new Set(st.completedDays || []);
        const icons = { 7: '⚔', 14: '🔥', 21: '👑' };
        track.innerHTML = OmegaProtocol.OMEGA_DAYS.map(d => {
            const done = doneSet.has(d.day);
            const cur = !st.graduated && d.day === spec.day;
            const ms = icons[d.day] ? 'milestone' : '';
            return `<button type="button" class="omega-node ${done ? 'done' : ''} ${cur ? 'current' : ''} ${ms}" onclick="openOmegaModal()" title="Day ${d.day}: ${d.title}">${icons[d.day] || d.day}</button>`;
        }).join('');
    }
}

function openOmegaModal() {
    if (typeof OmegaProtocol === 'undefined') return;
    renderOmegaHub();
    const st = OmegaProtocol.loadState();
    const sh = OmegaProtocol.shieldStats();
    const spec = OmegaProtocol.getCurrentDaySpec();
    const doneSet = new Set(st.completedDays || []);

    const shEl = document.getElementById('omega-modal-shield-txt');
    const crEl = document.getElementById('omega-modal-cryo-txt');
    if (shEl) shEl.innerText = `SHIELD: ${sh.pct}% (${sh.shattered}/21 SHATTERED)`;
    if (crEl) crEl.innerText = `🛡️ ${st.cryoShields} Cryo-Shield${st.cryoShields === 1 ? '' : 's'} active`;

    const msEl = document.getElementById('omega-milestones-strip');
    if (msEl) {
        msEl.innerHTML = Object.entries(OmegaProtocol.MILESTONE_REWARDS).map(([day, r]) => {
            const got = doneSet.has(Number(day));
            return `<div class="omega-ms-chip ${got ? 'got' : ''}"><strong>DAY ${day}</strong><span>${r.title}</span><small>${r.badge}</small></div>`;
        }).join('');
    }

    const weeksEl = document.getElementById('omega-weeks-grid');
    if (weeksEl) {
        const titles = ['WEEK 1 · THE CURE HUNT', 'WEEK 2 · CITADEL BREACH', 'WEEK 3 · ORBITAL COUNTDOWN & OMEGA'];
        weeksEl.innerHTML = [1, 2, 3].map((wk, wi) => {
            const days = OmegaProtocol.OMEGA_DAYS.filter(d => d.week === wk);
            const cards = days.map(d => {
                const done = doneSet.has(d.day);
                const cur = !st.graduated && d.day === spec.day;
                const locked = !done && !cur && !st.graduated;
                return `<button type="button" class="omega-day-card ${done ? 'done' : ''} ${cur ? 'current' : ''} ${d.boss ? 'boss' : ''} ${locked ? 'locked' : ''}" onclick="startOmegaDay(${d.day})">
                    <span class="od-num">DAY ${d.day}${d.boss ? ' ⚔️' : ''}</span>
                    <span class="od-title">${d.title}</span>
                    <span class="od-meta">${done ? 'CLEARED ✓' : (cur ? 'PLAY NOW ▸' : d.stages.length + ' stages')}</span>
                </button>`;
            }).join('');
            return `<div class="omega-week-block"><div class="omega-week-head">${titles[wi]}</div><div class="omega-days-row">${cards}</div></div>`;
        }).join('');
    }

    const modal = document.getElementById('omega-modal');
    if (modal) modal.classList.add('active');
    if (typeof audio !== 'undefined') audio.playClick();
}

function closeOmegaModal() {
    const modal = document.getElementById('omega-modal');
    if (modal) modal.classList.remove('active');
}

function startOmegaToday() {
    if (typeof OmegaProtocol === 'undefined') return;
    if (!OmegaProtocol.canPlayToday()) {
        openOmegaModal();
        return;
    }
    const spec = OmegaProtocol.getCurrentDaySpec();
    OmegaRunner.startDay(spec.day);
}

function startOmegaDay(dayNum) {
    if (typeof OmegaProtocol === 'undefined') return;
    OmegaRunner.startDay(dayNum);
}

function toggleOmegaExpress(explicitVal) {
    if (typeof OmegaProtocol === 'undefined') return;
    const st = OmegaProtocol.loadState();
    const next = typeof explicitVal === 'boolean' ? explicitVal : !st.expressMode;
    OmegaProtocol.setExpressMode(next);
    renderOmegaHub();
    if (typeof Engagement !== 'undefined') {
        Engagement.showToast(next ? 'EXPRESS MODE ON' : 'EXPRESS MODE OFF', next ? 'Daily cinematics skipped for instant circuits.' : 'Full daily Arcane transmissions enabled.', '⚡');
    }
}

function demoAdvanceOmegaDay() {
    if (typeof OmegaProtocol === 'undefined') return;
    const spec = OmegaProtocol.getCurrentDaySpec();
    OmegaProtocol.unlockNextDayForDemo();
    OmegaProtocol.completeProtocolDay(spec.day);
    OmegaProtocol.unlockNextDayForDemo();
    renderOmegaHub();
    openOmegaModal();
}
