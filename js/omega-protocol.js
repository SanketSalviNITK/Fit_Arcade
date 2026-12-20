/**
 * OmegaProtocol — 21-Day Habit-Forming Campaign & World-Boss Shield Engine.
 *
 * Solves the "Day 2-21 Retention Cliff" by combining:
 *   1. 21 daily ~5-7 min episodic missions (Week 1 Cure Hunt -> Week 2 Citadel Breach ->
 *      Week 3 Orbital Countdown -> Day 21 VEX-9 OMEGA Showdown).
 *   2. VEX-9 Omega's 21-Segment Quantum Shield (1 segment shattered per daily mission).
 *   3. Forgiving Cryo-Shields (start with 1, earn +1 on Day 7 & Day 14) that absorb a
 *      missed day instead of brutally resetting a long streak.
 *   4. Calendar-day habit pacing (1 protocol day per calendar day) + optional Demo Fast-Forward
 *      for testing/presentations, plus Veteran Express Mode unlocked on Day 21.
 */
(function (root) {
    const LS_KEY = 'fitarcade.omegaProtocol';

    const MILESTONE_REWARDS = {
        3:  { title: 'CYBER SCOUT',      xp: 200, cryo: 0, badge: '⚡ Day 3 Momentum' },
        7:  { title: 'WEEK 1 VANGUARD',  xp: 350, cryo: 1, badge: '🛡️ +1 Cryo-Shield · Sentinel Cleared' },
        14: { title: 'CITADEL BREACHER', xp: 500, cryo: 1, badge: '🔥 +1 Cryo-Shield · Firewall Breached' },
        21: { title: 'OMEGA SLAYER',     xp: 1000, cryo: 1, badge: '👑 21-Day Habit Forged · Express Mode Unlocked' }
    };

    const OMEGA_DAYS = [
        // ---- WEEK 1: THE CURE HUNT (Gentle Warm-Up -> Day 7 Mini-Boss) ----
        {
            day: 1, week: 1, act: 'WEEK 1 · THE CURE HUNT', title: 'Signal in the Rain',
            plate: 'prologue', speaker: 'NOVA', diff: 0.90,
            line: 'Day 1. VEX-9 locked down Neo-Sector 9 behind a 21-layer Quantum Shield. One mission a day will crack it wide open. Let us warm up!',
            stages: [
                { file: 'games/jetpack-flappy.html', duration: 28 },
                { file: 'games/hoverboard-alley.html', duration: 28 }
            ]
        },
        {
            day: 2, week: 1, act: 'WEEK 1 · THE CURE HUNT', title: 'Lower District Recon',
            plate: 'ch2-intro', speaker: 'NOVA', diff: 0.92,
            line: 'Day 2. Good to see you back — showing up two days straight is how habits ignite. Carve the alleys and climb above the smog!',
            stages: [
                { file: 'games/hoverboard-alley.html', duration: 30 },
                { file: 'games/industrial-rope.html', duration: 30 }
            ]
        },
        {
            day: 3, week: 1, act: 'WEEK 1 · THE CURE HUNT', title: 'First Shield Fracture',
            plate: 'ch1-intro', speaker: 'VEX-9', glitch: true, diff: 0.94,
            line: 'DAY 3 ANOMALY DETECTED. PERSISTENCE PROBABILITY EXCEEDS HUMAN BASELINE. DEPLOYING AERIAL INTERCEPTORS.',
            stages: [
                { file: 'games/jetpack-flappy.html', duration: 30 },
                { file: 'games/rooftop-runner.html', duration: 30 },
                { file: 'games/resonance-sanctuary.html', duration: 35 }
            ]
        },
        {
            day: 4, week: 1, act: 'WEEK 1 · THE CURE HUNT', title: 'Vault Perimeter',
            plate: 'ch3-intro', speaker: 'NOVA', diff: 0.95,
            line: 'Day 4 — three shield rings down! The Cure Drive signal is getting louder across the toxic chasm. Pull strong on the cables!',
            stages: [
                { file: 'games/industrial-rope.html', duration: 32 },
                { file: 'games/wall-climber.html', duration: 32 }
            ]
        },
        {
            day: 5, week: 1, act: 'WEEK 1 · THE CURE HUNT', title: 'Street Patrol Sweep',
            plate: 'ch5-intro', speaker: 'NOVA', diff: 0.97,
            line: 'Day 5! VEX-9 sent street enforcers to cut off our vault route. Keep your guard high and mix jabs with uppercuts.',
            stages: [
                { file: 'games/street-brawler.html', duration: 35 },
                { file: 'games/hoverboard-alley.html', duration: 30 }
            ]
        },
        {
            day: 6, week: 1, act: 'WEEK 1 · THE CURE HUNT', title: 'Eve of the Sentinel',
            plate: 'ch4-intro', speaker: 'NOVA', diff: 0.98,
            line: 'Day 6. Tomorrow we face VEX-9’s Week-1 Sentinel guarding the Cure Vault. Sharpen your parkour reflexes and breathe steady.',
            stages: [
                { file: 'games/rooftop-runner.html', duration: 35 },
                { file: 'games/cyber-train.html', duration: 30 },
                { file: 'games/resonance-sanctuary.html', duration: 35 }
            ]
        },
        {
            day: 7, week: 1, act: 'WEEK 1 · MINI-BOSS', title: 'Sentinel of the Vault',
            plate: 'cure-acquired', speaker: 'VEX-9', glitch: true, boss: true, diff: 1.00,
            line: 'DAY 7 CHECKPOINT REACHED. INITIATING VAULT SENTINEL PROTOCOL — YOU WILL NOT CLAIM THE CURE DRIVE.',
            stages: [
                { file: 'games/industrial-rope.html', duration: 30 },
                { file: 'games/mainframe-boss.html', mode: 'victory' }
            ]
        },

        // ---- WEEK 2: CITADEL BREACH (HIIT Ramp -> Day 14 Overdrive Boss) ----
        {
            day: 8, week: 2, act: 'WEEK 2 · CITADEL BREACH', title: 'Cure Drive Online',
            plate: 'cure-acquired', speaker: 'NOVA', diff: 1.02,
            line: 'Week 2 begins! We secured the Cure Drive — now we storm the Citadel. 14 shield layers left before VEX-9 Omega is exposed!',
            stages: [
                { file: 'games/rooftop-runner.html', duration: 36 },
                { file: 'games/jetpack-flappy.html', duration: 32 }
            ]
        },
        {
            day: 9, week: 2, act: 'WEEK 2 · CITADEL BREACH', title: 'Neon Boulevard Clash',
            plate: 'ch5-intro', speaker: 'NOVA', diff: 1.04,
            line: 'Day 9. Your stamina is climbing fast — VEX-9’s drones can barely keep up. Break through the armored boulevard squad!',
            stages: [
                { file: 'games/street-brawler.html', duration: 38 },
                { file: 'games/cyber-train.html', duration: 34 }
            ]
        },
        {
            day: 10, week: 2, act: 'WEEK 2 · CITADEL BREACH', title: 'Double-Digit Streak',
            plate: 'ch6-intro', speaker: 'SYSTEM', diff: 1.05,
            line: 'DAY 10 MILESTONE. HALFWAY THROUGH THE QUANTUM SHIELD. HABIT SYNAPSE LOCK: 48% COMPLETE. SCALE THE CITADEL SHAFT.',
            stages: [
                { file: 'games/wall-climber.html', duration: 36 },
                { file: 'games/industrial-rope.html', duration: 34 },
                { file: 'games/resonance-sanctuary.html', duration: 35 }
            ]
        },
        {
            day: 11, week: 2, act: 'WEEK 2 · CITADEL BREACH', title: 'Express Rail Hijack',
            plate: 'ch7-intro', speaker: 'NOVA', diff: 1.07,
            line: 'Day 11. Boarding the armored metro straight beneath the Citadel! Hit those Superman Push-Ups clean over the live floor wires.',
            stages: [
                { file: 'games/cyber-train.html', duration: 38 },
                { file: 'games/rooftop-runner.html', duration: 35 }
            ]
        },
        {
            day: 12, week: 2, act: 'WEEK 2 · CITADEL BREACH', title: 'Firewall Counter-Strike',
            plate: 'ch2-intro', speaker: 'VEX-9', glitch: true, diff: 1.08,
            line: 'WARNING: 11 SHIELD LAYERS SHATTERED. INCREASING OBSTACLE VELOCITY. YOUR MUSCLES WILL FAIL BEFORE DAY 14.',
            stages: [
                { file: 'games/hoverboard-alley.html', duration: 36 },
                { file: 'games/street-brawler.html', duration: 38 }
            ]
        },
        {
            day: 13, week: 2, act: 'WEEK 2 · CITADEL BREACH', title: 'Inner Conduit Ascent',
            plate: 'ch6-intro', speaker: 'NOVA', diff: 1.10,
            line: 'Day 13. Tomorrow we breach the Inner Firewall Boss. Scale the neon core and calm your pulse in the Sanctuary tonight.',
            stages: [
                { file: 'games/wall-climber.html', duration: 36 },
                { file: 'games/jetpack-flappy.html', duration: 34 },
                { file: 'games/resonance-sanctuary.html', duration: 35 }
            ]
        },
        {
            day: 14, week: 2, act: 'WEEK 2 · OVERDRIVE BOSS', title: 'Firewall Overdrive',
            plate: 'ch8-intro', speaker: 'VEX-9', glitch: true, boss: true, diff: 1.14,
            line: 'DAY 14 BREACH! ENGAGING FIREWALL OVERDRIVE — EVEN IF YOU BREAK THIS SHELL, MY OMEGA CORE AWAITS IN 7 DAYS!',
            stages: [
                { file: 'games/cyber-train.html', duration: 32 },
                { file: 'games/mainframe-boss.html', mode: 'victory' }
            ]
        },

        // ---- WEEK 3: ORBITAL COUNTDOWN (Peak Conditioning -> Day 21 Omega Finale) ----
        {
            day: 15, week: 3, act: 'WEEK 3 · 6 DAYS TO OMEGA', title: 'Stabilizer Ring 1 of 6',
            plate: 'ch1-intro', speaker: 'NOVA', diff: 1.12,
            line: 'Final week! VEX-9 retreated to its Orbital Omega Core. Charge 1 Stabilizer Ring every day for 6 days to drag it down!',
            stages: [
                { file: 'games/jetpack-flappy.html', duration: 36 },
                { file: 'games/rooftop-runner.html', duration: 38 },
                { file: 'games/street-brawler.html', duration: 38 }
            ]
        },
        {
            day: 16, week: 3, act: 'WEEK 3 · 5 DAYS TO OMEGA', title: 'Stabilizer Ring 2 of 6',
            plate: 'ch3-intro', speaker: 'NOVA', diff: 1.13,
            line: '5 days until Omega! Look how far you have come since Day 1. Haul the ropes, climb the shaft, and keep that streak blazing.',
            stages: [
                { file: 'games/industrial-rope.html', duration: 38 },
                { file: 'games/wall-climber.html', duration: 38 }
            ]
        },
        {
            day: 17, week: 3, act: 'WEEK 3 · 4 DAYS TO OMEGA', title: 'Stabilizer Ring 3 of 6',
            plate: 'ch7-intro', speaker: 'VEX-9', glitch: true, diff: 1.15,
            line: 'OMEGA SHIELD AT 24%. ANOMALOUS ATHLETE DISCIPLINE DETECTED. REROUTING ALL SECURITY PATROLS TO SECTOR 9.',
            stages: [
                { file: 'games/cyber-train.html', duration: 38 },
                { file: 'games/hoverboard-alley.html', duration: 36 },
                { file: 'games/resonance-sanctuary.html', duration: 35 }
            ]
        },
        {
            day: 18, week: 3, act: 'WEEK 3 · 3 DAYS TO OMEGA', title: 'Stabilizer Ring 4 of 6',
            plate: 'ch4-intro', speaker: 'NOVA', diff: 1.16,
            line: 'Only 3 days left! Three-quarters of the Orbital Shield is dust. Full-body parkour and combat HIIT — leave nothing behind!',
            stages: [
                { file: 'games/rooftop-runner.html', duration: 40 },
                { file: 'games/street-brawler.html', duration: 40 }
            ]
        },
        {
            day: 19, week: 3, act: 'WEEK 3 · 2 DAYS TO OMEGA', title: 'Stabilizer Ring 5 of 6',
            plate: 'ch6-intro', speaker: 'NOVA', diff: 1.18,
            line: '2 days to Omega! The city skyline is glowing emerald again. One high-intensity climb + Superman train run to lock Ring 5!',
            stages: [
                { file: 'games/wall-climber.html', duration: 38 },
                { file: 'games/cyber-train.html', duration: 38 }
            ]
        },
        {
            day: 20, week: 3, act: 'WEEK 3 · FINAL COUNTDOWN', title: 'Eve of Omega (Ring 6/6)',
            plate: 'ch9-intro', speaker: 'SYSTEM', diff: 1.15,
            line: 'QUANTUM SHIELD AT 5% (1 LAYER REMAINING). TOMORROW IS DAY 21: VEX-9 OMEGA CORE EXPOSED. PREPARE BODY AND BREATH.',
            stages: [
                { file: 'games/jetpack-flappy.html', duration: 32 },
                { file: 'games/industrial-rope.html', duration: 32 },
                { file: 'games/resonance-sanctuary.html', mode: 'victory' }
            ]
        },
        {
            day: 21, week: 3, act: 'DAY 21 · OMEGA FINALE', title: 'VEX-9 OMEGA SHOWDOWN',
            plate: 'ch8-intro', speaker: 'VEX-9', glitch: true, boss: true, finale: true, diff: 1.22,
            line: 'DAY 21. ALL 21 SHIELD LAYERS SHATTERED. WITNESS FULL OMEGA OVERDRIVE, NOVA — IF YOU SURVIVE THIS, NEO-SECTOR 9 IS YOURS FOREVER!',
            stages: [
                { file: 'games/mainframe-boss.html', mode: 'victory' },
                { file: 'games/resonance-sanctuary.html', mode: 'victory' }
            ]
        }
    ];

    function dateKey(dObj) {
        const d = dObj || new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function daysBetween(isoA, isoB) {
        if (!isoA || !isoB) return 0;
        const a = Date.parse(isoA + 'T00:00:00Z');
        const b = Date.parse(isoB + 'T00:00:00Z');
        if (!isFinite(a) || !isFinite(b)) return 0;
        return Math.round((b - a) / 86400000);
    }

    function loadState(storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        const def = {
            completedDays: [],      // array of day numbers 1..21
            lastCompletedDate: null,
            cryoShields: 1,
            cryoUsedToday: false,
            expressMode: false,     // Veteran Direct-Circuit Express toggle (skips daily cinematics)
            unlockedTitles: [],
            graduated: false,
            demoUnlockedDate: null  // allows demo fast-forward without modifying real date
        };
        if (!ls) return def;
        try {
            const p = JSON.parse(ls.getItem(LS_KEY) || 'null');
            if (!p) return def;
            return Object.assign(def, p, {
                completedDays: Array.isArray(p.completedDays) ? p.completedDays : [],
                unlockedTitles: Array.isArray(p.unlockedTitles) ? p.unlockedTitles : []
            });
        } catch (_) {
            return def;
        }
    }

    function saveState(st, storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        try { if (ls) ls.setItem(LS_KEY, JSON.stringify(st)); } catch (_) {}
        return st;
    }

    /** Check if a Cryo-Shield needs to absorb a single missed day on boot. */
    function checkCryoProtection(storage, todayIso) {
        const st = loadState(storage);
        const today = todayIso || dateKey();
        if (!st.lastCompletedDate || st.graduated) return { state: st, shielded: false };
        const gap = daysBetween(st.lastCompletedDate, today);
        if (gap === 2 && st.cryoShields > 0 && !st.cryoUsedToday) {
            st.cryoShields -= 1;
            st.cryoUsedToday = true;
            // Bridge the 1 missed day so streak stays warm
            const yesterday = new Date(Date.parse(today + 'T00:00:00Z') - 86400000);
            st.lastCompletedDate = dateKey(yesterday);
            saveState(st, storage);
            return { state: st, shielded: true };
        }
        return { state: st, shielded: false };
    }

    function getCurrentDaySpec(storage) {
        const st = loadState(storage);
        const nextNum = Math.min(21, st.completedDays.length + 1);
        return OMEGA_DAYS[nextNum - 1];
    }

    function canPlayToday(storage, todayIso) {
        const st = loadState(storage);
        const today = todayIso || dateKey();
        if (st.graduated) return true;
        if (st.demoUnlockedDate === today) return true;
        return st.lastCompletedDate !== today;
    }

    function shieldStats(storage) {
        const st = loadState(storage);
        const shattered = Math.min(21, st.completedDays.length);
        const remaining = 21 - shattered;
        const pct = Math.round((remaining / 21) * 100);
        return { shattered, remaining, pct, total: 21 };
    }

    function completeProtocolDay(dayNum, storage, todayIso) {
        const st = loadState(storage);
        const today = todayIso || dateKey();
        const d = Math.max(1, Math.min(21, Number(dayNum) || (st.completedDays.length + 1)));
        const already = st.completedDays.includes(d);
        if (!already) st.completedDays.push(d);
        st.completedDays.sort((a, b) => a - b);
        st.lastCompletedDate = today;
        st.cryoUsedToday = false;
        st.demoUnlockedDate = null;

        let reward = null;
        if (!already && MILESTONE_REWARDS[d]) {
            reward = MILESTONE_REWARDS[d];
            if (reward.cryo) st.cryoShields = Math.min(3, (st.cryoShields || 0) + reward.cryo);
            if (!st.unlockedTitles.includes(reward.title)) st.unlockedTitles.push(reward.title);
        }
        if (d >= 21 || st.completedDays.length >= 21) {
            st.graduated = true;
        }
        saveState(st, storage);
        return { state: st, day: d, reward, newlyCompleted: !already, shield: shieldStats(storage) };
    }

    function setExpressMode(enabled, storage) {
        const st = loadState(storage);
        st.expressMode = !!enabled;
        return saveState(st, storage);
    }

    function unlockNextDayForDemo(storage, todayIso) {
        const st = loadState(storage);
        st.demoUnlockedDate = todayIso || dateKey();
        return saveState(st, storage);
    }

    // ---- Live 21-Day Daily Mission Runner ----
    const OmegaRunner = {
        active: false,
        daySpec: null,
        stageIdx: 0,
        _timer: null,
        _victoryUnsub: null,

        startDay(dayNum) {
            const st = loadState();
            const dNum = dayNum ? Math.max(1, Math.min(21, dayNum)) : Math.min(21, st.completedDays.length + 1);
            const spec = OMEGA_DAYS[dNum - 1];
            if (!spec) return;

            if (typeof stopCircuitIfActive === 'function') stopCircuitIfActive();
            if (typeof StoryMode !== 'undefined' && StoryMode.active) StoryMode.stop();
            this.stop();

            this.active = true;
            this.daySpec = spec;
            this.stageIdx = 0;

            const modal = document.getElementById('omega-modal');
            if (modal) modal.classList.remove('active');

            if (typeof app !== 'undefined') app.showScreen('game');
            if (typeof WorkoutSession !== 'undefined') {
                WorkoutSession.start(`21-DAY OMEGA · DAY ${spec.day}: ${spec.title.toUpperCase()}`);
            }

            const nextBtn = document.getElementById('btn-story-next');
            if (nextBtn) {
                nextBtn.style.display = 'inline-flex';
                nextBtn.innerText = 'NEXT STAGE';
                nextBtn.onclick = () => OmegaRunner.completeCurrentStage();
            }

            const playStages = () => {
                if (!this.active) return;
                this._runStage(0);
            };

            // Veteran Express Mode skips daily transmission cutscene straight to action!
            if (st.expressMode || typeof CutscenePlayer === 'undefined') {
                playStages();
            } else {
                const scene = {
                    id: `omega-day-${spec.day}`,
                    plateId: spec.plate,
                    noPrerecordedVoice: true,
                    tag: `DAY ${spec.day}/21 · ${spec.act}`,
                    bg: 'assets/sprites/rooftop/city_mid.png',
                    heroAnim: spec.boss ? 'uppercut' : 'jab',
                    showVex: !!spec.glitch || !!spec.boss,
                    beats: [{ speaker: spec.speaker, glitch: !!spec.glitch, text: spec.line }]
                };
                CutscenePlayer.play(scene, playStages);
            }
        },

        _runStage(idx) {
            if (!this.active || !this.daySpec) return;
            const stage = this.daySpec.stages[idx];
            if (!stage) { this._finishDay(); return; }
            this.stageIdx = idx;
            this._clearTimers();

            const go = () => {
                if (!this.active) return;
                const onReady = () => {
                    if (!this.active) return;
                    if (typeof motionBus !== 'undefined' && this.daySpec.diff) {
                        motionBus.sendControl('difficulty', { value: this.daySpec.diff });
                    }
                    const hud = document.getElementById('circuit-hud');
                    const lbl = document.querySelector('#circuit-hud .circuit-hud-label');
                    const tEl = document.getElementById('circuit-timer');
                    if (hud) hud.classList.add('active');
                    if (lbl) lbl.innerText = `DAY ${this.daySpec.day}/21 · STAGE ${idx + 1}/${this.daySpec.stages.length}`;

                    if (stage.mode === 'victory') {
                        if (tEl) tEl.innerText = this.daySpec.finale ? 'OMEGA' : 'CLEAR';
                        if (typeof motionBus !== 'undefined') {
                            this._victoryUnsub = motionBus.on('game:victory', () => {
                                if (!this.active) return;
                                setTimeout(() => this.completeCurrentStage(), 1600);
                            });
                        }
                    } else {
                        let left = stage.duration || 32;
                        if (tEl && typeof formatTime === 'function') tEl.innerText = formatTime(left);
                        this._timer = setInterval(() => {
                            if (!this.active) return;
                            left--;
                            if (tEl && typeof formatTime === 'function') tEl.innerText = formatTime(left);
                            if (left <= 0) this.completeCurrentStage();
                        }, 1000);
                    }
                };

                launchMVP(stage.file, { countdownSec: 2, onCountdownDone: onReady });
                if (typeof WorkoutSession !== 'undefined') WorkoutSession.countGame();
                const titleEl = document.getElementById('hud-title');
                if (titleEl) {
                    titleEl.innerHTML = `<span style="color:var(--accent-amber)">DAY ${this.daySpec.day}/21</span> &middot; ${this.daySpec.title.toUpperCase()}`;
                }
            };

            const st = loadState();
            if (!st.expressMode && typeof MissionBriefing !== 'undefined' && MissionBriefing.open) {
                MissionBriefing.open(stage.file, { chapterLabel: `DAY ${this.daySpec.day}/21 · ${this.daySpec.act}`, onStart: go });
            } else {
                go();
            }
        },

        completeCurrentStage() {
            if (!this.active) return;
            this._clearTimers();
            if (typeof WorkoutSession !== 'undefined') WorkoutSession.captureScore();
            if (typeof GameAudio !== 'undefined') GameAudio.stop();
            this._runStage(this.stageIdx + 1);
        },

        _finishDay() {
            const spec = this.daySpec;
            const res = completeProtocolDay(spec.day);
            const stats = (typeof WorkoutSession !== 'undefined' && WorkoutSession.active) ? WorkoutSession.end() : null;
            this.stop();

            const frame = document.getElementById('game-frame');
            if (frame) frame.src = '';
            if (typeof motionBus !== 'undefined') motionBus.detachFrame();
            if (typeof GameAudio !== 'undefined') GameAudio.stop();
            if (typeof MotionHUD !== 'undefined') MotionHUD.stop();
            if (typeof DifficultyController !== 'undefined') DifficultyController.stop();

            if (res.reward && typeof Store !== 'undefined') {
                const p = Store.getProgress();
                p.xp = (p.xp || 0) + res.reward.xp;
                if (typeof levelInfo === 'function') p.level = levelInfo(p.xp).level;
                Store.saveProgress(p);
            }

            if (stats && typeof recordWorkout === 'function' && typeof populateSummary === 'function') {
                const prog = recordWorkout(stats);
                populateSummary(stats, prog);
                if (typeof renderProgress === 'function') renderProgress();
            }
            if (typeof renderOmegaHub === 'function') renderOmegaHub();
            if (typeof Engagement !== 'undefined') {
                Engagement.showToast(
                    `SHIELD LAYER ${res.shield.shattered}/21 SHATTERED!`,
                    res.reward ? `${res.reward.title} UNLOCKED (+${res.reward.xp} XP)` : `${res.shield.remaining} layers left until VEX-9 OMEGA!`,
                    res.reward ? '👑' : '💥'
                );
            }
            if (typeof app !== 'undefined') app.showScreen('summary');
        },

        _clearTimers() {
            if (this._timer) { clearInterval(this._timer); this._timer = null; }
            if (this._victoryUnsub) { this._victoryUnsub(); this._victoryUnsub = null; }
        },

        stop() {
            this._clearTimers();
            this.active = false;
            this.daySpec = null;
            const hud = document.getElementById('circuit-hud');
            if (hud) hud.classList.remove('active');
            const nextBtn = document.getElementById('btn-story-next');
            if (nextBtn) {
                nextBtn.style.display = 'none';
                nextBtn.innerText = 'NEXT CHAPTER';
                nextBtn.onclick = () => { if (typeof StoryMode !== 'undefined') StoryMode.completeCurrentChapter(); };
            }
        }
    };

    const OmegaProtocol = {
        OMEGA_DAYS,
        MILESTONE_REWARDS,
        dateKey,
        daysBetween,
        loadState,
        saveState,
        checkCryoProtection,
        getCurrentDaySpec,
        canPlayToday,
        shieldStats,
        completeProtocolDay,
        setExpressMode,
        unlockNextDayForDemo,
        OmegaRunner
    };

    root.OmegaProtocol = OmegaProtocol;
    root.OmegaRunner = OmegaRunner;
    if (typeof module !== 'undefined' && module.exports) module.exports = OmegaProtocol;
})(typeof window !== 'undefined' ? window : globalThis);
