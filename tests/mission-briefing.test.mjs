import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadScripts } from './helpers/load.mjs';

test('all 9 games have Mission Briefings and every referenced Nova coach GIF exists on disk', () => {
    const { get } = loadScripts(['js/story-data.js', 'js/mission-briefing.js']);
    const campaign = get('STORY_CAMPAIGN');
    const MB = get('MissionBriefingEngine');

    assert.ok(fs.existsSync('assets/coach/moves/manifest.json'));
    const manifest = JSON.parse(fs.readFileSync('assets/coach/moves/manifest.json', 'utf8'));
    assert.equal(manifest.length, 14);

    for (const ch of campaign.chapters) {
        const spec = MB.STAGE_BRIEFINGS[ch.file];
        assert.ok(spec, `missing briefing for ${ch.file}`);
        assert.ok(spec.moves.length >= 2, `expected >=2 moves in ${ch.file}`);
        for (const mv of spec.moves) {
            assert.ok(fs.existsSync(mv.gif), `missing coach gif: ${mv.gif}`);
            assert.ok(fs.statSync(mv.gif).size > 10_000, `coach gif too small: ${mv.gif}`);
            assert.ok(Array.isArray(mv.events) && mv.events.length >= 1, `missing events for ${mv.id}`);
        }
    }
});

test('all 22 MotionBus discrete events resolve to existing Nova coach GIFs', () => {
    const win = { addEventListener() {} };
    const { get } = loadScripts(['js/motion-bus.js', 'js/mission-briefing.js'], { window: win });
    const bus = get('motionBus');
    const MB = win.MissionBriefingEngine;

    for (const evt of Object.keys(bus.edgeMap)) {
        const info = MB.resolveMoveGif(evt);
        assert.ok(info && info.gif, `no gif for ${evt}`);
        assert.ok(fs.existsSync(info.gif), `missing gif file for ${evt}: ${info.gif}`);
    }
});

test('MissionBriefing seen/skip persistence respects user preference and force flag', () => {
    const { get } = loadScripts(['js/mission-briefing.js']);
    const MB = get('MissionBriefingEngine');
    const store = new Map();
    const fakeLS = { getItem: (k) => store.get(k) || null, setItem: (k, v) => store.set(k, v) };

    const f = 'games/jetpack-flappy.html';
    assert.equal(MB.shouldShowBriefing(f, false, fakeLS), true);

    MB.markSeen(f, fakeLS);
    // Still shows unless skipSeen is enabled
    assert.equal(MB.shouldShowBriefing(f, false, fakeLS), true);

    MB.setSkipSeen(true, fakeLS);
    assert.equal(MB.shouldShowBriefing(f, false, fakeLS), false);
    // Force flag (e.g. clicking MOTION BRIEFING button) always opens
    assert.equal(MB.shouldShowBriefing(f, true, fakeLS), true);
});
