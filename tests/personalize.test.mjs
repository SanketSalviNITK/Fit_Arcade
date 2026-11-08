import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from './helpers/load.mjs';

function load(extra = {}) {
    return loadScripts(['js/personalize.js'], {
        setInterval: () => 1, clearInterval() {}, ...extra,
    }).get;
}

test('base pace: a 20-year-old intermediate with 60 bpm resting HR runs at 1.0x', () => {
    const computeBasePace = load()('computeBasePace');
    assert.equal(computeBasePace(20, 60, 'intermediate'), 1);
});

test('base pace is gentler for older and less-fit players, brisker for fitter ones', () => {
    const p = load()('computeBasePace');
    assert.ok(p(70, 60, 'intermediate') < p(45, 60, 'intermediate'));
    assert.ok(p(45, 60, 'intermediate') < p(20, 60, 'intermediate'));
    assert.ok(p(30, 65, 'beginner') < p(30, 65, 'intermediate'));
    assert.ok(p(30, 65, 'advanced') > p(30, 65, 'intermediate'));
    assert.ok(p(30, 50, 'intermediate') > p(30, 80, 'intermediate')); // lower resting HR = fitter
});

test('base pace is clamped to [0.55, 1.2] for extreme inputs', () => {
    const p = load()('computeBasePace');
    for (const age of [5, 20, 70, 110]) for (const rest of [30, 60, 120])
        for (const fit of ['beginner', 'intermediate', 'advanced']) {
            const v = p(age, rest, fit);
            assert.ok(v >= 0.55 && v <= 1.2, `${age}/${rest}/${fit} → ${v}`);
        }
});

test('calories follow the MET model and scale with body mass', () => {
    const k = load()('estimateKcal');
    // 0 reps → MET 3.5 ; 70 kg default ; 1 h → 245 kcal
    assert.equal(k(0, 3600), 245);
    assert.equal(k(0, 3600, 100), 350);
    // MET caps at 9 for very fast cadence
    assert.equal(k(100000, 3600, 70), 630);
    assert.equal(k(10, 0), 0);
});

test('BMI categories use WHO cut-offs', () => {
    const c = load()('bmiClass');
    assert.deepEqual([17, 18.5, 24.9, 25, 29.9, 30].map(c),
        ['UNDERWEIGHT', 'HEALTHY', 'HEALTHY', 'OVERWEIGHT', 'OVERWEIGHT', 'OBESE']);
});

test('difficulty controller ramps up below target effort and is clamped to ±20%', () => {
    const sent = [];
    const get = load({
        motionBus: { sendControl: (a, x) => sent.push([a, x.value]) },
        effortEstimator: { effort: 0, reset() {}, start() {}, stop() {} },
    });
    const dc = get('DifficultyController');
    dc.basePace = 0.9;
    dc.start(0.55);
    assert.deepEqual(sent[0], ['difficulty', 0.9]);     // baseline applied immediately
    for (let i = 0; i < 50; i++) dc._adjust();          // effort 0 < target → ramp
    assert.equal(dc.difficulty, 1.2);                   // upper clamp
    assert.equal(sent.at(-1)[1], +(0.9 * 1.2).toFixed(2));
});

test('difficulty controller eases off above target and resets on stop', () => {
    const sent = [];
    const effort = { effort: 1, reset() {}, start() {}, stop() {} };
    const get = load({ motionBus: { sendControl: (a, x) => sent.push(x.value) }, effortEstimator: effort });
    const dc = get('DifficultyController');
    dc.start(0.5);
    for (let i = 0; i < 50; i++) dc._adjust();
    assert.equal(dc.difficulty, 0.85);                  // lower clamp
    dc.stop();
    assert.equal(sent.at(-1), 1);                       // games return to neutral pace
    assert.equal(dc.active, false);
});
