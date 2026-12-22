import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadScripts } from './helpers/load.mjs';

function loadSheets() {
    const store = new Map();
    const fakeLS = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
    const { get } = loadScripts(['js/store.js', 'js/story-engine.js', 'js/sheets-backend.js'], { localStorage: fakeLS });
    return {
        SheetsBackend: get('SheetsBackend'),
        Store: get('Store'),
        StoryEngine: get('StoryEngine'),
        fakeLS
    };
}

test('Google Apps Script backend template and docs exist on disk', () => {
    assert.ok(fs.existsSync('tools/google-apps-script/Code.gs'));
    assert.ok(fs.existsSync('docs/google-sheets-backend.md'));
    const code = fs.readFileSync('tools/google-apps-script/Code.gs', 'utf8');
    assert.ok(code.includes('function doGet('));
    assert.ok(code.includes('function doPost('));
    assert.ok(code.includes('ResearchTelemetry'));
    assert.ok(code.includes('HighScores'));
});

test('SheetsBackend persists config, generates stable playerId, and queues workouts when offline', async () => {
    const { SheetsBackend, fakeLS } = loadSheets();
    const cfg1 = SheetsBackend.loadConfig(fakeLS);
    assert.match(cfg1.playerId, /^FA-[A-Z0-9]{6}$/);
    assert.equal(SheetsBackend.isConfigured(fakeLS), false);

    SheetsBackend.saveConfig({
        endpointUrl: 'https://script.google.com/macros/s/TEST/exec',
        nickname: 'SANKET',
        participantId: 'P07',
        token: 'secret123'
    }, fakeLS);
    assert.equal(SheetsBackend.isConfigured(fakeLS), true);

    // Simulate network failure -> workout is safely queued in localStorage
    SheetsBackend._fetchImpl = async () => { throw new Error('offline'); };
    const res = await SheetsBackend.logWorkout({ program: 'STORY', elapsed: 120, reps: 45, score: 980, hrSum: 1300, hrCount: 10, hrPeak: 148 }, { mode: 'story', calories: 28 }, fakeLS);
    assert.equal(res.queued, true);
    assert.equal(SheetsBackend.loadQueue(fakeLS).length, 1);

    // Simulate network restored -> flushQueue sends batch and clears queue
    const sent = [];
    SheetsBackend._fetchImpl = async (url, init) => {
        sent.push({ url, body: JSON.parse(init.body) });
        return { json: async () => ({ ok: true, processed: 1 }) };
    };
    const flushed = await SheetsBackend.flushQueue(fakeLS);
    assert.equal(flushed.ok, true);
    assert.equal(flushed.flushed, 1);
    assert.equal(SheetsBackend.loadQueue(fakeLS).length, 0);
    assert.equal(sent[0].body.action, 'batch');
    assert.equal(sent[0].body.token, 'secret123');
});

test('SheetsBackend pullProfile merges remote XP, Story stars, and HighScores without downgrading', async () => {
    const { SheetsBackend, Store, StoryEngine, fakeLS } = loadSheets();
    SheetsBackend.saveConfig({ endpointUrl: 'https://script.google.com/macros/s/TEST/exec', playerId: 'FA-SYNC01' }, fakeLS);

    // Local has 200 XP and best 300 on jetpack
    Store.saveProgress({ xp: 200, level: 1, streak: 1 });
    Store.recordBestScore('games/jetpack-flappy.html', 300);

    SheetsBackend._fetchImpl = async () => ({
        json: async () => ({
            ok: true,
            data: {
                profile: {
                    playerId: 'FA-SYNC01', nickname: 'NOVA_ACE', participantId: 'P01',
                    xp: 1250, level: 3, streak: 4,
                    storyUnlocked: 5, storyCompleted: false, storyStarsJson: '{"0":3,"1":2}'
                },
                bestScores: {
                    'games/jetpack-flappy.html': 150, // lower than local 300 -> keep 300!
                    'games/street-brawler.html': 920  // higher than local 0 -> merge 920!
                }
            }
        })
    });

    const pull = await SheetsBackend.pullProfile('FA-SYNC01', fakeLS);
    assert.equal(pull.ok, true);
    assert.equal(Store.getProgress().xp, 1250);
    assert.equal(Store.getProgress().streak, 4);
    assert.equal(Store.getBestScore('games/jetpack-flappy.html'), 300);
    assert.equal(Store.getBestScore('games/street-brawler.html'), 920);
    assert.equal(StoryEngine.loadProgress(fakeLS).unlocked, 5);
    assert.equal(StoryEngine.loadProgress(fakeLS).stars['0'], 3);
});

test('SheetsBackend auto-connects live deployed hosts while keeping localhost/CI isolated', () => {
    const { SheetsBackend } = loadSheets();
    assert.match(SheetsBackend.DEFAULT_ENDPOINT_URL, /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/);
    assert.equal(SheetsBackend.resolveDefaultEndpoint('fitarcade.onlysanket.in'), SheetsBackend.DEFAULT_ENDPOINT_URL);
    assert.equal(SheetsBackend.resolveDefaultEndpoint('sanketsalvinitk.github.io'), SheetsBackend.DEFAULT_ENDPOINT_URL);
    assert.equal(SheetsBackend.resolveDefaultEndpoint('localhost'), '');
    assert.equal(SheetsBackend.resolveDefaultEndpoint('127.0.0.1'), '');
    assert.equal(SheetsBackend.resolveDefaultEndpoint(''), '');
});
