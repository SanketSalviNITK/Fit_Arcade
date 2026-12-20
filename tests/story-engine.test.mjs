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

test('all 12 Arcane 2.5D cinematic plates, 2 portraits, and 21 voiceover MP3s exist on disk', () => {
    const { get } = loadScripts(['js/story-data.js']);
    const campaign = get('STORY_CAMPAIGN');
    const scenes = [campaign.prologue];
    for (const ch of campaign.chapters) {
        scenes.push(ch.intro);
        if (ch.postCutscene) scenes.push(ch.postCutscene);
    }
    scenes.push(campaign.epilogue);

    assert.equal(scenes.length, 12);
    assert.ok(fs.existsSync('assets/story/cinematic/portrait_nova_arcane.jpg'));
    assert.ok(fs.existsSync('assets/story/cinematic/portrait_vex9_arcane.jpg'));

    let voiceCount = 0;
    for (const sc of scenes) {
        assert.ok(fs.existsSync(`assets/story/cinematic/${sc.id}.jpg`), `missing Arcane plate: ${sc.id}.jpg`);
        sc.beats.forEach((_b, idx) => {
            assert.ok(fs.existsSync(`assets/audio/story/${sc.id}_${idx}.mp3`), `missing voice MP3: ${sc.id}_${idx}.mp3`);
            voiceCount++;
        });
    }
    assert.equal(voiceCount, 21);
});

test('StoryEngine cutscene style defaults to cinematic and persists retro toggle', () => {
    const { get } = loadScripts(['js/story-engine.js']);
    const E = get('StoryEngine');
    const store = new Map();
    const fakeLS = { getItem: (k) => store.get(k) || null, setItem: (k, v) => store.set(k, v) };

    assert.equal(E.getCutsceneStyle(fakeLS), 'cinematic');
    assert.equal(E.setCutsceneStyle('retro', fakeLS), 'retro');
    assert.equal(E.getCutsceneStyle(fakeLS), 'retro');
    assert.equal(E.setCutsceneStyle('cinematic', fakeLS), 'cinematic');
});

test('all 9 chapter Reality Shift transition MP4s and manifest exist and resolve via TransitionPlayer', () => {
    const { get } = loadScripts(['js/story-data.js', 'js/story-engine.js']);
    const campaign = get('STORY_CAMPAIGN');
    const E = get('StoryEngine');

    assert.ok(fs.existsSync('assets/video/transitions/manifest.json'));
    const manifest = JSON.parse(fs.readFileSync('assets/video/transitions/manifest.json', 'utf8'));
    assert.equal(manifest.length, 9);

    for (const ch of campaign.chapters) {
        const mp4 = E.transitionVideoPath(ch.num);
        assert.ok(fs.existsSync(mp4), `missing transition video: ${mp4}`);
        assert.ok(fs.statSync(mp4).size > 100_000, `transition video unexpectedly tiny: ${mp4}`);
    }

    // Without DOM (Node test env), TransitionPlayer.play invokes onDone gracefully without throwing
    let called = false;
    E.TransitionPlayer.play(1, () => { called = true; });
    assert.equal(called, true);
});

test('StoryEngine awards 1-3 chapter stars and preserves highest earned star rating', () => {
    const { get } = loadScripts(['js/story-engine.js']);
    const E = get('StoryEngine');
    const store = new Map();
    const fakeLS = { getItem: (k) => store.get(k) || null, setItem: (k, v) => store.set(k, v) };

    assert.equal(E.computeChapterStars(260, 14, 'timed'), 3);
    assert.equal(E.computeChapterStars(95, 6, 'timed'), 2);
    assert.equal(E.computeChapterStars(10, 1, 'timed'), 1);
    assert.equal(E.computeChapterStars(250, 12, 'victory'), 3);

    let prog = E.loadProgress(fakeLS);
    prog = E.unlockChapter(prog, 1, 9, fakeLS, 3);
    assert.equal(prog.stars[0], 3);
    // Replaying with lower star rating never downgrades existing 3 stars
    prog = E.unlockChapter(prog, 1, 9, fakeLS, 1);
    assert.equal(prog.stars[0], 3);
});

test('Store records per-game personal bests and RetroAudio splits music vs voice volumes', () => {
    const store = new Map();
    const fakeLS = { getItem: (k) => store.get(k) || null, setItem: (k, v) => store.set(k, v) };
    const { get } = loadScripts(['js/store.js', 'js/utils/audio.js'], { localStorage: fakeLS });
    const Store = get('Store');
    const audio = get('audio');

    assert.equal(Store.getBestScore('games/jetpack-flappy.html'), 0);
    assert.deepEqual({ ...Store.recordBestScore('games/jetpack-flappy.html', 420) }, { best: 420, isNew: true });
    assert.deepEqual({ ...Store.recordBestScore('games/jetpack-flappy.html', 200) }, { best: 420, isNew: false });
    assert.equal(Store.getBestScore('games/jetpack-flappy.html'), 420);

    audio.setMasterVolume(0.8);
    audio.setMusicVolume(0.5);
    audio.setVoiceVolume(1.0);
    assert.ok(Math.abs(audio.getVoiceVolume() - 0.8) < 1e-6);
    assert.ok(Math.abs(audio._musicTargetGain() - (0.8 * 0.5 * 0.16)) < 1e-6);
});
