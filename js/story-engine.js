/**
 * StoryEngine — 16-bit Hybrid Cutscene Renderer + Story Campaign Orchestrator.
 *
 * Drives the dedicated "Operation: Cure Drive" Story Mode:
 *   - Renders animated 800x600 pixel-art cutscenes directly inside #story-cutscene
 *     (scrolling 16-bit backdrops, live Nova HeroSprites choreography, floating VEX-9 /
 *      Cure Drive props, glitch effects, talking speaker portraits, and typewriter text).
 *   - Supports BOTH hands-free auto-advance (for webcam exergamers catching their breath)
 *     and instant SPACE/click advance or SKIP.
 *   - Tracks persistent chapter unlocks in localStorage ('fitarcade.storyProgress').
 */
(function (root) {
    const LS_KEY = 'fitarcade.storyProgress';

    function loadProgress(storage) {
        const st = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        try {
            const raw = st && st.getItem(LS_KEY);
            if (!raw) return { unlocked: 0, completed: false, completedChapters: [] };
            const parsed = JSON.parse(raw);
            return {
                unlocked: Math.max(0, Number(parsed.unlocked) || 0),
                completed: !!parsed.completed,
                completedChapters: Array.isArray(parsed.completedChapters) ? parsed.completedChapters : []
            };
        } catch (e) {
            return { unlocked: 0, completed: false, completedChapters: [] };
        }
    }

    function saveProgress(prog, storage) {
        const st = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        try { if (st) st.setItem(LS_KEY, JSON.stringify(prog)); } catch (e) {}
    }

    function unlockChapter(prog, chapterIdx, totalChapters, storage) {
        const next = {
            unlocked: Math.min(totalChapters - 1, Math.max(prog.unlocked || 0, chapterIdx)),
            completed: !!prog.completed || chapterIdx >= totalChapters,
            completedChapters: Array.from(new Set(prog.completedChapters || []))
        };
        if (chapterIdx > 0 && !next.completedChapters.includes(chapterIdx - 1)) {
            next.completedChapters.push(chapterIdx - 1);
        }
        if (chapterIdx >= totalChapters) {
            next.completed = true;
            next.unlocked = totalChapters - 1;
        }
        saveProgress(next, storage);
        return next;
    }

    // ---- Image cache for cutscenes ----
    const _imgCache = new Map();
    function getImg(src) {
        if (!src || typeof Image === 'undefined') return null;
        if (_imgCache.has(src)) return _imgCache.get(src);
        const im = new Image();
        im.src = src;
        _imgCache.set(src, im);
        return im;
    }

    // ---- Cutscene Canvas Player ----
    const CutscenePlayer = {
        active: false,
        _scene: null,
        _beatIdx: 0,
        _charIdx: 0,
        _beatElapsed: 0,
        _totalTime: 0,
        _onDone: null,
        _raf: null,
        _lastTs: 0,
        _canvas: null,
        _ctx: null,

        play(scene, onDone) {
            this.stop();
            const overlay = document.getElementById('story-cutscene');
            const canvas = document.getElementById('story-canvas');
            if (!overlay || !canvas || !scene || !scene.beats || !scene.beats.length) {
                if (typeof onDone === 'function') onDone();
                return;
            }
            this._canvas = canvas;
            this._ctx = canvas.getContext('2d');
            this._scene = scene;
            this._beatIdx = 0;
            this._charIdx = 0;
            this._beatElapsed = 0;
            this._totalTime = 0;
            this._onDone = onDone;
            this.active = true;

            // Pre-warm cutscene assets
            getImg(scene.bg);
            getImg('assets/sprites/story/portrait_nova.png');
            getImg('assets/sprites/story/portrait_vex9.png');
            getImg('assets/sprites/story/cure_drive.png');
            getImg('assets/sprites/boss/vex9_core_anim.png');

            overlay.classList.add('active');
            this._lastTs = performance.now();
            this._speakBeat();
            const tick = (ts) => {
                if (!this.active) return;
                const dt = Math.min(0.05, Math.max(0.001, (ts - this._lastTs) / 1000));
                this._lastTs = ts;
                this._update(dt);
                this._draw();
                this._raf = requestAnimationFrame(tick);
            };
            this._raf = requestAnimationFrame(tick);
        },

        _speakBeat() {
            const beat = this._scene && this._scene.beats[this._beatIdx];
            if (!beat) return;
            if (typeof audio !== 'undefined' && typeof audio.playClick === 'function') audio.playClick();
        },

        advance() {
            if (!this.active || !this._scene) return;
            const beat = this._scene.beats[this._beatIdx];
            if (!beat) { this.finish(); return; }
            // First press reveals full line; second press advances to next beat
            if (this._charIdx < beat.text.length) {
                this._charIdx = beat.text.length;
                return;
            }
            this._beatIdx++;
            if (this._beatIdx >= this._scene.beats.length) {
                this.finish();
            } else {
                this._charIdx = 0;
                this._beatElapsed = 0;
                this._speakBeat();
            }
        },

        skip() {
            if (!this.active) return;
            this.finish();
        },

        finish() {
            const cb = this._onDone;
            this.stop();
            if (typeof cb === 'function') cb();
        },

        stop() {
            this.active = false;
            if (this._raf) cancelAnimationFrame(this._raf);
            this._raf = null;
            this._scene = null;
            this._onDone = null;
            const overlay = document.getElementById('story-cutscene');
            if (overlay) overlay.classList.remove('active');
        },

        _update(dt) {
            this._totalTime += dt;
            const beat = this._scene.beats[this._beatIdx];
            if (!beat) return;

            const charsPerSec = 42;
            if (this._charIdx < beat.text.length) {
                this._charIdx = Math.min(beat.text.length, this._charIdx + dt * charsPerSec);
            } else {
                // Auto-advance after comfortable reading pause (hands-free friendly for Exergame!)
                this._beatElapsed += dt;
                if (this._beatElapsed >= 3.4) {
                    this._beatIdx++;
                    if (this._beatIdx >= this._scene.beats.length) {
                        this.finish();
                        return;
                    }
                    this._charIdx = 0;
                    this._beatElapsed = 0;
                    this._speakBeat();
                }
            }
        },

        _draw() {
            const ctx = this._ctx;
            const W = 800, H = 600;
            const scene = this._scene;
            const beat = scene.beats[this._beatIdx] || scene.beats[0];
            const t = this._totalTime;

            ctx.clearRect(0, 0, W, H);
            ctx.imageSmoothingEnabled = false;

            // 1. Cinematic panning 16-bit backdrop
            const bg = getImg(scene.bg);
            ctx.fillStyle = '#070a12';
            ctx.fillRect(0, 0, W, H);
            if (bg && bg.complete && bg.naturalWidth > 0) {
                const pan = Math.sin(t * 0.25) * 18;
                ctx.drawImage(bg, -24 + pan, 0, W + 48, 430);
            }
            // Atmospheric vignette & subtle scanlines
            const grad = ctx.createLinearGradient(0, 0, 0, 430);
            grad.addColorStop(0, 'rgba(7, 10, 18, 0.55)');
            grad.addColorStop(0.55, 'rgba(7, 10, 18, 0.14)');
            grad.addColorStop(1, 'rgba(7, 10, 18, 0.92)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, W, 430);

            if (scene.calmGlow) {
                ctx.fillStyle = `rgba(0, 229, 255, ${0.08 + Math.sin(t * 2) * 0.04})`;
                ctx.fillRect(0, 0, W, 430);
            }

            // VEX-9 glitch bars when villain speaks
            if (beat.glitch) {
                ctx.fillStyle = `rgba(255, 42, 109, ${0.10 + Math.abs(Math.sin(t * 14)) * 0.10})`;
                ctx.fillRect(0, 0, W, 430);
                for (let g = 0; g < 4; g++) {
                    const gy = ((Math.floor(t * 90) * 37 + g * 97) % 380) + 20;
                    ctx.fillStyle = g % 2 === 0 ? 'rgba(255, 42, 109, 0.45)' : 'rgba(0, 229, 255, 0.35)';
                    ctx.fillRect(0, gy, W, 3);
                }
            }

            // 2. Top Chapter Tag Bar (includes beat counter cleanly on left so top-right stays clear for buttons)
            const tagLabel = `${scene.tag || 'STORY MODE'}   [${this._beatIdx + 1}/${scene.beats.length}]`;
            ctx.fillStyle = 'rgba(10, 14, 24, 0.88)';
            ctx.fillRect(24, 20, 490, 32);
            ctx.strokeStyle = beat.speaker === 'VEX-9' ? '#ff2a6d' : '#ffb800';
            ctx.lineWidth = 2;
            ctx.strokeRect(24, 20, 490, 32);
            ctx.font = 'bold 13px "Courier New", monospace';
            ctx.fillStyle = beat.speaker === 'VEX-9' ? '#ff5b84' : '#ffb800';
            ctx.textAlign = 'left';
            ctx.fillText(tagLabel, 36, 40);

            // 3. Live 16-Bit Stage Actors (Nova + Optional Cure Drive + Optional VEX-9 Core)
            const heroAnim = beat.heroAnim || scene.heroAnim || 'idle';
            const heroX = scene.heroX || 230;
            const heroBob = (heroAnim === 'jetpack_thrust' || heroAnim === 'hover_carve') ? Math.sin(t * 5) * 8 : 0;
            if (typeof HeroSprites !== 'undefined') {
                HeroSprites.drawToCanvas(ctx, heroAnim, (t * 1.1) % 1, heroX - 88, 224 + heroBob, 176, 'assets/sprites/hero/nova_master_sheet.png');
            }

            if (scene.showCure) {
                const cure = getImg('assets/sprites/story/cure_drive.png');
                const cy = 236 + Math.sin(t * 4) * 7;
                ctx.save();
                ctx.beginPath();
                ctx.arc(heroX + 104, cy + 32, 34 + Math.sin(t * 5) * 4, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(34, 229, 139, 0.18)';
                ctx.fill();
                ctx.restore();
                if (cure && cure.complete) ctx.drawImage(cure, heroX + 72, cy, 64, 64);
            }

            if (scene.showVex) {
                const vex = getImg('assets/sprites/boss/vex9_core_anim.png');
                if (vex && vex.complete && vex.naturalWidth > 0) {
                    const frame = Math.floor(t * 6) % 4;
                    const vy = 152 + Math.sin(t * 3) * 10;
                    ctx.save();
                    ctx.globalAlpha = beat.speaker === 'VEX-9' ? 0.96 : 0.72;
                    ctx.drawImage(vex, frame * 192, 0, 192, 192, 520, vy, 192, 192);
                    ctx.restore();
                }
            }

            // 4. Classic 16-Bit Arcade Dialogue Box (bottom y = 422..582)
            const bx = 24, by = 422, bw = W - 48, bh = 158;
            ctx.fillStyle = 'rgba(11, 14, 22, 0.96)';
            ctx.fillRect(bx, by, bw, bh);
            const borderCol = beat.speaker === 'VEX-9' ? '#ff2a6d' : (beat.speaker === 'NOVA' ? '#ffb800' : '#00e5ff');
            ctx.strokeStyle = borderCol;
            ctx.lineWidth = 3;
            ctx.strokeRect(bx, by, bw, bh);

            // Speaker Portrait (left 116x116 inside dialogue box)
            let textX = bx + 22;
            const portraitSrc = beat.speaker === 'NOVA'
                ? 'assets/sprites/story/portrait_nova.png'
                : (beat.speaker === 'VEX-9' ? 'assets/sprites/story/portrait_vex9.png' : null);
            if (portraitSrc) {
                const pImg = getImg(portraitSrc);
                const talkBob = this._charIdx < beat.text.length ? Math.sin(t * 24) * 2 : 0;
                if (pImg && pImg.complete) {
                    ctx.drawImage(pImg, bx + 18, by + 20 + talkBob, 114, 114);
                }
                textX = bx + 150;
            }

            // Speaker nameplate
            ctx.textAlign = 'left';
            ctx.font = 'bold 14px "Courier New", monospace';
            ctx.fillStyle = borderCol;
            ctx.fillText(beat.speaker, textX, by + 34);

            // Wrapped Typewriter Text
            const visible = beat.text.slice(0, Math.floor(this._charIdx));
            ctx.font = 'bold 16px "Space Grotesk", "Courier New", sans-serif';
            ctx.fillStyle = '#f1f5f9';
            const maxW = (bx + bw - 22) - textX;
            const lines = wrapText(ctx, visible, maxW);
            lines.forEach((line, idx) => {
                ctx.fillText(line, textX, by + 64 + idx * 25);
            });

            // Auto-advance progress bar along bottom edge of dialogue box
            if (this._charIdx >= beat.text.length) {
                const pct = Math.min(1, this._beatElapsed / 3.4);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
                ctx.fillRect(bx + 3, by + bh - 6, bw - 6, 3);
                ctx.fillStyle = borderCol;
                ctx.fillRect(bx + 3, by + bh - 6, Math.round((bw - 6) * pct), 3);

                // Blinking next prompt
                if (Math.floor(t * 3) % 2 === 0) {
                    ctx.textAlign = 'right';
                    ctx.font = 'bold 11px "Courier New", monospace';
                    ctx.fillStyle = borderCol;
                    ctx.fillText('NEXT [SPACE] ▸', bx + bw - 18, by + bh - 14);
                }
            }
        }
    };

    function wrapText(ctx, text, maxWidth) {
        const words = String(text || '').split(/\s+/);
        const lines = [];
        let cur = '';
        for (const w of words) {
            const test = cur ? cur + ' ' + w : w;
            if (ctx.measureText(test).width > maxWidth && cur) {
                lines.push(cur);
                cur = w;
            } else {
                cur = test;
            }
        }
        if (cur) lines.push(cur);
        return lines;
    }

    // ---- Story Campaign Runner ----
    const StoryMode = {
        active: false,
        chapterIndex: 0,
        _timer: null,
        _victoryUnsub: null,
        _paused: false,

        getProgress() {
            return loadProgress();
        },

        start(startChapterIndex) {
            if (typeof STORY_CAMPAIGN === 'undefined') return;
            if (typeof stopCircuitIfActive === 'function') stopCircuitIfActive();
            this.stop();

            const idx = Math.max(0, Math.min(STORY_CAMPAIGN.chapters.length - 1, Number(startChapterIndex) || 0));
            this.active = true;
            this.chapterIndex = idx;
            this._paused = false;

            if (typeof WorkoutSession !== 'undefined') {
                WorkoutSession.start(STORY_CAMPAIGN.title);
            }

            // Close story chapter modal if open
            const modal = document.getElementById('story-modal');
            if (modal) modal.classList.remove('active');

            if (typeof app !== 'undefined') app.showScreen('game');
            const titleEl = document.getElementById('hud-title');
            if (titleEl) titleEl.innerHTML = `<span style="color:var(--accent-crimson)">STORY</span> &middot; ${STORY_CAMPAIGN.title}`;

            const nextBtn = document.getElementById('btn-story-next');
            if (nextBtn) nextBtn.style.display = 'inline-flex';

            if (idx === 0) {
                CutscenePlayer.play(STORY_CAMPAIGN.prologue, () => this._runChapter(0));
            } else {
                this._runChapter(idx);
            }
        },

        _runChapter(idx) {
            if (!this.active) return;
            const ch = STORY_CAMPAIGN.chapters[idx];
            if (!ch) { this._finishCampaign(); return; }

            this.chapterIndex = idx;
            this._clearChapterTimers();

            // Preload chapter game frozen behind cutscene!
            if (typeof setGameDesiredPaused === 'function') setGameDesiredPaused(true);
            const hud = document.getElementById('circuit-hud');
            if (hud) hud.classList.remove('active');

            CutscenePlayer.play(ch.intro, () => {
                if (!this.active) return;
                this._launchChapterGame(ch);
            });
        },

        _launchChapterGame(ch) {
            const onReady = () => {
                if (!this.active) return;
                const hud = document.getElementById('circuit-hud');
                const hudLabel = document.querySelector('#circuit-hud .circuit-hud-label');
                const hudTimer = document.getElementById('circuit-timer');
                if (hud) hud.classList.add('active');
                if (hudLabel) hudLabel.innerText = `CH ${ch.num} · ${ch.objective}`;

                if (ch.mode === 'timed') {
                    let left = ch.duration || 35;
                    if (hudTimer && typeof formatTime === 'function') hudTimer.innerText = formatTime(left);
                    this._timer = setInterval(() => {
                        if (!this.active || this._paused) return;
                        left--;
                        if (hudTimer && typeof formatTime === 'function') hudTimer.innerText = formatTime(left);
                        if (left <= 0) this.completeCurrentChapter();
                    }, 1000);
                } else {
                    if (hudTimer) hudTimer.innerText = 'CLEAR';
                    if (typeof motionBus !== 'undefined') {
                        this._victoryUnsub = motionBus.on('game:victory', () => {
                            if (!this.active) return;
                            setTimeout(() => this.completeCurrentChapter(), 1800);
                        });
                    }
                }
            };

            launchMVP(ch.file, { countdownSec: 2, onCountdownDone: onReady });
            if (typeof WorkoutSession !== 'undefined') WorkoutSession.countGame();

            const titleEl = document.getElementById('hud-title');
            if (titleEl) titleEl.innerHTML = `<span style="color:var(--accent-amber)">CH ${ch.num}/9</span> &middot; ${ch.title.toUpperCase()}`;
        },

        completeCurrentChapter() {
            if (!this.active) return;
            this._clearChapterTimers();
            if (typeof WorkoutSession !== 'undefined') WorkoutSession.captureScore();
            if (typeof GameAudio !== 'undefined') GameAudio.stop();
            if (typeof setGameDesiredPaused === 'function') setGameDesiredPaused(true);

            const ch = STORY_CAMPAIGN.chapters[this.chapterIndex];
            const nextIdx = this.chapterIndex + 1;
            const prog = unlockChapter(loadProgress(), nextIdx, STORY_CAMPAIGN.chapters.length);
            if (typeof renderStoryHubState === 'function') renderStoryHubState(prog);

            const proceed = () => {
                if (!this.active) return;
                if (nextIdx >= STORY_CAMPAIGN.chapters.length) {
                    this._finishCampaign();
                } else {
                    this._runChapter(nextIdx);
                }
            };

            if (ch && ch.postCutscene) {
                CutscenePlayer.play(ch.postCutscene, proceed);
            } else {
                proceed();
            }
        },

        _finishCampaign() {
            this._clearChapterTimers();
            const hud = document.getElementById('circuit-hud');
            if (hud) hud.classList.remove('active');

            CutscenePlayer.play(STORY_CAMPAIGN.epilogue, () => {
                const stats = (typeof WorkoutSession !== 'undefined' && WorkoutSession.active)
                    ? WorkoutSession.end()
                    : null;
                this.stop();

                const frame = document.getElementById('game-frame');
                if (frame) frame.src = '';
                if (typeof motionBus !== 'undefined') motionBus.detachFrame();
                if (typeof GameAudio !== 'undefined') GameAudio.stop();
                if (typeof MotionHUD !== 'undefined') MotionHUD.stop();
                if (typeof DifficultyController !== 'undefined') DifficultyController.stop();
                if (typeof MoveDemo !== 'undefined') MoveDemo.stop();

                if (stats && typeof recordWorkout === 'function' && typeof populateSummary === 'function') {
                    const prog = recordWorkout(stats);
                    populateSummary(stats, prog);
                    if (typeof renderProgress === 'function') renderProgress();
                }
                if (typeof app !== 'undefined') app.showScreen('summary');
            });
        },

        setPaused(p) {
            this._paused = !!p;
        },

        _clearChapterTimers() {
            if (this._timer) { clearInterval(this._timer); this._timer = null; }
            if (this._victoryUnsub) { this._victoryUnsub(); this._victoryUnsub = null; }
        },

        stop() {
            this._clearChapterTimers();
            CutscenePlayer.stop();
            this.active = false;
            this._paused = false;
            const hud = document.getElementById('circuit-hud');
            if (hud) hud.classList.remove('active');
            const nextBtn = document.getElementById('btn-story-next');
            if (nextBtn) nextBtn.style.display = 'none';
        }
    };

    // Keyboard shortcut for advancing cutscenes with Space
    if (typeof window !== 'undefined' && window.addEventListener) {
        window.addEventListener('keydown', (e) => {
            if (!CutscenePlayer.active) return;
            if (e.code === 'Space' || e.code === 'Enter') {
                e.preventDefault();
                e.stopImmediatePropagation();
                CutscenePlayer.advance();
            }
        }, true);
    }

    const StoryEngine = { loadProgress, saveProgress, unlockChapter, CutscenePlayer, StoryMode };
    root.StoryEngine = StoryEngine;
    root.StoryMode = StoryMode;
    root.CutscenePlayer = CutscenePlayer;
    if (typeof module !== 'undefined' && module.exports) module.exports = StoryEngine;
})(typeof window !== 'undefined' ? window : globalThis);
