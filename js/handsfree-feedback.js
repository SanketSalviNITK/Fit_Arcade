/**
 * HandsFreeFeedback — Zero-touch post-game 1-5 star rating controller.
 *
 * Supports two hands-free modalities on the Workout Summary screen so players
 * standing 6-8 ft away never need to walk up to the laptop:
 *   1. Acoustic Claps (1..5 claps -> 1..5 stars, auto-submits after 2.2s quiet pause)
 *      detected via a pure, DOM-free transient energy + crest/decay state machine.
 *   2. Body Gestures via MotionBus:
 *      - leanLeft / punchLeft   -> -1 star (min 1)
 *      - leanRight / punchRight -> +1 star (max 5)
 *      - armsOverhead / jump    -> confirm & submit current star rating
 */
(function (root) {
    /**
     * Pure clap-transient counter (DOM-free, unit-testable).
     * Feeds short-window RMS & peak energy values (0..1) plus timestamp in ms.
     */
    class ClapCounter {
        constructor(opts) {
            const o = opts || {};
            this.spikeRms = o.spikeRms || 0.16;         // minimum burst RMS to register a clap
            this.spikeRatio = o.spikeRatio || 3.0;      // burst must exceed ambient baseline by 3x
            this.minGapMs = o.minGapMs || 190;          // debounce echo / single clap tail
            this.settleMs = o.settleMs || 2200;         // quiet window after last clap -> auto-confirm
            this.maxClaps = o.maxClaps || 5;
            this.reset();
        }

        reset() {
            this.count = 0;
            this.baseline = 0.015;
            this.lastClapAt = -Infinity;
            this.inSpike = false;
            this.confirmed = false;
        }

        /**
         * Process one audio frame.
         * @param {number} rms - frame RMS amplitude (0..1)
         * @param {number} peak - frame peak abs amplitude (0..1)
         * @param {number} nowMs - monotonic timestamp in ms
         * @returns {{ clapped: boolean, count: number, autoConfirm: boolean }}
         */
        pushFrame(rms, peak, nowMs) {
            if (this.confirmed) return { clapped: false, count: this.count, autoConfirm: false };
            const r = Math.max(0, Number(rms) || 0);
            const p = Math.max(0, Number(peak) || 0);
            const crest = r > 0.0005 ? (p / r) : 0;

            // Clap signature: sharp RMS jump above baseline AND impulsive peak/RMS crest (>= 1.8)
            const threshold = Math.max(this.spikeRms, this.baseline * this.spikeRatio);
            const isBurst = (r >= threshold) && (p >= 0.28) && (crest >= 1.6);

            let clapped = false;
            if (isBurst && !this.inSpike && (nowMs - this.lastClapAt) >= this.minGapMs) {
                this.inSpike = true;
                this.lastClapAt = nowMs;
                if (this.count < this.maxClaps) {
                    this.count += 1;
                    clapped = true;
                }
            } else if (!isBurst) {
                if (r < threshold * 0.65) this.inSpike = false;
                // Smoothly track quiet room noise floor (never let claps pull baseline up)
                this.baseline = this.baseline * 0.94 + Math.min(r, 0.08) * 0.06;
            }

            let autoConfirm = false;
            if (this.count > 0 && (nowMs - this.lastClapAt) >= this.settleMs) {
                this.confirmed = true;
                autoConfirm = true;
            }

            return { clapped, count: this.count, autoConfirm };
        }
    }

    /**
     * Pure gesture-rating state machine (DOM-free, unit-testable).
     * Maps MotionBus events to star adjustments (1..5) and confirmation.
     */
    class GestureRatingController {
        constructor(initialStars = 3) {
            this.stars = Math.max(1, Math.min(5, initialStars));
            this.confirmed = false;
            this.lastEvtAt = -Infinity;
            this.cooldownMs = 450;
        }

        reset(initialStars = 3) {
            this.stars = Math.max(1, Math.min(5, initialStars));
            this.confirmed = false;
            this.lastEvtAt = -Infinity;
        }

        handleEvent(evtName, nowMs) {
            if (this.confirmed) return { changed: false, stars: this.stars, confirmed: false };
            const t = typeof nowMs === 'number' ? nowMs : Date.now();
            if ((t - this.lastEvtAt) < this.cooldownMs) {
                return { changed: false, stars: this.stars, confirmed: false };
            }
            if (evtName === 'leanLeft' || evtName === 'punchLeft') {
                this.lastEvtAt = t;
                const prev = this.stars;
                this.stars = Math.max(1, this.stars - 1);
                return { changed: this.stars !== prev, stars: this.stars, confirmed: false, action: 'dec' };
            }
            if (evtName === 'leanRight' || evtName === 'punchRight') {
                this.lastEvtAt = t;
                const prev = this.stars;
                this.stars = Math.min(5, this.stars + 1);
                return { changed: this.stars !== prev, stars: this.stars, confirmed: false, action: 'inc' };
            }
            if (evtName === 'armsOverhead' || evtName === 'jump') {
                this.lastEvtAt = t;
                this.confirmed = true;
                return { changed: false, stars: this.stars, confirmed: true, action: 'confirm' };
            }
            return { changed: false, stars: this.stars, confirmed: false };
        }
    }

    // ---- Browser runtime controller (wires Mic + MotionBus into Summary rating box) ----
    let _active = false;
    let _micStream = null;
    let _audioCtx = null;
    let _analyser = null;
    let _rafId = null;
    let _unsubBus = null;
    let _clap = new ClapCounter();
    let _gesture = new GestureRatingController(3);
    let _callbacks = {};

    function _stopMic() {
        if (_rafId) { cancelAnimationFrame(_rafId); _rafId = null; }
        if (_micStream) {
            try { _micStream.getTracks().forEach((t) => t.stop()); } catch (_) {}
            _micStream = null;
        }
        if (_audioCtx) {
            try { _audioCtx.close(); } catch (_) {}
            _audioCtx = null;
        }
        _analyser = null;
    }

    function stop() {
        _active = false;
        _stopMic();
        if (typeof _unsubBus === 'function') {
            try { _unsubBus(); } catch (_) {}
            _unsubBus = null;
        }
    }

    function startGestureMode(cbs) {
        _callbacks = cbs || {};
        _gesture.reset(3);
        _active = true;
        if (typeof _unsubBus === 'function') { try { _unsubBus(); } catch (_) {} _unsubBus = null; }
        if (typeof motionBus !== 'undefined' && typeof motionBus.on === 'function') {
            _unsubBus = motionBus.on('*', (evt) => {
                if (!_active) return;
                const r = _gesture.handleEvent(evt, performance.now());
                if (r.changed && _callbacks.onSelect) _callbacks.onSelect(r.stars, 'gesture');
                if (r.confirmed && _callbacks.onConfirm) {
                    const chosen = r.stars;
                    stop();
                    _callbacks.onConfirm(chosen, 'gesture');
                }
            });
        }
    }

    async function enableClapListening(cbs) {
        if (cbs) _callbacks = Object.assign({}, _callbacks, cbs);
        _clap.reset();
        _active = true;
        _stopMic();
        if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            return { ok: false, error: 'Microphone unavailable in this browser.' };
        }
        try {
            _micStream = await navigator.mediaDevices.getUserMedia({
                audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
                video: false
            });
            const AC = window.AudioContext || window.webkitAudioContext;
            _audioCtx = new AC();
            const src = _audioCtx.createMediaStreamSource(_micStream);
            _analyser = _audioCtx.createAnalyser();
            _analyser.fftSize = 1024;
            src.connect(_analyser);
            const buf = new Float32Array(_analyser.fftSize);

            const tick = () => {
                if (!_active || !_analyser) return;
                _analyser.getFloatTimeDomainData(buf);
                let sumSq = 0;
                let peak = 0;
                for (let i = 0; i < buf.length; i++) {
                    const a = Math.abs(buf[i]);
                    if (a > peak) peak = a;
                    sumSq += a * a;
                }
                const rms = Math.sqrt(sumSq / buf.length);
                const res = _clap.pushFrame(rms, peak, performance.now());
                if (res.clapped) {
                    if (typeof audio !== 'undefined' && typeof audio.playCollect === 'function') audio.playCollect();
                    if (_callbacks.onSelect) _callbacks.onSelect(res.count, 'clap');
                }
                if (res.autoConfirm) {
                    const chosen = res.count;
                    stop();
                    if (_callbacks.onConfirm) _callbacks.onConfirm(chosen, 'clap');
                    return;
                }
                _rafId = requestAnimationFrame(tick);
            };
            _rafId = requestAnimationFrame(tick);
            return { ok: true };
        } catch (err) {
            return { ok: false, error: (err && err.message) || 'Mic permission denied.' };
        }
    }

    const HandsFreeFeedback = {
        ClapCounter,
        GestureRatingController,
        startGestureMode,
        enableClapListening,
        stop
    };

    root.HandsFreeFeedback = HandsFreeFeedback;
    if (typeof module !== 'undefined' && module.exports) module.exports = HandsFreeFeedback;
})(typeof window !== 'undefined' ? window : globalThis);
