/**
 * Onboarding — First-visit Hub Spotlight Tour, "How FIT-ARCADE Works" Field Guide,
 * and on-demand 40-second Gameplay Trailer modal.
 */
(function (root) {
    const LS_TOUR_KEY = 'fitarcade.onboardingTourDone';

    const TOUR_STEPS = [
        {
            id: 'play-mode',
            selector: '#play-mode-switch',
            badge: 'STEP 1 OF 4 · CONTROLS',
            title: 'Webcam Exergame or Keyboard — Anytime',
            body: 'Stand in front of your webcam for full-body pose tracking + heart-rate sensing, or switch to Keyboard mode at your desk with one click.',
            placement: 'bottom'
        },
        {
            id: 'omega-protocol',
            selector: '#omega-banner',
            badge: 'STEP 2 OF 4 · START HERE',
            title: '21-Day Omega Protocol (Daily Habit)',
            body: 'New here? Start with Day 1! Each 5–7 minute daily mission shatters 1 layer of VEX-9’s 21-layer Quantum Shield, with Cryo-Shields protecting rest days.',
            placement: 'bottom'
        },
        {
            id: 'guided-circuit',
            selector: '.circuit-hero',
            badge: 'STEP 3 OF 4 · WORKOUTS',
            title: 'Guided Circuits & Custom Presets',
            body: 'Want a direct workout right now? Pick Full-Body, Upper HIIT, Legs & Cardio, Seated Desk Reset, Zen Flow, or customize your own stage rotation.',
            placement: 'bottom'
        },
        {
            id: 'story-and-games',
            selector: '#story-banner',
            badge: 'STEP 4 OF 4 · STORY & ARCADE',
            title: '9-Chapter Voiced Story + 9 Arcade Cartridges',
            body: 'Play Operation: Cure Drive with Arcane 2.5D voiced cutscenes, or scroll below to launch any of the 9 individual games directly. Reopen ? GUIDE anytime from the top bar!',
            placement: 'top'
        }
    ];

    const GUIDE_MOVES = [
        { file: 'arm_flap.gif',        name: 'Arm Flap',        game: 'Jetpack Flappy',     tip: 'Raise & lower both arms like wings to boost altitude.' },
        { file: 'lean.gif',            name: 'Torso Lean',      game: 'Hoverboard Alley',   tip: 'Lean shoulders left or right to carve between lanes.' },
        { file: 'lat_pull.gif',        name: 'Lat Pull-Down',   game: 'Industrial Rope',    tip: 'Reach overhead then pull elbows down in a W to climb.' },
        { file: 'jump.gif',            name: 'Jump & Squat',    game: 'Rooftop Runner',     tip: 'Hop to clear gaps, squat low to slide under drones.' },
        { file: 'jab.gif',             name: 'Jab / Uppercut',  game: 'Street Brawler',     tip: 'Snap punches forward or swing upward for combo hits.' },
        { file: 'guard.gif',           name: 'Double Guard',    game: 'Brawler & Boss',     tip: 'Cross forearms in front of chest to deflect blasts.' },
        { file: 'superman_thrust.gif', name: 'Superman Push',   game: 'Cyber-Train Crawl',  tip: 'Drive chest forward or push up to leap over floor wires.' },
        { file: 'aum_breath.gif',      name: 'Inhale + AUM',    game: 'Resonance Sanctuary', tip: '4s slow inhale, then hum a steady 6s AUM to drop HR.' }
    ];

    function isTourDone(storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        try { return !!(ls && ls.getItem(LS_TOUR_KEY) === '1'); } catch (_) { return false; }
    }

    function markTourDone(storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        try { if (ls) ls.setItem(LS_TOUR_KEY, '1'); } catch (_) {}
    }

    function resetTour(storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        try { if (ls) ls.removeItem(LS_TOUR_KEY); } catch (_) {}
    }

    // ---- Field Guide Modal ----
    function renderGuideMoves() {
        const grid = document.getElementById('guide-moves-grid');
        if (!grid || grid.dataset.rendered === '1') return;
        grid.dataset.rendered = '1';
        grid.innerHTML = GUIDE_MOVES.map(m => `
            <div class="guide-move-card">
                <img src="assets/coach/moves/${m.file}" alt="${m.name}" loading="lazy" />
                <div class="gm-meta">
                    <strong>${m.name}</strong>
                    <span class="gm-game">${m.game}</span>
                    <small>${m.tip}</small>
                </div>
            </div>
        `).join('');
    }

    function openGuide(tab) {
        renderGuideMoves();
        switchGuideTab(tab || 'overview');
        const modal = document.getElementById('guide-modal');
        if (modal) modal.classList.add('active');
        if (typeof audio !== 'undefined' && audio.playClick) audio.playClick();
    }

    function closeGuide() {
        const modal = document.getElementById('guide-modal');
        if (modal) modal.classList.remove('active');
        if (typeof audio !== 'undefined' && audio.playClick) audio.playClick();
    }

    function switchGuideTab(tab) {
        const target = tab || 'overview';
        document.querySelectorAll('.guide-tab').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.guideTab === target);
        });
        document.querySelectorAll('.guide-pane').forEach(pane => {
            pane.classList.toggle('active', pane.id === `guide-pane-${target}`);
        });
    }

    // ---- Trailer Lightbox Modal ----
    function openTrailer() {
        const modal = document.getElementById('trailer-modal');
        const vid = document.getElementById('trailer-video');
        if (!modal || !vid) return;
        if (!vid.getAttribute('src')) {
            vid.setAttribute('src', 'assets/video/showcase.mp4');
        }
        modal.classList.add('active');
        try {
            vid.currentTime = 0;
            const p = vid.play();
            if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch (_) {}
        if (typeof audio !== 'undefined' && audio.playClick) audio.playClick();
    }

    function closeTrailer() {
        const modal = document.getElementById('trailer-modal');
        const vid = document.getElementById('trailer-video');
        if (vid) {
            try { vid.pause(); } catch (_) {}
        }
        if (modal) modal.classList.remove('active');
    }

    // ---- 4-Step Interactive Hub Spotlight Tour ----
    const Tour = {
        active: false,
        index: 0,
        _resizeHandler: null,
        _keyHandler: null,

        start(force) {
            if (!force && isTourDone()) return false;
            const hub = document.getElementById('screen-home');
            if (!hub || !hub.classList.contains('active')) return false;
            const layer = document.getElementById('tour-overlay');
            if (!layer) return false;

            // Close any open modals so spotlight is crystal clear
            closeGuide();
            closeTrailer();

            this.active = true;
            this.index = 0;
            layer.classList.add('active');

            if (!this._resizeHandler) {
                this._resizeHandler = () => { if (this.active) this._positionCurrent(); };
                window.addEventListener('resize', this._resizeHandler);
                window.addEventListener('scroll', this._resizeHandler, true);
            }
            if (!this._keyHandler) {
                this._keyHandler = (e) => {
                    if (!this.active) return;
                    if (e.key === 'Escape') { e.preventDefault(); this.end(true); }
                    else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); this.next(); }
                    else if (e.key === 'ArrowLeft') { e.preventDefault(); this.prev(); }
                };
                window.addEventListener('keydown', this._keyHandler);
            }

            this._showStep(0);
            return true;
        },

        _showStep(idx) {
            this.index = Math.max(0, Math.min(TOUR_STEPS.length - 1, idx));
            const step = TOUR_STEPS[this.index];
            const el = document.querySelector(step.selector);
            if (el && typeof el.scrollIntoView === 'function') {
                el.scrollIntoView({ behavior: 'auto', block: 'center' });
            }

            const badge = document.getElementById('tour-badge');
            const title = document.getElementById('tour-title');
            const body = document.getElementById('tour-body');
            const prevBtn = document.getElementById('tour-btn-prev');
            const nextBtn = document.getElementById('tour-btn-next');
            const dots = document.getElementById('tour-dots');

            if (badge) badge.innerText = step.badge;
            if (title) title.innerText = step.title;
            if (body) body.innerText = step.body;
            if (prevBtn) prevBtn.style.visibility = this.index === 0 ? 'hidden' : 'visible';
            if (nextBtn) nextBtn.innerText = this.index === TOUR_STEPS.length - 1 ? 'START PLAYING ✓' : 'NEXT →';
            if (dots) {
                dots.innerHTML = TOUR_STEPS.map((_, i) =>
                    `<span class="tour-dot ${i === this.index ? 'active' : (i < this.index ? 'done' : '')}"></span>`
                ).join('');
            }

            // Delay one frame so scrollIntoView finishes before measuring rect
            requestAnimationFrame(() => this._positionCurrent());
        },

        _positionCurrent() {
            if (!this.active) return;
            const step = TOUR_STEPS[this.index];
            const el = document.querySelector(step.selector);
            const ring = document.getElementById('tour-spotlight');
            const card = document.getElementById('tour-tooltip');
            if (!ring || !card) return;

            const vw = window.innerWidth;
            const vh = window.innerHeight;

            if (!el) {
                ring.style.display = 'none';
                card.style.left = Math.max(16, (vw - 380) / 2) + 'px';
                card.style.top = Math.max(80, (vh - 220) / 2) + 'px';
                return;
            }

            const r = el.getBoundingClientRect();
            const pad = 8;
            ring.style.display = 'block';
            ring.style.left = Math.max(4, r.left - pad) + 'px';
            ring.style.top = Math.max(4, r.top - pad) + 'px';
            ring.style.width = Math.min(vw - 8, r.width + pad * 2) + 'px';
            ring.style.height = Math.min(vh - 8, r.height + pad * 2) + 'px';

            const cw = Math.min(390, vw - 32);
            card.style.width = cw + 'px';
            const ch = card.offsetHeight || 200;

            let top = step.placement === 'top' ? (r.top - ch - 18) : (r.bottom + 18);
            if (top + ch > vh - 16) top = Math.max(16, r.top - ch - 18);
            if (top < 16) top = Math.min(vh - ch - 16, r.bottom + 18);
            top = Math.max(16, Math.min(vh - ch - 16, top));

            let left = r.left + (r.width - cw) / 2;
            left = Math.max(16, Math.min(vw - cw - 16, left));

            card.style.left = Math.round(left) + 'px';
            card.style.top = Math.round(top) + 'px';
        },

        next() {
            if (!this.active) return;
            if (this.index >= TOUR_STEPS.length - 1) {
                this.end(true);
            } else {
                this._showStep(this.index + 1);
            }
        },

        prev() {
            if (!this.active || this.index <= 0) return;
            this._showStep(this.index - 1);
        },

        end(saveFlag) {
            this.active = false;
            const layer = document.getElementById('tour-overlay');
            if (layer) layer.classList.remove('active');
            if (saveFlag !== false) markTourDone();
        }
    };

    const Onboarding = {
        LS_TOUR_KEY,
        TOUR_STEPS,
        GUIDE_MOVES,
        isTourDone,
        markTourDone,
        resetTour,
        openGuide,
        closeGuide,
        switchGuideTab,
        openTrailer,
        closeTrailer,
        Tour
    };

    root.Onboarding = Onboarding;
    if (typeof module !== 'undefined' && module.exports) module.exports = Onboarding;
})(typeof window !== 'undefined' ? window : globalThis);
