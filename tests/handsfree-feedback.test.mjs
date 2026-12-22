import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from './helpers/load.mjs';

test('ClapCounter counts 1..5 impulsive claps, ignores steady fan noise, and auto-confirms after quiet settle', () => {
    const { get } = loadScripts(['js/handsfree-feedback.js']);
    const { ClapCounter } = get('HandsFreeFeedback');
    const c = new ClapCounter();

    // Steady fan/ambient hum (low crest ~1.1, low RMS 0.05) must NOT trigger claps
    for (let t = 0; t < 500; t += 50) {
        const r = c.pushFrame(0.05, 0.06, t);
        assert.equal(r.clapped, false);
        assert.equal(r.count, 0);
    }

    // 4 crisp claps spaced 350ms apart (high RMS 0.35, impulsive peak 0.85 -> crest 2.43)
    let t = 1000;
    for (let k = 1; k <= 4; k++) {
        const hit = c.pushFrame(0.35, 0.85, t);
        assert.equal(hit.clapped, true);
        assert.equal(hit.count, k);
        // Echo 50ms later debounced
        assert.equal(c.pushFrame(0.30, 0.70, t + 50).clapped, false);
        // Quiet recovery between claps
        c.pushFrame(0.01, 0.02, t + 140);
        t += 350;
    }

    // Quiet pause < 2200ms does not auto-confirm yet
    assert.equal(c.pushFrame(0.01, 0.02, t + 1000).autoConfirm, false);
    // Quiet pause >= 2200ms after last clap auto-confirms 4 stars!
    const done = c.pushFrame(0.01, 0.02, t + 2600);
    assert.equal(done.autoConfirm, true);
    assert.equal(done.count, 4);
});

test('GestureRatingController maps Lean/Punch L/R to 1..5 stars and Arms Overhead/Jump to confirm', () => {
    const { get } = loadScripts(['js/handsfree-feedback.js']);
    const { GestureRatingController } = get('HandsFreeFeedback');
    const g = new GestureRatingController(3);

    assert.equal(g.stars, 3);
    assert.equal(g.handleEvent('leanRight', 1000).stars, 4);
    // Cooldown (< 450ms) ignores bounce
    assert.equal(g.handleEvent('leanRight', 1200).changed, false);
    assert.equal(g.handleEvent('punchRight', 1600).stars, 5);
    // Clamps at 5
    assert.equal(g.handleEvent('leanRight', 2200).stars, 5);
    // Decrements cleanly
    assert.equal(g.handleEvent('leanLeft', 2800).stars, 4);
    // Arms overhead confirms 4 stars
    const fin = g.handleEvent('armsOverhead', 3400);
    assert.equal(fin.confirmed, true);
    assert.equal(fin.stars, 4);
    // Further events ignored once confirmed
    assert.equal(g.handleEvent('leanLeft', 4200).changed, false);
});
