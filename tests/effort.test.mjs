import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from './helpers/load.mjs';

function freshEffort(rppg) {
    let now = 100_000; // ms
    const repHandlers = [];
    const { get } = loadScripts(['js/effort.js'], {
        performance: { now: () => now },
        setInterval: () => 0, clearInterval() {},
        motionBus: { on: (evt, cb) => { if (evt === 'rep') repHandlers.push(cb); } },
        ...(rppg ? { rppgEstimator: rppg } : {}),
    });
    const est = get('effortEstimator');
    est.start();
    return {
        est,
        rep: (n = 1) => { for (let i = 0; i < n; i++) repHandlers.forEach(h => h()); },
        advance: (sec) => { now += sec * 1000; },
    };
}

test('cadence-only effort: 10 reps in a 20 s window = 30 rpm = 0.6 cadence, EMA-smoothed', () => {
    const { est, rep } = freshEffort();
    rep(10);
    est._tick();
    assert.ok(Math.abs(est.effort - 0.4 * 0.6) < 1e-9); // 0.6*0 + 0.4*0.6
});

test('cadence saturates at 1.0', () => {
    const { est, rep } = freshEffort();
    rep(100);
    est._tick();
    assert.ok(Math.abs(est.effort - 0.4) < 1e-9);
});

test('reps older than the window are forgotten', () => {
    const { est, rep, advance } = freshEffort();
    rep(10);
    advance(21);
    est._tick();
    assert.equal(est.effort, 0);
});

test('confident heart rate is blended 50/50 with cadence via HR reserve', () => {
    // reserve = (127.5 - 65) / (190 - 65) = 0.5 ; cadence 0.6 ; blend 0.55 ; EMA → 0.22
    const { est, rep } = freshEffort({ bpm: 127.5, confidence: 0.9, restHR: 65, maxHR: 190 });
    rep(10);
    est._tick();
    assert.ok(Math.abs(est.effort - 0.4 * 0.55) < 1e-9);
});

test('low-confidence heart rate is ignored (falls back to cadence)', () => {
    const { est, rep } = freshEffort({ bpm: 180, confidence: 0.1, restHR: 65, maxHR: 190 });
    rep(10);
    est._tick();
    assert.ok(Math.abs(est.effort - 0.24) < 1e-9);
});
