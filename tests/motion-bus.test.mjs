import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from './helpers/load.mjs';

function freshBus() {
    const { get } = loadScripts(['js/motion-bus.js'], { window: { addEventListener() {} } });
    const bus = get('motionBus');
    const posted = [];
    bus.attachFrame({ contentWindow: { postMessage: (m) => posted.push(m) } });
    return { bus, posted };
}

test('rising edge of a posture flag emits exactly one discrete event', () => {
    const { bus } = freshBus();
    const jumps = [];
    bus.on('jump', () => jumps.push(1));
    bus._onPose(null, { isJumping: true });   // rising edge
    bus._onPose(null, { isJumping: true });   // held — no new event
    bus._onPose(null, { isJumping: false });  // release
    bus._onPose(null, { isJumping: true });   // second rising edge
    assert.equal(jumps.length, 2);
});

test('rep-like events increment the session rep count', () => {
    const { bus } = freshBus();
    bus._onPose(null, { isSquatting: true });
    bus._onPose(null, { isSquatting: false, isPunchingLeft: true });
    assert.equal(bus.reps, 2);
});

test('each frame streams a normalized pose message to the active game', () => {
    const { bus, posted } = freshBus();
    bus._onPose(null, { isJumping: 1, hipY: 0.5 });
    const msg = posted.at(-1);
    assert.equal(msg.source, 'fitarcade');
    assert.equal(msg.kind, 'pose');
    assert.deepEqual([...msg.events], ['jump']);
    assert.equal(msg.posture.isJumping, true);    // coerced to boolean
    assert.equal(msg.posture.isSquatting, false); // every hold field present
    assert.equal(msg.posture.hipY, 0.5);
});

test('game messages are accepted only from the fitarcade-game source', () => {
    const { bus } = freshBus();
    const scores = [];
    bus.on('game:score', (s) => scores.push(s));
    bus._onGameMessage({ data: { source: 'evil', kind: 'score', score: 999 } });
    bus._onGameMessage({ data: { source: 'fitarcade-game', kind: 'score', score: 42 } });
    assert.deepEqual(scores, [42]);
});

test('attachFrame resets per-session counters', () => {
    const { bus } = freshBus();
    bus._onPose(null, { isJumping: true });
    bus.attachFrame({ contentWindow: { postMessage() {} } });
    assert.equal(bus.reps, 0);
});

test('victory messages emit game:victory and update gameScore', () => {
    const { bus } = freshBus();
    const wins = [];
    bus.on('game:victory', (payload) => wins.push(payload));
    bus._onGameMessage({ data: { source: 'fitarcade-game', kind: 'victory', score: 2400, boss: 'VEX-9' } });
    assert.equal(bus.gameScore, 2400);
    assert.equal(wins.length, 1);
    assert.equal(wins[0].score, 2400);
    assert.equal(wins[0].boss, 'VEX-9');
});

test('a throwing subscriber does not break other subscribers', () => {
    const { bus } = freshBus();
    const errLog = console.error; console.error = () => {};
    let ok = false;
    bus.on('jump', () => { throw new Error('boom'); });
    bus.on('jump', () => { ok = true; });
    bus._onPose(null, { isJumping: true });
    console.error = errLog;
    assert.equal(ok, true);
});

test('activeMoves from game ready filters rep counting to moves used by the active game', () => {
    const { bus } = freshBus();
    bus._onGameMessage({ data: { source: 'fitarcade-game', kind: 'ready', moves: ['armFlap', 'squat'] } });
    assert.equal(bus.isMoveActive('armFlap'), true);
    assert.equal(bus.isMoveActive('kickLeft'), false);

    bus._onPose(null, { isKickingLeft: true }); // irrelevant to this game -> 0 reps
    assert.equal(bus.reps, 0);

    bus._onPose(null, { isKickingLeft: false, isArmFlap: true }); // active move -> 1 rep
    assert.equal(bus.reps, 1);

    // attachFrame clears activeMoves filter for the next game
    bus.attachFrame({ contentWindow: { postMessage() {} } });
    assert.equal(bus.isMoveActive('kickLeft'), true);
});
