/**
 * Personalization — the pure(ish) models that adapt a session to the player.
 *
 *   computeBasePace(age, restHR, fitness)  → personal baseline game speed (0.55–1.2×)
 *   DifficultyController                   → closed-loop effort tracking (drifts ±20%)
 *   estimateKcal(reps, elapsedSec, kg)     → MET-based calorie estimate
 *   bmiClass(bmi)                          → WHO BMI category label
 *
 * Kept free of DOM access so the logic can be unit-tested (see tests/personalize.test.mjs).
 * DifficultyController talks to the rest of the platform only through the shared
 * `motionBus` (control channel) and `effortEstimator` globals, when present.
 */

/** Personal BASELINE pace from physical parameters. Older / less-fit → gentler. */
function computeBasePace(age, rest, fit) {
    const ageF = Math.max(0.7, Math.min(1.0, 1.0 - Math.max(0, age - 20) / 50 * 0.3));  // 20→1.0, 45→0.85, 70→0.70
    const fitF = fit === 'beginner' ? 0.85 : fit === 'advanced' ? 1.15 : 1.0;
    const rhrF = Math.max(0.94, Math.min(1.06, 1 + (60 - rest) / 400));                  // lower resting HR = fitter
    return Math.max(0.55, Math.min(1.2, ageF * fitF * rhrF));
}

/** Calorie estimate (MET model; body mass refines the estimate, 70 kg when unknown). */
function estimateKcal(reps, elapsedSec, weightKg) {
    const w = weightKg || 70;
    const mins = Math.max(0, (elapsedSec || 0) / 60);
    const rpm = mins > 0 ? reps / mins : 0;                          // rep cadence -> intensity
    const met = Math.max(3.5, Math.min(9, 3.5 + rpm * 0.35));        // ~3.5 (light) to 9 (vigorous)
    return Math.round(met * w * ((elapsedSec || 0) / 3600));
}

function bmiClass(b) {
    if (b < 18.5) return 'UNDERWEIGHT';
    if (b < 25)   return 'HEALTHY';
    if (b < 30)   return 'OVERWEIGHT';
    return 'OBESE';
}

// ---- Closed-loop adaptive difficulty ----
// Nudges game difficulty so measured effort tracks the phase's target band.
const DifficultyController = {
    active: false, target: 0.55, difficulty: 1, basePace: 1, tick: null,
    start(target) {
        if (typeof target === 'number') this.target = target;
        if (this.active) return;
        this.active = true;
        this.difficulty = 1;
        // Apply the player's personal baseline pace immediately (before the first tick).
        if (typeof motionBus !== 'undefined') motionBus.sendControl('difficulty', { value: +this.basePace.toFixed(2) });
        if (typeof effortEstimator !== 'undefined') { effortEstimator.reset(); effortEstimator.start(); }
        this.tick = setInterval(() => this._adjust(), 2000);
    },
    setTarget(t) { if (typeof t === 'number') this.target = t; },
    _adjust() {
        const e = (typeof effortEstimator !== 'undefined') ? effortEstimator.effort : 0;
        const err = this.target - e; // below target -> ramp up, above -> ease off
        // Keep the range gentle: a real jump/squat/push-up can't be spammed, so speed
        // should only drift ~±20% around baseline, and adjust slowly.
        this.difficulty = Math.max(0.85, Math.min(1.2, this.difficulty + err * 0.18));
        // Final pace = personal baseline (age / fitness / resting-HR) × real-time effort drift.
        if (typeof motionBus !== 'undefined') motionBus.sendControl('difficulty', { value: +(this.basePace * this.difficulty).toFixed(2) });
    },
    stop() {
        this.active = false;
        if (this.tick) clearInterval(this.tick);
        this.tick = null;
        if (typeof effortEstimator !== 'undefined') effortEstimator.stop();
        if (typeof motionBus !== 'undefined') motionBus.sendControl('difficulty', { value: 1 });
    }
};
