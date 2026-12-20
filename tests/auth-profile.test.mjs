import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadScripts } from './helpers/load.mjs';

function loadAuth() {
    const store = new Map();
    const fakeLS = {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k)
    };
    const { get } = loadScripts(
        ['js/store.js', 'js/story-engine.js', 'js/engagement.js', 'js/sheets-backend.js', 'js/auth-profile.js'],
        { localStorage: fakeLS, crypto: globalThis.crypto, TextEncoder: globalThis.TextEncoder }
    );
    return {
        AuthProfile: get('AuthProfile'),
        SheetsBackend: get('SheetsBackend'),
        Store: get('Store'),
        StoryEngine: get('StoryEngine'),
        fakeLS
    };
}

test('hashPassword produces deterministic 64-char salted SHA-256 hex digest differing per username', async () => {
    const { AuthProfile } = loadAuth();
    const h1 = await AuthProfile.hashPassword('sanket', '1234');
    const h2 = await AuthProfile.hashPassword('SANKET', '1234');
    const h3 = await AuthProfile.hashPassword('other_user', '1234');
    assert.match(h1, /^[a-f0-9]{64}$/);
    assert.equal(h1, h2);
    assert.notEqual(h1, h3);
    assert.ok(!h1.includes('1234'));
});

test('Local Sign Up, duplicate username guard, wrong password rejection, Profile edit, and Sign Out work', async () => {
    const { AuthProfile, fakeLS } = loadAuth();
    const up = await AuthProfile.signUp({
        username: 'sanket_fit',
        nickname: 'Sanket',
        password: 'pass1234',
        avatar: 'nova_punch',
        goal: 'Fat Burn & HIIT',
        participantId: 'P04'
    }, fakeLS);
    assert.equal(up.ok, true);
    assert.equal(up.session.username, 'sanket_fit');
    assert.equal(up.session.mode, 'local');

    // Duplicate username rejected
    const dup = await AuthProfile.signUp({ username: 'sanket_fit', password: 'abcd' }, fakeLS);
    assert.equal(dup.ok, false);

    // Edit profile
    const ed = await AuthProfile.updateProfile({ nickname: 'Sanket Pro', avatar: 'nova_zen' }, fakeLS);
    assert.equal(ed.ok, true);
    assert.equal(AuthProfile.getSession(fakeLS).nickname, 'Sanket Pro');

    // Sign out -> wrong password rejected -> right password logs back in
    AuthProfile.signOut(fakeLS);
    assert.equal(AuthProfile.getSession(fakeLS), null);

    const bad = await AuthProfile.logIn('sanket_fit', 'wrongpass', fakeLS);
    assert.equal(bad.ok, false);

    const good = await AuthProfile.logIn('sanket_fit', 'pass1234', fakeLS);
    assert.equal(good.ok, true);
    assert.equal(good.session.nickname, 'Sanket Pro');
    assert.equal(good.session.avatar, 'nova_zen');
});

test('Google Sheets Sign Up and Log In sync remote profile, Story stars, Achievements & HighScores', async () => {
    const { AuthProfile, SheetsBackend, Store, StoryEngine, fakeLS } = loadAuth();
    SheetsBackend.saveConfig({ endpointUrl: 'https://script.google.com/macros/s/TEST/exec' }, fakeLS);

    const posted = [];
    SheetsBackend._fetchImpl = async (_url, init) => {
        const body = JSON.parse(init.body);
        posted.push(body);
        if (body.action === 'signup') {
            return { json: async () => ({ ok: true, result: { profile: { playerId: 'FA-CLOUD1', username: body.username } } }) };
        }
        if (body.action === 'login') {
            return {
                json: async () => ({
                    ok: true,
                    result: {
                        profile: {
                            playerId: 'FA-CLOUD1', username: 'sanket', nickname: 'Sanket Cloud',
                            avatar: 'nova_arcane', goal: 'Full-Body Fitness', participantId: 'P09',
                            xp: 1800, level: 4, streak: 6, storyUnlocked: 7, storyCompleted: false,
                            storyStarsJson: '{"0":3,"1":3}', achievementsJson: '{"first_sweat":"2026-12-20T00:00:00Z"}'
                        },
                        bestScores: { 'games/mainframe-boss.html': 1350 }
                    }
                })
            };
        }
        return { json: async () => ({ ok: true }) };
    };

    const s = await AuthProfile.signUp({ username: 'sanket', password: 'mypin99', nickname: 'Sanket' }, fakeLS);
    assert.equal(s.ok, true);
    assert.equal(s.session.mode, 'sheets');
    assert.equal(posted[0].action, 'signup');
    assert.match(posted[0].passHash, /^[a-f0-9]{64}$/);

    AuthProfile.signOut(fakeLS);
    const l = await AuthProfile.logIn('sanket', 'mypin99', fakeLS);
    assert.equal(l.ok, true);
    assert.equal(l.session.nickname, 'Sanket Cloud');
    assert.equal(Store.getProgress().xp, 1800);
    assert.equal(Store.getBestScore('games/mainframe-boss.html'), 1350);
    assert.equal(StoryEngine.loadProgress(fakeLS).unlocked, 7);
    assert.ok(fs.readFileSync('tools/google-apps-script/Code.gs', 'utf8').includes('function _signupPlayer'));
});
