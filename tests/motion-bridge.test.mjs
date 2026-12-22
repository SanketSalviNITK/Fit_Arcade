import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from './helpers/load.mjs';

class KeyboardEvent extends Event {
    constructor(type, init = {}) { super(type, init); this.key = init.key; this.code = init.code; }
}

/** Boots motion-bridge.js inside a fake game iframe with the given MOTION_MAP. */
function bootBridge(map, location) {
    const win = new EventTarget();
    win.MOTION_MAP = map;
    win.sent = [];
    win.targets = [];
    if (location) win.location = location;
    win.postMessage = (m, t) => { win.sent.push(m); win.targets.push(t); };
    const keys = [];
    win.addEventListener('keydown', (e) => keys.push(['down', e.code, e.keyCode, e.which]));
    win.addEventListener('keyup', (e) => keys.push(['up', e.code, e.keyCode]));
    loadScripts(['js/motion-bridge.js'], {
        window: win, KeyboardEvent,
        setTimeout: (...a) => setTimeout(...a),
    });
    const send = (data, origin) => win.dispatchEvent(new MessageEvent('message', origin ? { data, origin } : { data }));
    return { win, keys, send };
}

const MAP = {
    jump: { type: 'tap', code: 'Space', keyCode: 32 },
    squat: { type: 'hold', code: 'ArrowDown', keyCode: 40, state: 'isSquatting' },
};

test('a discrete pose event becomes a keydown/keyup tap with the legacy keyCode', () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const { keys, send } = bootBridge(MAP);
        send({ source: 'fitarcade', kind: 'pose', posture: {}, events: ['jump'] });
        assert.deepEqual(keys, [['down', 'Space', 32, 32]]);
        mock.timers.tick(120);                 // TAP_HOLD_MS
        assert.deepEqual(keys.at(-1), ['up', 'Space', 32]);
    } finally { mock.timers.reset(); }
});

test('a hold mapping presses once while the posture is true and releases on false', () => {
    const { keys, send } = bootBridge(MAP);
    const pose = (sq) => send({ source: 'fitarcade', kind: 'pose', posture: { isSquatting: sq }, events: [] });
    pose(true); pose(true); pose(true);
    assert.equal(keys.filter(k => k[0] === 'down').length, 1);
    pose(false);
    assert.deepEqual(keys.at(-1), ['up', 'ArrowDown', 40]);
});

test('messages from other sources or origins are ignored, and replies target the hub origin', () => {
    const { keys, send } = bootBridge(MAP);
    send({ source: 'somewhere-else', kind: 'pose', posture: {}, events: ['jump'] });
    send('not even an object');
    assert.equal(keys.length, 0);

    // In a browser: a correctly tagged message from another origin is still ignored.
    const web = bootBridge(MAP, { origin: 'https://fitarcade.example' });
    web.send({ source: 'fitarcade', kind: 'pose', posture: {}, events: ['jump'] }, 'https://evil.example');
    assert.equal(web.keys.length, 0);
    web.send({ source: 'fitarcade', kind: 'pose', posture: {}, events: ['jump'] }, 'https://fitarcade.example');
    assert.equal(web.keys.filter(k => k[0] === 'down').length, 1);
    web.win.MotionBridge.reportScore(5);
    assert.equal(web.win.targets.at(-1), 'https://fitarcade.example');
});

test('the posture shim mirrors hub posture for games that read it directly', () => {
    const { win, send } = bootBridge(MAP);
    send({ source: 'fitarcade', kind: 'pose', posture: { isLeaningLeft: true }, events: [] });
    assert.equal(win.poseDetector.posture.isLeaningLeft, true);
});

test('control messages set difficulty and sanitize rhythm mode', () => {
    const { win, send } = bootBridge(MAP);
    assert.equal(win.MOTION_DIFFICULTY, 1);
    send({ source: 'fitarcade', kind: 'control', action: 'difficulty', value: 1.15 });
    assert.equal(win.MOTION_DIFFICULTY, 1.15);
    send({ source: 'fitarcade', kind: 'control', action: 'rhythm', mode: 'bogus', beatMs: '500' });
    assert.equal(win.MOTION_RHYTHM.mode, 'random');
    assert.equal(win.MOTION_RHYTHM.beatMs, 500);
});

test('games report score, game-over, and victory upward to the hub', () => {
    const { win } = bootBridge(MAP);
    win.MotionBridge.reportScore(10);
    win.MotionBridge.reportGameOver(25);
    win.MotionBridge.reportVictory(1500, { boss: 'VEX-9' });
    assert.deepEqual(win.sent.map(m => [m.source, m.kind, m.score, m.boss]),
        [
            ['fitarcade-game', 'score', 10, undefined],
            ['fitarcade-game', 'over', 25, undefined],
            ['fitarcade-game', 'victory', 1500, 'VEX-9']
        ]);
});

test('pause control releases held keys, blocks poses, and notifies listeners; resume restores', () => {
    const { win, keys, send } = bootBridge(MAP);
    const seen = [];
    win.MotionBridge.onPause((p) => seen.push(p));

    // Hold squat, then pause -> ArrowDown must release immediately
    send({ source: 'fitarcade', kind: 'pose', posture: { isSquatting: true }, events: [] });
    assert.equal(keys.length, 1);
    send({ source: 'fitarcade', kind: 'control', action: 'pause' });
    assert.equal(win.MOTION_PAUSED, true);
    assert.deepEqual(keys.at(-1), ['up', 'ArrowDown', 40]);

    // Poses arriving while paused are ignored
    const countBefore = keys.length;
    send({ source: 'fitarcade', kind: 'pose', posture: {}, events: ['jump'] });
    assert.equal(keys.length, countBefore);

    // Resume allows poses again
    send({ source: 'fitarcade', kind: 'control', action: 'resume' });
    assert.equal(win.MOTION_PAUSED, false);
    send({ source: 'fitarcade', kind: 'pose', posture: {}, events: ['jump'] });
    assert.equal(keys.length, countBefore + 1);
    assert.deepEqual(seen, [true, false]);
});

test('bio messages update MOTION_BIO and notify onBio listeners', () => {
    const { win, send } = bootBridge(MAP);
    const updates = [];
    win.MotionBridge.onBio((b) => updates.push(b));
    send({ source: 'fitarcade', kind: 'bio', bpm: 82, zone: 'WARM', confidence: 0.78, restHR: 64, targetHR: 84 });
    assert.equal(win.MOTION_BIO.bpm, 82);
    assert.equal(win.MOTION_BIO.targetHR, 84);
    assert.equal(updates.length, 1);
    assert.equal(updates[0].zone, 'WARM');
});
