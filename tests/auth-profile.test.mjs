import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadScripts } from './helpers/load.mjs';

function loadAuth(cryptoOverride) {
    const store = new Map();
    const fakeLS = {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k)
    };
    const { get } = loadScripts(
        ['js/store.js', 'js/story-engine.js', 'js/engagement.js', 'js/sheets-backend.js', 'js/auth-profile.js'],
        {
            localStorage: fakeLS,
            crypto: cryptoOverride === undefined ? globalThis.crypto : cryptoOverride,
            TextEncoder: globalThis.TextEncoder
        }
    );
    return {
        AuthProfile: get('AuthProfile'),
        SheetsBackend: get('SheetsBackend'),
        Store: get('Store'),
        StoryEngine: get('StoryEngine'),
        fakeLS
    };
}

test('hashPassword uses PBKDF2-SHA-256 (100k iterations) with random 16-byte salt and refuses missing Web Crypto', async () => {
    const { AuthProfile } = loadAuth();
    assert.equal(AuthProfile.PBKDF2_ITERATIONS, 100000);

    const r1 = await AuthProfile.hashPassword('sanket', '1234');
    const r2 = await AuthProfile.hashPassword('sanket', '1234');
    const r3 = await AuthProfile.hashPassword('sanket', '1234', r1.salt);

    assert.match(r1.salt, /^[a-f0-9]{32}$/);
    assert.match(r1.hash, /^[a-f0-9]{64}$/);
    assert.notEqual(r1.salt, r2.salt);
    assert.notEqual(r1.hash, r2.hash);
    assert.equal(r1.hash, r3.hash);
    assert.ok(!r1.hash.includes('1234'));

    // Without crypto.subtle (non-HTTPS), signUp must refuse rather than fall back to a weak hash
    const { AuthProfile: NoCryptoAuth, fakeLS } = loadAuth(null);
    const blocked = await NoCryptoAuth.signUp({ username: 'sanket', password: 'password123' }, fakeLS);
    assert.equal(blocked.ok, false);
    assert.match(blocked.error, /Web Crypto/i);
});

test('Local Sign Up, duplicate guard, PBKDF2 login, legacy SHA-256 migration, Profile edit, and Sign Out work', async () => {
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

    const stored = JSON.parse(fakeLS.getItem('fitarcade.localAccounts'));
    assert.match(stored.sanket_fit.passSalt, /^[a-f0-9]{32}$/);
    assert.equal(stored.sanket_fit.passAlgo, 'pbkdf2-sha256-100000');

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

    // Legacy single-round SHA-256 account migrates automatically to PBKDF2 on valid login
    AuthProfile.signOut(fakeLS);
    const legacyBuf = await globalThis.crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode('fitarcade-v1:olduser:oldpass')
    );
    const legacyHex = Array.from(new Uint8Array(legacyBuf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    const accs = JSON.parse(fakeLS.getItem('fitarcade.localAccounts'));
    accs.olduser = { playerId: 'FA-OLD1', username: 'olduser', passHash: legacyHex, nickname: 'Old' };
    fakeLS.setItem('fitarcade.localAccounts', JSON.stringify(accs));

    const mig = await AuthProfile.logIn('olduser', 'oldpass', fakeLS);
    assert.equal(mig.ok, true);
    const afterMig = JSON.parse(fakeLS.getItem('fitarcade.localAccounts')).olduser;
    assert.match(afterMig.passSalt, /^[a-f0-9]{32}$/);
    assert.equal(afterMig.passAlgo, 'pbkdf2-sha256-100000');
    assert.notEqual(afterMig.passHash, legacyHex);
});

test('Google Sheets Sign Up and PBKDF2 Log In sync remote profile, Story stars, Achievements & HighScores', async () => {
    const { AuthProfile, SheetsBackend, Store, StoryEngine, fakeLS } = loadAuth();
    SheetsBackend.saveConfig({ endpointUrl: 'https://script.google.com/macros/s/TEST/exec' }, fakeLS);

    const posted = [];
    let savedSalt = '';
    let savedHash = '';
    SheetsBackend._fetchImpl = async (_url, init) => {
        const body = JSON.parse(init.body);
        posted.push(body);
        if (body.action === 'signup') {
            savedSalt = body.passSalt;
            savedHash = body.passHash;
            return { json: async () => ({ ok: true, result: { profile: { playerId: 'FA-CLOUD1', username: body.username } } }) };
        }
        if (body.action === 'login_salt') {
            return { json: async () => ({ ok: true, result: { found: true, passSalt: savedSalt } }) };
        }
        if (body.action === 'login') {
            assert.equal(body.passHash, savedHash);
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
    assert.match(posted[0].passSalt, /^[a-f0-9]{32}$/);
    assert.match(posted[0].passHash, /^[a-f0-9]{64}$/);

    AuthProfile.signOut(fakeLS);
    const l = await AuthProfile.logIn('sanket', 'mypin99', fakeLS);
    assert.equal(l.ok, true);
    assert.equal(l.session.nickname, 'Sanket Cloud');
    assert.equal(Store.getProgress().xp, 1800);
    assert.equal(Store.getBestScore('games/mainframe-boss.html'), 1350);
    assert.equal(StoryEngine.loadProgress(fakeLS).unlocked, 7);
    const gas = fs.readFileSync('tools/google-apps-script/Code.gs', 'utf8');
    assert.ok(gas.includes('function _signupPlayer') && gas.includes('function _getLoginSalt') && gas.includes("'passSalt'"));
});

test('all AuthProfile AVATARS point to existing portrait images on disk', () => {
    const { AuthProfile } = loadAuth();
    assert.ok(AuthProfile.AVATARS.length >= 6);
    for (const av of AuthProfile.AVATARS) {
        assert.ok(fs.existsSync(av.img), `Missing avatar image: ${av.img}`);
        assert.match(av.img, /\.jpg$/i, `Avatar ${av.id} should be a crisp portrait JPEG`);
    }
});

test('Open Research opt-in requires informed consent, auto-assigns PUB-xxxx ID, enables telemetry, and supports withdrawal', async () => {
    const { AuthProfile, SheetsBackend, fakeLS } = loadAuth();

    // Opting in without consent checkbox is rejected
    const blocked = await AuthProfile.signUp({
        username: 'public_vol',
        password: 'pass1234',
        researchOptIn: true,
        consentAccepted: false
    }, fakeLS);
    assert.equal(blocked.ok, false);
    assert.match(blocked.error, /consent/i);

    // Opting in with consent auto-assigns PUB-XXXXXX, records ISO timestamp, and enables telemetry
    const joined = await AuthProfile.signUp({
        username: 'public_vol',
        password: 'pass1234',
        nickname: 'Aarav',
        researchOptIn: true,
        consentAccepted: true
    }, fakeLS);
    assert.equal(joined.ok, true);
    assert.match(joined.session.participantId, /^PUB-[A-Z0-9]{6}$/);
    assert.ok(joined.session.consentAcceptedAt);
    assert.equal(AuthProfile.isOpenResearchId(joined.session.participantId), true);
    assert.equal(AuthProfile.isStudyAId(joined.session.participantId), false);
    assert.equal(SheetsBackend.loadConfig(fakeLS).logTelemetry, true);

    // Voluntary withdrawal disables telemetry and clears consent + auto PUB ID
    const withdrew = await AuthProfile.updateProfile({ researchOptIn: false }, fakeLS);
    assert.equal(withdrew.ok, true);
    assert.equal(withdrew.session.participantId, '');
    assert.equal(withdrew.session.consentAcceptedAt, '');
    assert.equal(SheetsBackend.loadConfig(fakeLS).logTelemetry, false);
});
