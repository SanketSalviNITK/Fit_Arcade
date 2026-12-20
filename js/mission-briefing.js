/**
 * MissionBriefing & LiveCoach — Arcane Nova Instructor Briefings + Live Motion GIF Coach.
 *
 * Bridges Cutscenes / Hub launches into gameplay with:
 *   1. Per-stage Mission Briefing modal featuring Nova's Arcane instructor portrait,
 *      tactical tip, and animated Nova motion GIF cards for every move in that stage.
 *   2. Interactive Exergame Warm-Up: performing each move on camera lights its card
 *      emerald green ("✓ DETECTED!"), while SPACE / START STAGE skips immediately.
 *   3. Upgraded Left-Rail Live Coach (`LiveCoach.show(move)`) swapping live looping
 *      Nova motion GIFs in real time as games call out upcoming obstacles.
 */
(function (root) {
    const SEEN_KEY = 'fitarcade.briefingsSeen';
    const SKIP_KEY = 'fitarcade.briefingsSkipSeen';

    const MOVE_GIF_MAP = {
        armFlap:         { gif: 'assets/coach/moves/arm_flap.gif',        label: 'ARM FLAP / FLY',     cue: 'Sweep both arms wide to T-pose' },
        armsOverhead:    { gif: 'assets/coach/moves/arms_overhead.gif',   label: 'ARMS OVERHEAD',      cue: 'Raise both arms straight up' },
        latPull:         { gif: 'assets/coach/moves/lat_pull.gif',        label: 'LAT PULL-DOWN',      cue: 'Pull elbows wide & down in a W' },
        bicepCurl:       { gif: 'assets/coach/moves/lat_pull.gif',        label: 'ROPE PULL / CURL',   cue: 'Curl fists up toward shoulders' },
        curlingLeft:     { gif: 'assets/coach/moves/lat_pull.gif',        label: 'ROPE PULL LEFT',     cue: 'Pull left arm firmly upward' },
        curlingRight:    { gif: 'assets/coach/moves/lat_pull.gif',        label: 'ROPE PULL RIGHT',    cue: 'Pull right arm firmly upward' },
        squat:           { gif: 'assets/coach/moves/squat.gif',           label: 'SQUAT HOLD',         cue: 'Drop hips low & hold steady' },
        wideStance:      { gif: 'assets/coach/moves/squat.gif',           label: 'WIDE SUMO STANCE',   cue: 'Step wide & lower hips low' },
        jump:            { gif: 'assets/coach/moves/jump.gif',            label: 'PLYO JUMP',          cue: 'Spring cleanly upward off floor' },
        leanLeft:        { gif: 'assets/coach/moves/lean.gif',            label: 'LEAN LEFT',          cue: 'Tilt torso left to carve lane' },
        leanRight:       { gif: 'assets/coach/moves/lean.gif',            label: 'LEAN RIGHT',         cue: 'Tilt torso right to carve lane' },
        punch:           { gif: 'assets/coach/moves/jab.gif',             label: 'STRAIGHT JAB',       cue: 'Snap fist straight out & back' },
        punchLeft:       { gif: 'assets/coach/moves/jab.gif',             label: 'PUNCH LEFT',         cue: 'Snap left jab sharply' },
        punchRight:      { gif: 'assets/coach/moves/jab.gif',             label: 'PUNCH RIGHT',        cue: 'Snap right jab sharply' },
        crossPunch:      { gif: 'assets/coach/moves/cross_punch.gif',     label: 'CROSS-PUNCH TWIST',  cue: 'Rotate torso & punch across body' },
        crossPunchLeft:  { gif: 'assets/coach/moves/cross_punch.gif',     label: 'CROSS-PUNCH LEFT',   cue: 'Twist torso across to the left' },
        crossPunchRight: { gif: 'assets/coach/moves/cross_punch.gif',     label: 'CROSS-PUNCH RIGHT',  cue: 'Twist torso across to the right' },
        uppercut:        { gif: 'assets/coach/moves/uppercut.gif',        label: 'UPPERCUT',           cue: 'Drive bent-elbow fist above chin' },
        uppercutLeft:    { gif: 'assets/coach/moves/uppercut.gif',        label: 'UPPERCUT LEFT',      cue: 'Drive left uppercut sharply up' },
        uppercutRight:   { gif: 'assets/coach/moves/uppercut.gif',        label: 'UPPERCUT RIGHT',     cue: 'Drive right uppercut sharply up' },
        kick:            { gif: 'assets/coach/moves/kick.gif',            label: 'HIGH KICK',          cue: 'Snap ankle high toward hip level' },
        kickLeft:        { gif: 'assets/coach/moves/kick.gif',            label: 'KICK LEFT',          cue: 'Kick left foot high & clean' },
        kickRight:       { gif: 'assets/coach/moves/kick.gif',            label: 'KICK RIGHT',         cue: 'Kick right foot high & clean' },
        guard:           { gif: 'assets/coach/moves/guard.gif',           label: 'GUARD SHIELD',       cue: 'Bring both wrists tight to face' },
        pushup:          { gif: 'assets/coach/moves/superman_thrust.gif', label: 'SUPERMAN THRUST',    cue: 'Thrust both arms forward/up together' },
        highKnee:        { gif: 'assets/coach/moves/high_knee.gif',       label: 'HIGH KNEES',         cue: 'Drive alternating knees to hip height' },
        highKneeLeft:    { gif: 'assets/coach/moves/high_knee.gif',       label: 'HIGH KNEE LEFT',     cue: 'Lift left knee high toward hip' },
        highKneeRight:   { gif: 'assets/coach/moves/high_knee.gif',       label: 'HIGH KNEE RIGHT',    cue: 'Lift right knee high toward hip' },
        aum:             { gif: 'assets/coach/moves/aum_breath.gif',      label: 'AUM HARMONIC CHANT', cue: '4s slow inhale → 6s steady AUM' },
        idle:            { gif: 'assets/coach/moves/aum_breath.gif',      label: 'GET READY',          cue: 'Stand centered inside camera frame' }
    };

    const STAGE_BRIEFINGS = {
        'games/jetpack-flappy.html': {
            title: 'JETPACK FLAPPY',
            chapter: 'CH 01 · SKYLINE PERIMETER',
            muscle: 'Shoulders · Upper Back',
            accent: '#00e5ff',
            coachLine: 'Flap your arms wide like wings to climb between steam conduits — punch drones out of the sky and squat to drop cleanly.',
            moves: [
                { id: 'thrust', gif: 'assets/coach/moves/arm_flap.gif', name: 'JETPACK THRUST', exergame: 'Arm Flap (T-Pose) or Arms Up', key: 'SPACE / ↑', effect: 'Fires upward jetpack boost', events: ['armFlap', 'armsOverhead', 'jump'] },
                { id: 'blast',  gif: 'assets/coach/moves/jab.gif',      name: 'BLAST DRONES',   exergame: 'Straight Punch (L or R)',      key: 'F',         effect: 'Destroys aerial drones',     events: ['punchLeft', 'punchRight'] },
                { id: 'dive',   gif: 'assets/coach/moves/squat.gif',    name: 'FAST DIVE',      exergame: 'Hold a Squat',                 key: '↓ HOLD',    effect: 'Drops below high conduits',  events: ['squat'] }
            ]
        },
        'games/hoverboard-alley.html': {
            title: 'HOVERBOARD ALLEY',
            chapter: 'CH 02 · ALLEY LOCKDOWN',
            muscle: 'Obliques · Balance (3D)',
            accent: '#ff2a6d',
            coachLine: 'Your torso IS the hoverboard — lean left for the left lane, stand upright for center, lean right for the right lane, and hop barricades!',
            moves: [
                { id: 'steer', gif: 'assets/coach/moves/lean.gif', name: 'CONTINUOUS STEER', exergame: 'Lean Left · Upright · Lean Right', key: '← / →', effect: 'Steers across all 3 alley lanes', events: ['leanLeft', 'leanRight'] },
                { id: 'hop',   gif: 'assets/coach/moves/jump.gif', name: 'BUNNY HOP',        exergame: 'Quick Plyo Jump',                  key: 'SPACE', effect: 'Leaps over street barricades',    events: ['jump'] }
            ]
        },
        'games/industrial-rope.html': {
            title: 'INDUSTRIAL ROPE',
            chapter: 'CH 03 · THE TOXIC VAULT',
            muscle: 'Back · Biceps & Cardio',
            accent: '#22e58b',
            coachLine: 'Haul up the cable with strong Lat Pull-Downs (W-pull) or High Knees to stay above the acid cloud, and lean sideways to swing cables.',
            moves: [
                { id: 'pull',  gif: 'assets/coach/moves/lat_pull.gif',  name: 'LAT PULL-DOWN', exergame: 'Pull elbows wide & down (W-pull)', key: 'SPACE / ↑', effect: 'Hauls Nova up the suspension cable', events: ['latPull', 'curlingLeft', 'curlingRight', 'jump'] },
                { id: 'knees', gif: 'assets/coach/moves/high_knee.gif', name: 'HIGH KNEES',    exergame: 'Alternating High Knees (L / R)',   key: 'SPACE / ↑', effect: 'Rapid cardio rope climb',            events: ['highKneeLeft', 'highKneeRight'] },
                { id: 'swing', gif: 'assets/coach/moves/lean.gif',      name: 'SWING CABLE',   exergame: 'Lean Left or Right',               key: '← / →',     effect: 'Leaps onto adjacent rope anchor',    events: ['leanLeft', 'leanRight'] }
            ]
        },
        'games/rooftop-runner.html': {
            title: 'ROOFTOP RUNNER',
            chapter: 'CH 04 · SKYLINE PURSUIT',
            muscle: 'Legs · Full-Body Parkour',
            accent: '#00e5ff',
            coachLine: 'Full-speed rooftop sprint! Jump gaps cleanly, drop into a squat slide under drones, punch barriers apart, and reach up for overdrive orbs.',
            moves: [
                { id: 'jump',  gif: 'assets/coach/moves/jump.gif',          name: 'LEAP GAPS',      exergame: 'Plyo Jump',              key: 'SPACE',  effect: 'Vaults rooftop chasms',      events: ['jump'] },
                { id: 'slide', gif: 'assets/coach/moves/squat.gif',         name: 'SLIDE DRONES',   exergame: 'Hold a Squat',           key: '↓ HOLD', effect: 'Slides beneath low drones',  events: ['squat'] },
                { id: 'smash', gif: 'assets/coach/moves/jab.gif',           name: 'SMASH BARRIERS', exergame: 'Punch or Cross-Punch',   key: 'F / →',  effect: 'Shatters glass barriers',    events: ['punchLeft', 'punchRight', 'crossPunchLeft', 'crossPunchRight'] },
                { id: 'boost', gif: 'assets/coach/moves/arms_overhead.gif', name: 'OVERDRIVE ORBS', exergame: 'Raise Both Arms Up',     key: '↑',      effect: 'Grabs high sky boost orbs',  events: ['armsOverhead'] }
            ]
        },
        'games/street-brawler.html': {
            title: 'STREET BRAWLER',
            chapter: 'CH 05 · BOULEVARD AMBUSH',
            muscle: 'Upper Body · Combat HIIT',
            accent: '#ff2a6d',
            coachLine: 'Match each enemy with the right strike: Jabs for thugs, Uppercuts to shatter armored brutes, Kicks for low crawlers, and Guard for lasers.',
            moves: [
                { id: 'jab',      gif: 'assets/coach/moves/jab.gif',      name: 'JAB L / R',     exergame: 'Straight Punch (L or R)',        key: '← / →', effect: 'Knocks out thugs on either side', events: ['punchLeft', 'punchRight', 'crossPunchLeft', 'crossPunchRight'] },
                { id: 'uppercut', gif: 'assets/coach/moves/uppercut.gif', name: 'UPPERCUT L / R',exergame: 'Drive bent-elbow fist above chin',key: 'Q / E', effect: 'Breaks heavy armored brutes',     events: ['uppercutLeft', 'uppercutRight'] },
                { id: 'kick',     gif: 'assets/coach/moves/kick.gif',     name: 'HIGH KICK',     exergame: 'Snap Foot Up (L or R)',          key: 'A / D', effect: 'Smashes low cyber crawlers',      events: ['kickLeft', 'kickRight'] },
                { id: 'guard',    gif: 'assets/coach/moves/guard.gif',    name: 'GUARD / DUCK',  exergame: 'Wrists to Face (or Squat)',      key: 'G / ↓', effect: 'Blocks or ducks laser bursts',    events: ['guard', 'squat'] }
            ]
        },
        'games/wall-climber.html': {
            title: 'NEON WALL CLIMBER',
            chapter: 'CH 06 · MAINFRAME SHAFT',
            muscle: 'Shoulders · Plyo & Back',
            accent: '#ffb800',
            coachLine: 'Hang below the plasma pipes — pull down or jump to climb higher, lean or cross-punch to leap across the shaft, and guard against falling debris.',
            moves: [
                { id: 'climb', gif: 'assets/coach/moves/lat_pull.gif',    name: 'CLIMB PIPE',   exergame: 'Lat Pull-Down, Arms Up, or Jump', key: 'SPACE',  effect: 'Climbs upward above toxic gas', events: ['latPull', 'armsOverhead', 'jump'] },
                { id: 'leap',  gif: 'assets/coach/moves/cross_punch.gif', name: 'LEAP WALLS',   exergame: 'Cross-Punch or Lean (L / R)',     key: '← / →',  effect: 'Crosses shaft to opposite wall',events: ['crossPunchLeft', 'crossPunchRight', 'leanLeft', 'leanRight'] },
                { id: 'guard', gif: 'assets/coach/moves/guard.gif',       name: 'BLOCK DEBRIS', exergame: 'Raise Both Wrists to Face',       key: 'G HOLD', effect: 'Shields falling shaft debris',  events: ['guard'] }
            ]
        },
        'games/cyber-train.html': {
            title: 'CYBER-TRAIN CRAWL',
            chapter: 'CH 07 · EXPRESS TUNNEL',
            muscle: 'Chest · Core & Legs',
            accent: '#ff6a00',
            coachLine: 'Stay standing on camera! Thrust both arms forward into a standing Superman Push-Up to fly over live floor wires, and drop low under tunnel girders.',
            moves: [
                { id: 'superman', gif: 'assets/coach/moves/superman_thrust.gif', name: 'SUPERMAN PUSH-UP', exergame: 'Double-Arm Forward Thrust or Arms Up', key: 'SPACE',  effect: 'Launches flying pose over live wires', events: ['pushup', 'armsOverhead'] },
                { id: 'flatten',  gif: 'assets/coach/moves/squat.gif',           name: 'FLATTEN LOW',      exergame: 'Hold a Squat or Wide Sumo Stance',     key: '↓ HOLD', effect: 'Flattens cleanly beneath low girders', events: ['squat', 'wideStance'] }
            ]
        },
        'games/mainframe-boss.html': {
            title: 'MAINFRAME SHOWDOWN',
            chapter: 'CH 08 · DEFEAT VEX-9',
            muscle: 'Boss Finale · Full Body',
            accent: '#ff2a6d',
            coachLine: 'Everything you trained for comes together here: Punch bolts back, Uppercut shield drones, Guard lasers, Jump waves, and raise Arms Up to surge the Cure!',
            moves: [
                { id: 'strike', gif: 'assets/coach/moves/jab.gif',           name: 'DEFLECT / BREAK', exergame: 'Punch Bolts · Uppercut Drones', key: 'F / E',   effect: 'Returns damage to VEX-9 core', events: ['punchLeft', 'punchRight', 'uppercutLeft', 'uppercutRight'] },
                { id: 'surge',  gif: 'assets/coach/moves/arms_overhead.gif', name: 'CURE SURGE',      exergame: 'Raise Both Arms Overhead',      key: '↑',       effect: 'Uploads Cure during core open',events: ['armsOverhead'] },
                { id: 'shield', gif: 'assets/coach/moves/guard.gif',         name: 'REFLECT LASER',   exergame: 'Wrists to Face (Guard Hold)',   key: 'G HOLD',  effect: 'Reflects crimson core laser',  events: ['guard'] },
                { id: 'evade',  gif: 'assets/coach/moves/jump.gif',          name: 'JUMP / DUCK',     exergame: 'Jump Shockwaves · Squat Beams', key: 'SPACE / ↓',effect: 'Evades floor & sweep attacks', events: ['jump', 'squat'] }
            ]
        },
        'games/resonance-sanctuary.html': {
            title: 'RESONANCE SANCTUARY',
            chapter: 'CH 09 · COOL-DOWN FINALE',
            muscle: 'Breath · Heart-Rate Recovery',
            accent: '#22e58b',
            coachLine: 'Mission accomplished — now stand still, enable your microphone, inhale deeply for 4 seconds, and hold 5 long steady AUM chants as your heart rate drops.',
            moves: [
                { id: 'aum',  gif: 'assets/coach/moves/aum_breath.gif',    name: '5× LONG AUM CHANT', exergame: 'Mic: 4s Inhale → 6s Steady A-O-M', key: 'SPACE HOLD', effect: 'Locks all 5 harmonic Resonance Rings', events: ['armsOverhead'] },
                { id: 'calm', gif: 'assets/coach/moves/arms_overhead.gif', name: 'SILENT FALLBACK',   exergame: 'Hold Arms Up (if no mic available)',key: 'X = Noise', effect: 'Simulates clean harmonic chant',       events: ['armsOverhead'] }
            ]
        }
    };

    function getSeen(storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        if (!ls) return {};
        try { return JSON.parse(ls.getItem(SEEN_KEY) || '{}') || {}; } catch (_) { return {}; }
    }

    function markSeen(gameFile, storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        if (!ls || !gameFile) return;
        const seen = getSeen(ls);
        seen[gameFile] = true;
        try { ls.setItem(SEEN_KEY, JSON.stringify(seen)); } catch (_) {}
    }

    function getSkipSeen(storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        if (!ls) return false;
        try { return ls.getItem(SKIP_KEY) === '1'; } catch (_) { return false; }
    }

    function setSkipSeen(flag, storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        if (!ls) return !!flag;
        try { ls.setItem(SKIP_KEY, flag ? '1' : '0'); } catch (_) {}
        return !!flag;
    }

    function shouldShowBriefing(gameFile, force, storage) {
        if (!STAGE_BRIEFINGS[gameFile]) return false;
        if (force) return true;
        if (getSkipSeen(storage) && getSeen(storage)[gameFile]) return false;
        return true;
    }

    function resolveMoveGif(moveName) {
        return MOVE_GIF_MAP[moveName] || MOVE_GIF_MAP.idle;
    }

    // ---- Upgraded Left-Rail Live Coach (GIF + cue synced to expectMove) ----
    const LiveCoach = {
        _lastSrc: null,
        show(moveName) {
            if (typeof document === 'undefined') return;
            const info = resolveMoveGif(moveName || 'idle');
            const img = document.getElementById('coach-move-gif');
            const cue = document.getElementById('coach-move-cue');
            if (img && this._lastSrc !== info.gif) {
                this._lastSrc = info.gif;
                img.src = info.gif;
                img.alt = info.label;
            }
            if (cue) cue.innerText = info.cue;
        }
    };

    // ---- Interactive Pre-Game Mission Briefing Controller ----
    const MissionBriefing = {
        active: false,
        _gameFile: null,
        _onStart: null,
        _unsub: null,
        _autoTimer: null,
        _detected: new Set(),
        _micStream: null,
        _micCtx: null,
        _micRaf: null,

        open(gameFile, opts) {
            const o = opts || {};
            const spec = STAGE_BRIEFINGS[gameFile];
            if (!spec || typeof document === 'undefined' || !shouldShowBriefing(gameFile, !!o.force)) {
                if (typeof o.onStart === 'function') o.onStart();
                return;
            }
            const modal = document.getElementById('mission-briefing-modal');
            if (!modal) {
                if (typeof o.onStart === 'function') o.onStart();
                return;
            }

            this.close();
            this.active = true;
            this._gameFile = gameFile;
            this._onStart = o.onStart || null;
            this._detected = new Set();

            const isKb = typeof window !== 'undefined' && !!window.KEYBOARD_MODE;
            modal.style.setProperty('--brief-accent', spec.accent);

            const kicker = document.getElementById('brief-kicker');
            const title = document.getElementById('brief-title');
            const muscle = document.getElementById('brief-muscle');
            const quote = document.getElementById('brief-coach-line');
            const grid = document.getElementById('brief-moves-grid');
            const status = document.getElementById('brief-warmup-status');
            const skipChk = document.getElementById('brief-skip-seen');
            const micBox = document.getElementById('brief-mic-box');

            if (micBox) {
                const isSanctuary = gameFile === 'games/resonance-sanctuary.html';
                micBox.style.display = isSanctuary ? 'flex' : 'none';
                const micStatus = document.getElementById('brief-mic-status');
                if (micStatus) { micStatus.innerText = 'Test your microphone before the 5× AUM breath cycle begins.'; micStatus.classList.remove('ok', 'err'); }
                const bars = document.getElementById('brief-mic-bars');
                if (bars && !bars.children.length) {
                    bars.innerHTML = Array.from({ length: 12 }, () => '<span class="mic-bar-seg"></span>').join('');
                }
            }

            if (kicker) kicker.innerText = o.chapterLabel || spec.chapter;
            if (title) title.innerText = spec.title;
            if (muscle) muscle.innerText = spec.muscle;
            if (quote) quote.innerText = `"${spec.coachLine}"`;
            if (skipChk) skipChk.checked = getSkipSeen();

            if (grid) {
                grid.innerHTML = spec.moves.map((m) => `
                    <div class="brief-move-card" data-move-id="${m.id}">
                        <div class="brief-gif-wrap">
                            <img src="${m.gif}" alt="${m.name}" class="brief-gif" />
                            ${!isKb ? `<span class="brief-check-pill" id="brief-pill-${m.id}">TRY IT</span>` : `<span class="brief-key-pill">${m.key}</span>`}
                        </div>
                        <div class="brief-move-meta">
                            <div class="brief-move-name">${m.name}</div>
                            <div class="brief-move-how">${isKb ? `Key: ${m.key} · ${m.exergame}` : m.exergame}</div>
                            <div class="brief-move-effect">${m.effect}</div>
                        </div>
                    </div>
                `).join('');
            }

            if (status) {
                status.innerText = isKb
                    ? 'KEYBOARD MODE — REVIEW CONTROLS & PRESS SPACE TO LAUNCH'
                    : `EXERGAME WARM-UP · TRY EACH MOVE ON CAMERA (0 / ${spec.moves.length}) — OR PRESS SPACE TO START NOW`;
            }

            // Interactive webcam warm-up: listen on MotionBus and light each tested card emerald green!
            if (!isKb && typeof motionBus !== 'undefined' && typeof motionBus.on === 'function') {
                this._unsub = motionBus.on('*', (evt) => {
                    if (!this.active) return;
                    let matchedAny = false;
                    for (const m of spec.moves) {
                        if (!this._detected.has(m.id) && m.events.includes(evt)) {
                            this._detected.add(m.id);
                            matchedAny = true;
                            const card = modal.querySelector(`.brief-move-card[data-move-id="${m.id}"]`);
                            const pill = document.getElementById(`brief-pill-${m.id}`);
                            if (card) card.classList.add('detected');
                            if (pill) pill.innerText = '✓ READY';
                        }
                    }
                    if (matchedAny) {
                        if (typeof audio !== 'undefined' && typeof audio.playCollect === 'function') {
                            try { audio.playCollect(); } catch (_) {}
                        }
                        if (status) {
                            if (this._detected.size >= spec.moves.length) {
                                status.innerText = `✓ ALL ${spec.moves.length} MOVES VERIFIED — LAUNCHING STAGE!`;
                                if (this._autoTimer) clearTimeout(this._autoTimer);
                                this._autoTimer = setTimeout(() => this.startStage(), 850);
                            } else {
                                status.innerText = `EXERGAME WARM-UP · ${this._detected.size} / ${spec.moves.length} MOVES READY — KEEP GOING OR PRESS SPACE`;
                            }
                        }
                    }
                });
            }

            modal.classList.add('active');
            const startBtn = document.getElementById('btn-brief-start');
            if (startBtn) {
                try { startBtn.focus({ preventScroll: true }); } catch (_) {}
            }
        },

        async testMic() {
            const st = document.getElementById('brief-mic-status');
            const barsEl = document.getElementById('brief-mic-bars');
            this._stopMicTest();
            if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                if (st) { st.innerText = 'Microphone API unavailable here — you can hold SPACE or Arms Up in Sanctuary.'; st.classList.add('err'); }
                return;
            }
            if (st) { st.innerText = 'Requesting microphone permission...'; st.classList.remove('ok', 'err'); }
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                if (!this.active) { stream.getTracks().forEach(t => t.stop()); return; }
                this._micStream = stream;
                const AC = window.AudioContext || window.webkitAudioContext;
                const ctx = new AC();
                this._micCtx = ctx;
                const src = ctx.createMediaStreamSource(stream);
                const an = ctx.createAnalyser();
                an.fftSize = 256;
                src.connect(an);
                const bins = new Uint8Array(an.frequencyBinCount);
                let heardVoice = false;
                if (st) st.innerText = 'Mic live — hum "AUM" to verify signal!';
                const tick = () => {
                    if (!this.active || !this._micStream) return;
                    an.getByteFrequencyData(bins);
                    let sum = 0;
                    for (let i = 2; i < 30; i++) sum += bins[i];
                    const avg = sum / 28;
                    if (avg > 18 && !heardVoice) {
                        heardVoice = true;
                        if (st) { st.innerText = '✓ MICROPHONE LIVE & CLEAR — READY FOR RESONANCE SANCTUARY!'; st.classList.add('ok'); }
                    }
                    if (barsEl) {
                        const segs = barsEl.children;
                        for (let i = 0; i < segs.length; i++) {
                            const v = bins[2 + i * 2] || 0;
                            segs[i].style.height = Math.max(14, Math.min(100, Math.round((v / 200) * 100))) + '%';
                            segs[i].classList.toggle('hot', v > 42);
                        }
                    }
                    this._micRaf = requestAnimationFrame(tick);
                };
                tick();
            } catch (err) {
                if (st) { st.innerText = 'Mic blocked — allow access or use SPACE / Arms Up fallback inside Sanctuary.'; st.classList.add('err'); }
            }
        },

        _stopMicTest() {
            if (this._micRaf) { cancelAnimationFrame(this._micRaf); this._micRaf = null; }
            if (this._micStream) {
                try { this._micStream.getTracks().forEach(t => t.stop()); } catch (_) {}
                this._micStream = null;
            }
            if (this._micCtx) {
                try { this._micCtx.close(); } catch (_) {}
                this._micCtx = null;
            }
        },

        toggleSkipSeen(checked) {
            setSkipSeen(!!checked);
        },

        startStage() {
            if (!this.active) return;
            const file = this._gameFile;
            const cb = this._onStart;
            markSeen(file);
            this.close();
            if (typeof cb === 'function') cb();
        },

        close() {
            this._stopMicTest();
            this.active = false;
            this._gameFile = null;
            this._onStart = null;
            this._detected = new Set();
            if (this._unsub) { this._unsub(); this._unsub = null; }
            if (this._autoTimer) { clearTimeout(this._autoTimer); this._autoTimer = null; }
            if (typeof document !== 'undefined') {
                const modal = document.getElementById('mission-briefing-modal');
                if (modal) modal.classList.remove('active');
            }
        }
    };

    if (typeof window !== 'undefined' && window.addEventListener) {
        window.addEventListener('keydown', (e) => {
            if (!MissionBriefing.active) return;
            if (e.code === 'Space' || e.code === 'Enter') {
                e.preventDefault();
                e.stopImmediatePropagation();
                MissionBriefing.startStage();
            } else if (e.code === 'Escape') {
                e.preventDefault();
                e.stopImmediatePropagation();
                MissionBriefing.startStage();
            }
        }, true);
    }

    const api = {
        MOVE_GIF_MAP,
        STAGE_BRIEFINGS,
        resolveMoveGif,
        getSeen, markSeen, getSkipSeen, setSkipSeen, shouldShowBriefing,
        LiveCoach,
        MissionBriefing
    };
    root.MissionBriefingEngine = api;
    root.MissionBriefing = MissionBriefing;
    root.LiveCoach = LiveCoach;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
