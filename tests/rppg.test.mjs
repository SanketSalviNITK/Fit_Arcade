import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from './helpers/load.mjs';

const fakeDocument = { createElement: () => ({ getContext: () => ({}) }) };

function freshRppg() {
    const { get } = loadScripts(['js/rppg.js'], {
        document: fakeDocument, performance: { now: () => 0 },
    });
    return get('rppgEstimator');
}

/**
 * Synthetic skin-colour trace: a pulse at `bpm` on the green channel (the
 * strongest plethysmographic channel), slight timestamp jitter (real webcams
 * are not uniformly sampled) and a slow illumination drift on all channels.
 */
function syntheticBuffer(bpm, { fps = 30, seconds = 10, amp = 0.6 } = {}) {
    const buf = [];
    let seed = 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
    for (let i = 0; i < fps * seconds; i++) {
        const t = i / fps + rand() * 0.008;
        const drift = 2 * Math.sin(2 * Math.PI * 0.05 * t);
        const pulse = amp * Math.sin(2 * Math.PI * (bpm / 60) * t);
        buf.push({ t, r: 150 + drift, g: 110 + drift + pulse, b: 90 + drift });
    }
    return buf;
}

for (const method of ['green', 'pos', 'chrom']) {
    test(`${method}: recovers a 72 bpm pulse from a non-uniformly sampled trace`, () => {
        const est = freshRppg();
        est.setMethod(method);
        est.buffer = syntheticBuffer(72);
        est._compute();
        assert.ok(Math.abs(est.bpm - 72) <= 1, `got ${est.bpm}`);
        assert.ok(est.confidence >= 0.25, `confidence ${est.confidence}`);
    });
}

test('recovers a high exercise heart rate (150 bpm)', () => {
    const est = freshRppg();
    est.buffer = syntheticBuffer(150);
    est._compute();
    assert.ok(Math.abs(est.bpm - 150) <= 1, `got ${est.bpm}`);
});

test('motion gating: vigorous head motion collapses confidence and holds the reading', () => {
    const est = freshRppg();
    est.buffer = syntheticBuffer(72);
    est.motionLevel = est.motionThreshold * 1.5;
    est._compute();
    assert.equal(est.confidence, 0);
    assert.equal(est.bpm, 0); // no trusted reading yet → nothing reported
});

test('too few samples produce no estimate', () => {
    const est = freshRppg();
    est.buffer = syntheticBuffer(72).slice(0, est.minSamples - 1);
    est._compute();
    assert.equal(est.bpm, 0);
});

test('training zones follow % of age-predicted max HR', () => {
    const est = freshRppg();
    est.setAge(40); // maxHR = 180
    assert.equal(est.maxHR, 180);
    assert.equal(est.zoneFor(80), 'REST');      // 44%
    assert.equal(est.zoneFor(100), 'WARM');     // 56%
    assert.equal(est.zoneFor(120), 'FAT BURN'); // 67%
    assert.equal(est.zoneFor(140), 'CARDIO');   // 78%
    assert.equal(est.zoneFor(170), 'PEAK');     // 94%
});

test('invalid profile values are rejected', () => {
    const est = freshRppg();
    est.setAge('abc'); est.setRestHR(10); est.setMethod('magic');
    assert.equal(est.maxHR, 190);
    assert.equal(est.restHR, 65);
    assert.equal(est.method, 'green');
});
