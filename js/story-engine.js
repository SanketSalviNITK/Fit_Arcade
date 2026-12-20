/**
 * StoryEngine — Dual-Style Cutscene Renderer (Arcane 2.5D Cinematic + 16-Bit Retro)
 * + Real MP3 Voiceover Sync + Story Campaign Orchestrator.
 *
 * Cutscene Styles (persisted to localStorage 'fitarcade.cutsceneStyle', default 'cinematic'):
 *   - 'cinematic' : Arcane-style painterly 2.5D key-art plates with smooth Ken Burns
 *                   pan/zoom, falling neon rain / floating embers, VEX-9 RGB glitch tears,
 *                   Arcane talking portraits, and synced studio-mastered MP3 voice acting.
 *   - 'retro'     : Classic 16-bit pixel-art live sprite stage using game backdrops,
 *                   Nova HeroSprites choreography, pixel portraits, and the same voiceover.
 */
(function (root) {
    const LS_KEY = 'fitarcade.storyProgress';
    const LS_STYLE = 'fitarcade.cutsceneStyle';

    function loadProgress(storage) {
        const st = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        try {
            const raw = st && st.getItem(LS_KEY);
            if (!raw) return { unlocked: 0, completed: false, completedChapters: [], stars: {} };
            const parsed = JSON.parse(raw);
            return {
                unlocked: Math.max(0, Number(parsed.unlocked) || 0),
                completed: !!parsed.completed,
                completedChapters: Array.isArray(parsed.completedChapters) ? parsed.completedChapters : [],
                stars: (parsed.stars && typeof parsed.stars === 'object') ? parsed.stars : {}
            };
        } catch (e) {
            return { unlocked: 0, completed: false, completedChapters: [], stars: {} };
        }
    }

    function saveProgress(prog, storage) {
        const st = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        try { if (st) st.setItem(LS_KEY, JSON.stringify(prog)); } catch (e) {}
    }

    function computeChapterStars(score, reps, mode) {
        const sc = Number(score) || 0;
        const r = Number(reps) || 0;
        if (mode === 'victory') return sc >= 200 || r >= 10 ? 3 : 2;
        if (sc >= 220 || r >= 12) return 3;
        if (sc >= 80 || r >= 5) return 2;
        return 1;
    }

    function unlockChapter(prog, chapterIdx, totalChapters, storage, earnedStars) {
        const next = {
            unlocked: Math.min(totalChapters - 1, Math.max(prog.unlocked || 0, chapterIdx)),
            completed: !!prog.completed || chapterIdx >= totalChapters,
            completedChapters: Array.from(new Set(prog.completedChapters || [])),
            stars: Object.assign({}, prog.stars || {})
        };
        if (chapterIdx > 0) {
            const cleared = chapterIdx - 1;
            if (!next.completedChapters.includes(cleared)) {
                next.completedChapters.push(cleared);
            }
            const s = Math.max(1, Math.min(3, Number(earnedStars) || 1));
            next.stars[cleared] = Math.max(Number(next.stars[cleared]) || 0, s);
        }
        if (chapterIdx >= totalChapters) {
            next.completed = true;
            next.unlocked = totalChapters - 1;
        }
        saveProgress(next, storage);
        return next;
    }

    function getCutsceneStyle(storage) {
        const st = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        try {
            const v = st && st.getItem(LS_STYLE);
            return v === 'retro' ? 'retro' : 'cinematic';
        } catch (e) {
            return 'cinematic';
        }
    }

    function setCutsceneStyle(style, storage) {
        const next = style === 'retro' ? 'retro' : 'cinematic';
        const st = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        try { if (st) st.setItem(LS_STYLE, next); } catch (e) {}

        // Sync every style toggle pill & select in the DOM
        if (typeof document !== 'undefined') {
            document.querySelectorAll('.cutscene-style-btn').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.cutsceneStyle === next);
            });
            const sel = document.getElementById('select-cutscene-style');
            if (sel && sel.value !== next) sel.value = next;
            const liveBtn = document.getElementById('btn-cutscene-style-toggle');
            if (liveBtn) liveBtn.innerText = next === 'cinematic' ? 'STYLE: ARCANE 2.5D' : 'STYLE: 16-BIT RETRO';
        }
        if (typeof audio !== 'undefined' && typeof audio.playClick === 'function') audio.playClick();
        return next;
    }

    function toggleCutsceneStyle() {
        return setCutsceneStyle(getCutsceneStyle() === 'cinematic' ? 'retro' : 'cinematic');
    }

    // ---- Image cache ----
    const _imgCache = new Map();
    function getImg(src) {
        if (!src || typeof Image === 'undefined') return null;
        if (_imgCache.has(src)) return _imgCache.get(src);
        const im = new Image();
        im.src = src;
        _imgCache.set(src, im);
        return im;
    }

    // Rain / ember atmospheric particles for 2.5D Cinematic depth
    const RAIN_STREAKS = Array.from({ length: 48 }, (_, i) => ({
        x: (i * 73) % 860,
        y: (i * 97) % 480,
        len: 14 + (i % 4) * 7,
        speed: 420 + (i % 5) * 65,
        alpha: 0.14 + (i % 3) * 0.08
    }));
    const EMBER_MOTES = Array.from({ length: 30 }, (_, i) => ({
        x: (i * 89) % 800,
        y: (i * 53) % 440,
        r: 1.5 + (i % 3) * 1.1,
        vy: 18 + (i % 4) * 10,
        phase: i * 0.7
    }));
    const RAIN_SCENES = new Set(['prologue', 'ch1-intro', 'ch2-intro', 'ch3-intro', 'ch4-intro', 'ch5-intro']);

    // ---- Cutscene Canvas Player (Arcane 2.5D + 16-Bit Retro + Synced Voiceover) ----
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
        _voiceEl: null,
        _voicePlaying: false,
        _voiceDone: false,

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

            // Sync live toggle button text
            const style = getCutsceneStyle();
            const liveBtn = document.getElementById('btn-cutscene-style-toggle');
            if (liveBtn) liveBtn.innerText = style === 'cinematic' ? 'STYLE: ARCANE 2.5D' : 'STYLE: 16-BIT RETRO';

            // Pre-warm both Arcane 2.5D and 16-Bit Retro assets so live toggling is instant!
            getImg(`assets/story/cinematic/${scene.plateId || scene.id}.jpg`);
            getImg('assets/story/cinematic/portrait_nova_arcane.jpg');
            getImg('assets/story/cinematic/portrait_vex9_arcane.jpg');
            getImg(scene.bg);
            getImg('assets/sprites/story/portrait_nova.png');
            getImg('assets/sprites/story/portrait_vex9.png');
            getImg('assets/sprites/story/cure_drive.png');
            getImg('assets/sprites/boss/vex9_core_anim.png');

            overlay.classList.add('active');
            this._lastTs = performance.now();
            this._playBeatVoice();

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

        _stopVoice() {
            if (this._voiceEl) {
                try {
                    this._voiceEl.pause();
                    this._voiceEl.currentTime = 0;
                    this._voiceEl.onended = null;
                    this._voiceEl.onerror = null;
                } catch (e) {}
                this._voiceEl = null;
            }
            this._voicePlaying = false;
            this._voiceDone = false;
        },

        _playBeatVoice() {
            this._stopVoice();
            const scene = this._scene;
            const beat = scene && scene.beats[this._beatIdx];
            if (!beat) return;

            const muted = (typeof audio !== 'undefined' && audio.muted);
            if (muted || scene.noPrerecordedVoice || typeof Audio === 'undefined') {
                this._voiceDone = true;
                return;
            }

            const src = `assets/audio/story/${scene.id}_${this._beatIdx}.mp3`;
            try {
                const el = new Audio(src);
                const rawVol = (typeof audio !== 'undefined')
                    ? (typeof audio.getVoiceVolume === 'function' ? audio.getVoiceVolume() : audio.masterVolume)
                    : 1.0;
                const vol = typeof rawVol === 'number' ? Math.max(0, Math.min(1, rawVol)) : 1.0;
                el.volume = vol;
                this._voiceEl = el;
                this._voicePlaying = true;
                this._voiceDone = false;

                el.onended = () => {
                    if (this._voiceEl === el) {
                        this._voicePlaying = false;
                        this._voiceDone = true;
                    }
                };
                el.onerror = () => {
                    if (this._voiceEl === el) {
                        this._voicePlaying = false;
                        this._voiceDone = true;
                    }
                };
                const p = el.play();
                if (p && typeof p.catch === 'function') {
                    p.catch(() => {
                        if (this._voiceEl === el) {
                            this._voicePlaying = false;
                            this._voiceDone = true;
                        }
                    });
                }
            } catch (e) {
                this._voicePlaying = false;
                this._voiceDone = true;
            }
        },

        advance() {
            if (!this.active || !this._scene) return;
            const beat = this._scene.beats[this._beatIdx];
            if (!beat) { this.finish(); return; }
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
                this._playBeatVoice();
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
            this._stopVoice();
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

            // Keep volume synced if user adjusts voice/mute mid-cutscene
            if (this._voiceEl && typeof audio !== 'undefined') {
                this._voiceEl.muted = !!audio.muted;
                const vVol = typeof audio.getVoiceVolume === 'function' ? audio.getVoiceVolume() : audio.masterVolume;
                if (typeof vVol === 'number') this._voiceEl.volume = vVol;
            }

            // Animate 2.5D rain & glowing motes
            for (const r of RAIN_STREAKS) {
                r.y += r.speed * dt;
                r.x -= r.speed * 0.24 * dt;
                if (r.y > 470) { r.y = -20; r.x = Math.random() * 880; }
                if (r.x < -30) r.x = 850;
            }
            for (const m of EMBER_MOTES) {
                m.y -= m.vy * dt;
                if (m.y < 10) { m.y = 450; m.x = Math.random() * 800; }
            }

            const charsPerSec = 36;
            if (this._charIdx < beat.text.length) {
                this._charIdx = Math.min(beat.text.length, this._charIdx + dt * charsPerSec);
            } else if (!this._voicePlaying || this._voiceDone) {
                // Once both text & voiceover finish, pause comfortably then auto-advance!
                const waitTarget = this._voiceDone && this._voiceEl ? 1.35 : 3.2;
                this._beatElapsed += dt;
                if (this._beatElapsed >= waitTarget) {
                    this._beatIdx++;
                    if (this._beatIdx >= this._scene.beats.length) {
                        this.finish();
                        return;
                    }
                    this._charIdx = 0;
                    this._beatElapsed = 0;
                    this._playBeatVoice();
                }
            }
        },

        _draw() {
            if (getCutsceneStyle() === 'cinematic') {
                this._drawCinematic();
            } else {
                this._drawRetro();
            }
        },

        // ---- ARCANE 2.5D CINEMATIC RENDERER ----
        _drawCinematic() {
            const ctx = this._ctx;
            const W = 800, H = 600;
            const scene = this._scene;
            const beat = scene.beats[this._beatIdx] || scene.beats[0];
            const t = this._totalTime;

            ctx.clearRect(0, 0, W, H);
            ctx.imageSmoothingEnabled = true;
            ctx.fillStyle = '#07090f';
            ctx.fillRect(0, 0, W, H);

            // 1. Full-Bleed Arcane Key-Art Plate with Smooth 2.5D Ken Burns Camera Motion
            const plate = getImg(`assets/story/cinematic/${scene.plateId || scene.id}.jpg`);
            if (plate && plate.complete && plate.naturalWidth > 0) {
                // Gentle zoom 1.03 -> 1.11 + smooth directional drift + micro shake on VEX-9 glitch
                const zoom = 1.04 + Math.min(0.08, t * 0.0085);
                const panDir = (this._beatIdx % 2 === 0) ? 1 : -1;
                const panX = Math.sin(t * 0.35) * 16 * panDir;
                const panY = Math.cos(t * 0.28) * 7;
                const shakeX = beat.glitch ? (Math.sin(t * 62) * 3.5) : 0;
                const shakeY = beat.glitch ? (Math.cos(t * 51) * 2.0) : 0;

                // Cover 800x490 cinematic frame cleanly (letterboxed top/bottom for movie feel!)
                const drawH = 490 * zoom;
                const drawW = drawH * (plate.naturalWidth / plate.naturalHeight);
                const dx = (W - drawW) / 2 + panX + shakeX;
                const dy = (460 - drawH) / 2 + panY + shakeY;

                ctx.drawImage(plate, dx, dy, drawW, drawH);

                // Subtle RGB chromatic glitch tear when VEX-9 speaks!
                if (beat.glitch && Math.sin(t * 17) > 0.35) {
                    ctx.save();
                    ctx.globalCompositeOperation = 'lighter';
                    ctx.globalAlpha = 0.22;
                    ctx.drawImage(plate, dx + 7, dy, drawW, drawH);
                    ctx.restore();
                    for (let g = 0; g < 5; g++) {
                        const gy = ((Math.floor(t * 85) * 41 + g * 83) % 410) + 18;
                        ctx.fillStyle = g % 2 === 0 ? 'rgba(255, 42, 109, 0.42)' : 'rgba(0, 229, 255, 0.35)';
                        ctx.fillRect(0, gy, W, 2 + (g % 2));
                    }
                }
            }

            // 2. Live 2.5D Atmospheric Layer (angled rain OR luminous floating motes)
            if (RAIN_SCENES.has(scene.id)) {
                ctx.save();
                ctx.lineWidth = 1.2;
                for (const r of RAIN_STREAKS) {
                    ctx.strokeStyle = `rgba(170, 225, 255, ${r.alpha})`;
                    ctx.beginPath();
                    ctx.moveTo(r.x, r.y);
                    ctx.lineTo(r.x - r.len * 0.25, r.y + r.len);
                    ctx.stroke();
                }
                ctx.restore();
            } else {
                ctx.save();
                for (const m of EMBER_MOTES) {
                    const mx = m.x + Math.sin(t * 1.6 + m.phase) * 14;
                    ctx.fillStyle = scene.calmGlow ? 'rgba(130, 245, 255, 0.55)' : 'rgba(255, 196, 86, 0.52)';
                    ctx.beginPath();
                    ctx.arc(mx, m.y, m.r, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            }

            // Cinematic bottom vignette gradient into dialogue deck
            const vig = ctx.createLinearGradient(0, 310, 0, H);
            vig.addColorStop(0, 'rgba(7, 9, 15, 0)');
            vig.addColorStop(0.45, 'rgba(7, 9, 15, 0.72)');
            vig.addColorStop(0.68, 'rgba(7, 9, 15, 0.96)');
            vig.addColorStop(1, 'rgba(7, 9, 15, 1)');
            ctx.fillStyle = vig;
            ctx.fillRect(0, 310, W, H - 310);

            // Subtle cinema top shadow bar for chapter tag legibility
            const topVig = ctx.createLinearGradient(0, 0, 0, 72);
            topVig.addColorStop(0, 'rgba(7, 9, 15, 0.82)');
            topVig.addColorStop(1, 'rgba(7, 9, 15, 0)');
            ctx.fillStyle = topVig;
            ctx.fillRect(0, 0, W, 72);

            // 3. Top-Left Chapter Pill
            const accent = beat.speaker === 'VEX-9' ? '#ff2a6d' : (beat.speaker === 'NOVA' ? '#ffb800' : '#00e5ff');
            const tagLabel = `${scene.tag || 'STORY MODE'}   [${this._beatIdx + 1}/${scene.beats.length}]`;
            ctx.font = 'bold 12px "JetBrains Mono", "Courier New", monospace';
            const tagW = Math.min(430, Math.max(240, ctx.measureText(tagLabel).width + 26));
            ctx.fillStyle = 'rgba(10, 14, 24, 0.78)';
            ctx.fillRect(20, 16, tagW, 28);
            ctx.fillStyle = accent;
            ctx.fillRect(20, 16, 3, 28);
            ctx.textAlign = 'left';
            ctx.fillText(tagLabel, 32, 34);

            // 4. Sleek Arcane Dialogue Deck (bottom y = 434..582)
            const bx = 22, by = 434, bw = W - 44, bh = 148;
            ctx.fillStyle = 'rgba(11, 14, 22, 0.92)';
            ctx.fillRect(bx, by, bw, bh);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
            ctx.lineWidth = 1;
            ctx.strokeRect(bx, by, bw, bh);
            ctx.fillStyle = accent;
            ctx.fillRect(bx, by, bw, 3);

            // Arcane Speaker Portrait (with subtle speaking pulse ring!)
            let textX = bx + 22;
            const pSrc = beat.speaker === 'NOVA'
                ? 'assets/story/cinematic/portrait_nova_arcane.jpg'
                : (beat.speaker === 'VEX-9' ? 'assets/story/cinematic/portrait_vex9_arcane.jpg' : null);
            if (pSrc) {
                const pImg = getImg(pSrc);
                const speaking = this._voicePlaying || this._charIdx < beat.text.length;
                const px = bx + 16, py = by + 18, ps = 112;
                if (pImg && pImg.complete && pImg.naturalWidth > 0) {
                    ctx.drawImage(pImg, px, py, ps, ps);
                }
                ctx.strokeStyle = speaking ? accent : 'rgba(255,255,255,0.22)';
                ctx.lineWidth = speaking ? 2.5 : 1.5;
                ctx.strokeRect(px, py, ps, ps);
                textX = bx + 146;
            }

            // Speaker Nameplate + Live Audio Indicator Bars
            ctx.textAlign = 'left';
            ctx.font = 'bold 13px "JetBrains Mono", "Courier New", monospace';
            ctx.fillStyle = accent;
            ctx.fillText(beat.speaker, textX, by + 33);

            if (this._voicePlaying) {
                const nameW = ctx.measureText(beat.speaker).width;
                for (let b = 0; b < 4; b++) {
                    const bhBar = 4 + Math.abs(Math.sin(t * 14 + b * 1.3)) * 9;
                    ctx.fillStyle = accent;
                    ctx.fillRect(textX + nameW + 12 + b * 5, by + 33 - bhBar, 3, bhBar);
                }
            }

            // Wrapped Typewriter Subtitles
            const visible = beat.text.slice(0, Math.floor(this._charIdx));
            ctx.font = '600 16px "Space Grotesk", system-ui, sans-serif';
            ctx.fillStyle = '#f1f5f9';
            const maxW = (bx + bw - 22) - textX;
            const lines = wrapText(ctx, visible, maxW);
            lines.forEach((line, idx) => {
                ctx.fillText(line, textX, by + 62 + idx * 24);
            });

            // Auto-advance progress bar + blinking prompt
            if (this._charIdx >= beat.text.length && (!this._voicePlaying || this._voiceDone)) {
                const waitTarget = this._voiceDone && this._voiceEl ? 1.35 : 3.2;
                const pct = Math.min(1, this._beatElapsed / waitTarget);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
                ctx.fillRect(bx + 1, by + bh - 4, bw - 2, 3);
                ctx.fillStyle = accent;
                ctx.fillRect(bx + 1, by + bh - 4, Math.round((bw - 2) * pct), 3);

                if (Math.floor(t * 3) % 2 === 0) {
                    ctx.textAlign = 'right';
                    ctx.font = 'bold 11px "JetBrains Mono", "Courier New", monospace';
                    ctx.fillStyle = accent;
                    ctx.fillText('NEXT [SPACE] ▸', bx + bw - 16, by + bh - 12);
                }
            }
        },

        // ---- CLASSIC 16-BIT RETRO RENDERER ----
        _drawRetro() {
            const ctx = this._ctx;
            const W = 800, H = 600;
            const scene = this._scene;
            const beat = scene.beats[this._beatIdx] || scene.beats[0];
            const t = this._totalTime;

            ctx.clearRect(0, 0, W, H);
            ctx.imageSmoothingEnabled = false;

            const bg = getImg(scene.bg);
            ctx.fillStyle = '#070a12';
            ctx.fillRect(0, 0, W, H);
            if (bg && bg.complete && bg.naturalWidth > 0) {
                const pan = Math.sin(t * 0.25) * 18;
                ctx.drawImage(bg, -24 + pan, 0, W + 48, 430);
            }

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

            if (beat.glitch) {
                ctx.fillStyle = `rgba(255, 42, 109, ${0.10 + Math.abs(Math.sin(t * 14)) * 0.10})`;
                ctx.fillRect(0, 0, W, 430);
                for (let g = 0; g < 4; g++) {
                    const gy = ((Math.floor(t * 90) * 37 + g * 97) % 380) + 20;
                    ctx.fillStyle = g % 2 === 0 ? 'rgba(255, 42, 109, 0.45)' : 'rgba(0, 229, 255, 0.35)';
                    ctx.fillRect(0, gy, W, 3);
                }
            }

            const tagLabel = `${scene.tag || 'STORY MODE'}   [${this._beatIdx + 1}/${scene.beats.length}]`;
            ctx.font = 'bold 12px "Courier New", monospace';
            const retroTagW = Math.min(395, Math.ceil(ctx.measureText(tagLabel).width) + 26);
            ctx.fillStyle = 'rgba(10, 14, 24, 0.88)';
            ctx.fillRect(20, 16, retroTagW, 30);
            ctx.strokeStyle = beat.speaker === 'VEX-9' ? '#ff2a6d' : '#ffb800';
            ctx.lineWidth = 2;
            ctx.strokeRect(20, 16, retroTagW, 30);
            ctx.fillStyle = beat.speaker === 'VEX-9' ? '#ff5b84' : '#ffb800';
            ctx.textAlign = 'left';
            ctx.fillText(tagLabel, 32, 35, retroTagW - 20);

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

            const bx = 24, by = 422, bw = W - 48, bh = 158;
            ctx.fillStyle = 'rgba(11, 14, 22, 0.96)';
            ctx.fillRect(bx, by, bw, bh);
            const borderCol = beat.speaker === 'VEX-9' ? '#ff2a6d' : (beat.speaker === 'NOVA' ? '#ffb800' : '#00e5ff');
            ctx.strokeStyle = borderCol;
            ctx.lineWidth = 3;
            ctx.strokeRect(bx, by, bw, bh);

            let textX = bx + 22;
            const portraitSrc = beat.speaker === 'NOVA'
                ? 'assets/sprites/story/portrait_nova.png'
                : (beat.speaker === 'VEX-9' ? 'assets/sprites/story/portrait_vex9.png' : null);
            if (portraitSrc) {
                const pImg = getImg(portraitSrc);
                const talkBob = (this._voicePlaying || this._charIdx < beat.text.length) ? Math.sin(t * 24) * 2 : 0;
                if (pImg && pImg.complete) ctx.drawImage(pImg, bx + 18, by + 20 + talkBob, 114, 114);
                textX = bx + 150;
            }

            ctx.textAlign = 'left';
            ctx.font = 'bold 14px "Courier New", monospace';
            ctx.fillStyle = borderCol;
            ctx.fillText(beat.speaker, textX, by + 34);

            const visible = beat.text.slice(0, Math.floor(this._charIdx));
            ctx.font = 'bold 16px "Space Grotesk", "Courier New", sans-serif';
            ctx.fillStyle = '#f1f5f9';
            const maxW = (bx + bw - 22) - textX;
            const lines = wrapText(ctx, visible, maxW);
            lines.forEach((line, idx) => ctx.fillText(line, textX, by + 64 + idx * 25));

            if (this._charIdx >= beat.text.length && (!this._voicePlaying || this._voiceDone)) {
                const waitTarget = this._voiceDone && this._voiceEl ? 1.35 : 3.2;
                const pct = Math.min(1, this._beatElapsed / waitTarget);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
                ctx.fillRect(bx + 3, by + bh - 6, bw - 6, 3);
                ctx.fillStyle = borderCol;
                ctx.fillRect(bx + 3, by + bh - 6, Math.round((bw - 6) * pct), 3);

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

    // ---- Seamless Arcane -> 16-Bit Stage Transition Video Player ----
    function transitionVideoPath(chapterNum) {
        return `assets/video/transitions/ch${chapterNum}.mp4`;
    }

    const TransitionPlayer = {
        active: false,
        _onDone: null,
        _watchdog: null,
        _fadeTimer: null,
        _volSync: null,
        _preloadedSrc: null,

        preload(chapterNum) {
            if (typeof document === 'undefined' || !chapterNum) return;
            const vid = document.getElementById('story-transition-video');
            if (!vid) return;
            const src = transitionVideoPath(chapterNum);
            if (this._preloadedSrc === src) return;
            this._preloadedSrc = src;
            try {
                vid.src = src;
                vid.load();
            } catch (_) {}
        },

        play(chapterNum, onDone) {
            if (typeof document === 'undefined') {
                if (typeof onDone === 'function') onDone();
                return;
            }
            const overlay = document.getElementById('story-transition');
            const vid = document.getElementById('story-transition-video');
            if (!overlay || !vid || !chapterNum) {
                if (typeof onDone === 'function') onDone();
                return;
            }

            this.stop();
            this.active = true;
            this._onDone = onDone;

            const src = transitionVideoPath(chapterNum);
            if (this._preloadedSrc !== src) {
                this._preloadedSrc = src;
                vid.src = src;
            }

            const syncAudio = () => {
                if (typeof audio !== 'undefined') {
                    vid.muted = !!audio.muted;
                    const vVol = typeof audio.getVoiceVolume === 'function' ? audio.getVoiceVolume() : audio.masterVolume;
                    if (typeof vVol === 'number') vid.volume = vVol;
                } else {
                    vid.muted = false;
                    vid.volume = 0.85;
                }
            };
            syncAudio();

            overlay.classList.remove('fading');
            overlay.classList.add('active');
            overlay.setAttribute('aria-hidden', 'false');
            const keepParentFocus = () => {
                if (typeof document === 'undefined' || !this.active) return;
                if (document.activeElement && document.activeElement.tagName === 'IFRAME') {
                    try { document.activeElement.blur(); } catch (_) {}
                }
                const skipBtn = overlay.querySelector('button');
                if (skipBtn && document.activeElement !== skipBtn) {
                    try { skipBtn.focus({ preventScroll: true }); } catch (_) {}
                }
            };
            keepParentFocus();

            const doneOnce = () => this.finish();
            vid.onended = () => {
                if (!this.active) return;
                const frame = document.getElementById('game-frame');
                if (frame && frame.dataset.loaded !== '1') {
                    const release = () => { if (this.active) this.finish(); };
                    frame.addEventListener('load', () => setTimeout(release, 140), { once: true });
                    setTimeout(release, 900);
                } else {
                    this.finish();
                }
            };
            vid.onerror = doneOnce;

            try { vid.currentTime = 0; } catch (_) {}
            this._volSync = setInterval(() => {
                syncAudio();
                keepParentFocus();
            }, 180);
            // Safety watchdog so a blocked codec or stalled decode never hangs gameplay
            this._watchdog = setTimeout(doneOnce, 4600);

            try {
                const p = vid.play();
                if (p && typeof p.catch === 'function') {
                    p.catch(() => {
                        if (!this.active) return;
                        vid.muted = true;
                        const p2 = vid.play();
                        if (p2 && typeof p2.catch === 'function') {
                            p2.catch(() => doneOnce());
                        }
                    });
                }
            } catch (_) {
                doneOnce();
            }
        },

        skip() {
            if (!this.active) return;
            this.finish();
        },

        finish() {
            if (!this.active) return;
            const cb = this._onDone;
            this.active = false;
            this._onDone = null;
            this._clearTimers();

            const overlay = typeof document !== 'undefined' ? document.getElementById('story-transition') : null;
            const vid = typeof document !== 'undefined' ? document.getElementById('story-transition-video') : null;
            if (vid) {
                vid.onended = null;
                vid.onerror = null;
                try { vid.pause(); } catch (_) {}
            }

            // Wake live Phaser game right as the final 100% pure 16-bit frame dissolves away
            if (typeof cb === 'function') cb();

            if (overlay) {
                overlay.classList.add('fading');
                this._fadeTimer = setTimeout(() => {
                    overlay.classList.remove('active', 'fading');
                    overlay.setAttribute('aria-hidden', 'true');
                }, 250);
            }
        },

        _clearTimers() {
            if (this._watchdog) { clearTimeout(this._watchdog); this._watchdog = null; }
            if (this._fadeTimer) { clearTimeout(this._fadeTimer); this._fadeTimer = null; }
            if (this._volSync) { clearInterval(this._volSync); this._volSync = null; }
        },

        stop() {
            this.active = false;
            this._onDone = null;
            this._clearTimers();
            if (typeof document === 'undefined') return;
            const overlay = document.getElementById('story-transition');
            const vid = document.getElementById('story-transition-video');
            if (vid) {
                vid.onended = null;
                vid.onerror = null;
                try { vid.pause(); } catch (_) {}
            }
            if (overlay) {
                overlay.classList.remove('active', 'fading');
                overlay.setAttribute('aria-hidden', 'true');
            }
        }
    };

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

            if (typeof WorkoutSession !== 'undefined') WorkoutSession.start(STORY_CAMPAIGN.title);

            const modal = document.getElementById('story-modal');
            if (modal) modal.classList.remove('active');

            if (typeof app !== 'undefined') app.showScreen('game');
            const titleEl = document.getElementById('hud-title');
            if (titleEl) titleEl.innerHTML = `<span style="color:var(--accent-crimson)">STORY</span> &middot; ${STORY_CAMPAIGN.title}`;

            const nextBtn = document.getElementById('btn-story-next');
            if (nextBtn) nextBtn.style.display = 'inline-flex';

            if (idx === 0) {
                TransitionPlayer.preload(1);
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
            TransitionPlayer.stop();

            if (typeof setGameDesiredPaused === 'function') setGameDesiredPaused(true);
            const hud = document.getElementById('circuit-hud');
            if (hud) hud.classList.remove('active');

            // Preload this chapter's Reality Shift transition MP4 while the intro cutscene plays
            TransitionPlayer.preload(ch.num);

            CutscenePlayer.play(ch.intro, () => {
                if (!this.active) return;
                const go = () => {
                    if (!this.active) return;
                    this._launchChapterGame(ch);
                };
                if (typeof MissionBriefing !== 'undefined' && MissionBriefing.open) {
                    MissionBriefing.open(ch.file, {
                        chapterLabel: `CHAPTER ${ch.num} · ${ch.act}`,
                        onStart: go
                    });
                } else {
                    go();
                }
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

            const hasTransitionEl = typeof document !== 'undefined' && !!document.getElementById('story-transition-video');
            if (hasTransitionEl) {
                // Boot Phaser game silently underneath while the 2.6s Reality Shift MP4 morphs Arcane -> 16-Bit!
                launchMVP(ch.file, { deferStart: true });
                if (typeof WorkoutSession !== 'undefined') WorkoutSession.countGame();

                const titleEl = document.getElementById('hud-title');
                if (titleEl) titleEl.innerHTML = `<span style="color:var(--accent-amber)">CH ${ch.num}/9</span> &middot; ${ch.title.toUpperCase()}`;

                TransitionPlayer.play(ch.num, () => {
                    if (!this.active) return;
                    if (typeof GameAudio !== 'undefined') GameAudio.start(ch.file);
                    if (typeof setGameDesiredPaused === 'function') setGameDesiredPaused(false);
                    if (typeof focusGameFrame === 'function') focusGameFrame();
                    onReady();
                });
            } else {
                launchMVP(ch.file, { countdownSec: 2, onCountdownDone: onReady });
                if (typeof WorkoutSession !== 'undefined') WorkoutSession.countGame();

                const titleEl = document.getElementById('hud-title');
                if (titleEl) titleEl.innerHTML = `<span style="color:var(--accent-amber)">CH ${ch.num}/9</span> &middot; ${ch.title.toUpperCase()}`;
            }
        },

        completeCurrentChapter() {
            if (!this.active) return;
            this._clearChapterTimers();
            if (typeof WorkoutSession !== 'undefined') WorkoutSession.captureScore();
            if (typeof GameAudio !== 'undefined') GameAudio.stop();
            if (typeof setGameDesiredPaused === 'function') setGameDesiredPaused(true);

            const ch = STORY_CAMPAIGN.chapters[this.chapterIndex];
            const nextIdx = this.chapterIndex + 1;
            const sc = (typeof motionBus !== 'undefined' && motionBus.gameScore) || 0;
            const reps = (typeof motionBus !== 'undefined' && motionBus.reps) || 0;
            const stars = computeChapterStars(sc, reps, ch && ch.mode);
            const prog = unlockChapter(loadProgress(), nextIdx, STORY_CAMPAIGN.chapters.length, undefined, stars);
            if (typeof renderStoryHubState === 'function') renderStoryHubState(prog);
            if (typeof renderGameGrid === 'function') renderGameGrid();
            if (typeof Engagement !== 'undefined' && typeof Store !== 'undefined') {
                const dailyRes = Engagement.updateDailyProgress({ chapters: 1, reps, score: sc });
                if (dailyRes.justCompleted) {
                    const p = Store.getProgress();
                    p.xp = (p.xp || 0) + dailyRes.challenge.xp;
                    if (typeof levelInfo === 'function') p.level = levelInfo(p.xp).level;
                    Store.saveProgress(p);
                    Engagement.showToast('DAILY CHALLENGE COMPLETE!', `${dailyRes.challenge.title} (+${dailyRes.challenge.xp} XP)`, '🎯');
                }
                const achRes = Engagement.evaluateAchievements({
                    progress: Store.getProgress(),
                    bestScores: Store.getBestScores ? Store.getBestScores() : {},
                    story: prog
                });
                achRes.newlyUnlocked.forEach((b) => {
                    Engagement.showToast(`BADGE UNLOCKED: ${b.name}`, `${b.desc} (+50 XP)`, b.icon);
                });
                if (typeof renderEngagementHub === 'function') renderEngagementHub();
            }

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
            TransitionPlayer.stop();
            if (typeof MissionBriefing !== 'undefined') MissionBriefing.close();
            this.active = false;
            this._paused = false;
            const hud = document.getElementById('circuit-hud');
            if (hud) hud.classList.remove('active');
            const nextBtn = document.getElementById('btn-story-next');
            if (nextBtn) nextBtn.style.display = 'none';
        }
    };

    // Keyboard shortcut for advancing cutscenes or skipping stage transition videos with Space
    if (typeof window !== 'undefined' && window.addEventListener) {
        window.addEventListener('keydown', (e) => {
            if (TransitionPlayer.active) {
                if (e.code === 'Space' || e.code === 'Enter') {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    TransitionPlayer.skip();
                }
                return;
            }
            if (!CutscenePlayer.active) return;
            if (e.code === 'Space' || e.code === 'Enter') {
                e.preventDefault();
                e.stopImmediatePropagation();
                CutscenePlayer.advance();
            }
        }, true);
        window.addEventListener('DOMContentLoaded', () => {
            setCutsceneStyle(getCutsceneStyle());
        });
    }

    const StoryEngine = {
        loadProgress, saveProgress, unlockChapter, computeChapterStars,
        getCutsceneStyle, setCutsceneStyle, toggleCutsceneStyle,
        transitionVideoPath, TransitionPlayer,
        CutscenePlayer, StoryMode
    };
    root.StoryEngine = StoryEngine;
    root.StoryMode = StoryMode;
    root.CutscenePlayer = CutscenePlayer;
    root.TransitionPlayer = TransitionPlayer;
    if (typeof module !== 'undefined' && module.exports) module.exports = StoryEngine;
})(typeof window !== 'undefined' ? window : globalThis);
