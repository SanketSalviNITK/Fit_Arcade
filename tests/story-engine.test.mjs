import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadScripts } from './helpers/load.mjs';

test('STORY_CAMPAIGN defines prologue, 9 valid chapters covering all 9 games, and epilogue', () => {
    const { get } = loadScripts(['js/story-data.js']);
    const campaign = get('STORY_CAMPAIGN');
    assert.equal(campaign.chapters.length, 9);
    assert.ok(campaign.prologue.beats.length >= 2);
    assert.ok(campaign.epilogue.beats.length >= 2);

    const files = new Set();
    for (const ch of campaign.chapters) {
        assert.ok(fs.existsSync(ch.file), `missing chapter game file: ${ch.file}`);
        assert.ok(fs.existsSync(ch.intro.bg), `missing chapter intro bg: ${ch.intro.bg}`);
        assert.ok(ch.intro.beats.length >= 1);
        files.add(ch.file);
    }
    assert.equal(files.size, 9, 'each of the 9 games appears in Story Mode');
    assert.equal(campaign.chapters[7].mode, 'victory'); // Boss Fight
    assert.equal(campaign.chapters[8].mode, 'victory'); // Resonance Sanctuary
});

test('StoryEngine persists chapter unlocks and marks campaign complete after chapter 9', () => {
    const { get } = loadScripts(['js/story-engine.js']);
    const E = get('StoryEngine');
    const store = new Map();
    const fakeLS = { getItem: (k) => store.get(k) || null, setItem: (k, v) => store.set(k, v) };

    let prog = E.loadProgress(fakeLS);
    assert.equal(prog.unlocked, 0);
    assert.equal(prog.completed, false);

    prog = E.unlockChapter(prog, 3, 9, fakeLS);
    assert.equal(prog.unlocked, 3);
    assert.equal(prog.completed, false);

    const reloaded = E.loadProgress(fakeLS);
    assert.equal(reloaded.unlocked, 3);

    prog = E.unlockChapter(reloaded, 9, 9, fakeLS);
    assert.equal(prog.completed, true);
    assert.equal(prog.unlocked, 8);
});
