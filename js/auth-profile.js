/**
 * AuthProfile — Web Crypto PBKDF2-SHA-256 Sign Up, Log In & Personalized Player Profile
 * powered by Google Sheets (Apps Script `signup` / `login_salt` / `login` / `sync_profile`),
 * with graceful local-device account vault fallback when Sheets is not connected yet.
 */
(function (root) {
    const SESSION_KEY = 'fitarcade.authSession';
    const LOCAL_ACCOUNTS_KEY = 'fitarcade.localAccounts';
    const PBKDF2_ITERATIONS = 100000;
    const PBKDF2_ALGO = 'pbkdf2-sha256-100000';
    const SALT_BYTES = 16;

    const AVATARS = [
        { id: 'nova_arcane', label: 'Arcane Nova',   img: 'assets/story/cinematic/portrait_nova_arcane.jpg' },
        { id: 'nova_flap',   label: 'Sky Pilot',     img: 'assets/avatars/nova_sky_pilot.jpg' },
        { id: 'nova_punch',  label: 'Cyber Brawler', img: 'assets/avatars/nova_cyber_brawler.jpg' },
        { id: 'nova_shield', label: 'Aegis Guard',   img: 'assets/avatars/nova_aegis_guard.jpg' },
        { id: 'nova_zen',    label: 'Zen Master',    img: 'assets/avatars/nova_zen_master.jpg' },
        { id: 'vex9_core',   label: 'VEX-9 Core',    img: 'assets/story/cinematic/portrait_vex9_arcane.jpg' }
    ];

    const GOALS = [
        'Full-Body Fitness',
        'Fat Burn & HIIT',
        'Strength & Tone',
        'Stress Relief & Breath',
        'Research / Lab Study'
    ];

    function cleanUsername(u) {
        return String(u || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);
    }

    function generateOpenParticipantId() {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let id = 'PUB-';
        for (let i = 0; i < 6; i++) id += chars[Math.floor(Math.random() * chars.length)];
        return id;
    }

    function isOpenResearchId(pid) {
        return /^PUB-/i.test(String(pid || '').trim());
    }

    function isStudyAId(pid) {
        const s = String(pid || '').trim();
        return !!s && !isOpenResearchId(s);
    }

    function getAvatarSpec(id) {
        return AVATARS.find((a) => a.id === id) || AVATARS[0];
    }

    function bytesToHex(bytes) {
        return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
    }

    function hexToBytes(hex) {
        const clean = String(hex || '').trim().toLowerCase();
        if (!/^[a-f0-9]+$/.test(clean) || clean.length % 2 !== 0) {
            throw new Error('Invalid hex salt.');
        }
        const out = new Uint8Array(clean.length / 2);
        for (let i = 0; i < out.length; i++) {
            out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
        }
        return out;
    }

    function _requireWebCrypto() {
        const c = (typeof crypto !== 'undefined') ? crypto : null;
        if (!c || !c.subtle || typeof c.getRandomValues !== 'function') {
            throw new Error('Secure credential hashing requires HTTPS or localhost (Web Crypto API unavailable).');
        }
        return c;
    }

    function generateSalt() {
        const c = _requireWebCrypto();
        const bytes = new Uint8Array(SALT_BYTES);
        c.getRandomValues(bytes);
        return bytesToHex(bytes);
    }

    async function hashPassword(username, password, saltHex) {
        const c = _requireWebCrypto();
        const salt = saltHex ? String(saltHex).trim().toLowerCase() : generateSalt();
        const saltBytes = hexToBytes(salt);
        const enc = new TextEncoder();
        const keyMat = await c.subtle.importKey(
            'raw',
            enc.encode(String(password || '')),
            { name: 'PBKDF2' },
            false,
            ['deriveBits']
        );
        const bits = await c.subtle.deriveBits(
            { name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations: PBKDF2_ITERATIONS },
            keyMat,
            256
        );
        return { hash: bytesToHex(new Uint8Array(bits)), salt, algo: PBKDF2_ALGO };
    }

    // Legacy single-round SHA-256 verifier used ONLY to migrate pre-v2.0 accounts on next login.
    async function _legacyHashPassword(username, password) {
        const c = _requireWebCrypto();
        const uname = cleanUsername(username);
        const raw = `fitarcade-v1:${uname}:${String(password || '')}`;
        const buf = await c.subtle.digest('SHA-256', new TextEncoder().encode(raw));
        return bytesToHex(new Uint8Array(buf));
    }

    function getSession(storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        if (!ls) return null;
        try {
            const s = JSON.parse(ls.getItem(SESSION_KEY) || 'null');
            return (s && s.signedIn && s.username) ? s : null;
        } catch (_) {
            return null;
        }
    }

    function saveSession(session, storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        try {
            if (!ls) return;
            if (session) ls.setItem(SESSION_KEY, JSON.stringify(session));
            else ls.removeItem(SESSION_KEY);
        } catch (_) {}
    }

    function loadLocalAccounts(storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        if (!ls) return {};
        try { return JSON.parse(ls.getItem(LOCAL_ACCOUNTS_KEY) || '{}') || {}; } catch (_) { return {}; }
    }

    function saveLocalAccounts(map, storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        try { if (ls) ls.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(map)); } catch (_) {}
    }

    function applyRemoteData(remote, storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        if (!remote) return;
        const rp = remote.profile;
        if (rp) {
            if (typeof Store !== 'undefined') {
                const loc = Store.getProgress();
                loc.xp = Math.max(loc.xp || 0, Number(rp.xp) || 0);
                loc.level = Math.max(loc.level || 1, Number(rp.level) || 1);
                loc.streak = Math.max(loc.streak || 0, Number(rp.streak) || 0);
                Store.saveProgress(loc);
            }
            if (typeof StoryEngine !== 'undefined') {
                const locS = StoryEngine.loadProgress(ls);
                let remoteStars = {};
                try { remoteStars = JSON.parse(rp.storyStarsJson || '{}') || {}; } catch (_) {}
                const mergedStars = Object.assign({}, locS.stars || {});
                for (const [k, v] of Object.entries(remoteStars)) {
                    mergedStars[k] = Math.max(Number(mergedStars[k]) || 0, Number(v) || 0);
                }
                StoryEngine.saveProgress({
                    unlocked: Math.max(locS.unlocked || 0, Number(rp.storyUnlocked) || 0),
                    completed: !!(locS.completed || rp.storyCompleted),
                    completedChapters: locS.completedChapters || [],
                    stars: mergedStars
                }, ls);
            }
            if (rp.achievementsJson && ls) {
                try {
                    const remoteAch = JSON.parse(rp.achievementsJson || '{}') || {};
                    const locAch = JSON.parse(ls.getItem('fitarcade.achievements') || '{}') || {};
                    ls.setItem('fitarcade.achievements', JSON.stringify(Object.assign({}, remoteAch, locAch)));
                } catch (_) {}
            }
            if (ls && (rp.age || rp.restHR || rp.fitnessLevel)) {
                try {
                    const bio = JSON.parse(ls.getItem('fitarcade.profile') || '{}') || {};
                    if (rp.age) bio.age = Number(rp.age);
                    if (rp.restHR) bio.restHR = Number(rp.restHR);
                    if (rp.fitnessLevel) bio.fitness = rp.fitnessLevel;
                    ls.setItem('fitarcade.profile', JSON.stringify(bio));
                } catch (_) {}
            }
        }
        if (remote.bestScores && typeof Store !== 'undefined') {
            for (const [file, sc] of Object.entries(remote.bestScores)) {
                Store.recordBestScore(file, sc);
            }
        }
    }

    const AuthProfile = {
        AVATARS,
        GOALS,
        PBKDF2_ITERATIONS,
        PBKDF2_ALGO,
        cleanUsername,
        generateOpenParticipantId,
        isOpenResearchId,
        isStudyAId,
        getAvatarSpec,
        generateSalt,
        hashPassword,
        getSession,

        async signUp(fields, storage) {
            const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
            const uname = cleanUsername(fields && fields.username);
            const password = String((fields && fields.password) || '');
            if (uname.length < 3) return { ok: false, error: 'Username must be at least 3 characters (letters, numbers, _).' };
            if (password.length < 4) return { ok: false, error: 'Password / PIN must be at least 4 characters.' };

            const researchOptIn = !!(fields && fields.researchOptIn);
            const consentAccepted = !!(fields && fields.consentAccepted);
            if (researchOptIn && !consentAccepted) {
                return { ok: false, error: 'Please confirm the informed consent & 18+ checkbox to join Open Research.' };
            }

            let derived;
            try {
                derived = await hashPassword(uname, password);
            } catch (err) {
                return { ok: false, error: err && err.message ? err.message : 'Web Crypto unavailable.' };
            }
            const passHash = derived.hash;
            const passSalt = derived.salt;
            const nickname = String((fields && fields.nickname) || uname).trim().slice(0, 32) || uname;
            const avatar = getAvatarSpec(fields && fields.avatar).id;
            const goal = GOALS.includes(fields && fields.goal) ? fields.goal : GOALS[0];
            let participantId = String((fields && fields.participantId) || '').trim().slice(0, 48);
            if (researchOptIn && !participantId) {
                participantId = generateOpenParticipantId();
            }
            const consentAcceptedAt = (researchOptIn || consentAccepted) ? new Date().toISOString() : '';

            const baseCfg = (typeof SheetsBackend !== 'undefined') ? SheetsBackend.loadConfig(ls) : { playerId: 'FA-' + Math.random().toString(36).slice(2, 8).toUpperCase() };
            const localProf = (typeof SheetsBackend !== 'undefined') ? SheetsBackend.collectLocalProfile(baseCfg) : {};
            const payload = Object.assign({}, localProf, {
                action: 'signup',
                playerId: baseCfg.playerId,
                username: uname,
                passHash,
                passSalt,
                nickname,
                avatar,
                goal,
                participantId,
                consentAcceptedAt
            });

            let mode = 'local';
            if (typeof SheetsBackend !== 'undefined' && SheetsBackend.isConfigured(ls)) {
                try {
                    const r = await SheetsBackend._postPayload(payload, ls);
                    if (r.ok && r.data && r.data.result && r.data.result.profile) {
                        payload.playerId = r.data.result.profile.playerId || payload.playerId;
                    }
                    mode = 'sheets';
                } catch (err) {
                    return { ok: false, error: err && err.message ? err.message : 'Sign up failed on Google Sheets.' };
                }
            } else {
                const accounts = loadLocalAccounts(ls);
                if (accounts[uname]) return { ok: false, error: `Username "@${uname}" already exists on this device.` };
                accounts[uname] = {
                    playerId: payload.playerId,
                    username: uname,
                    passHash,
                    passSalt,
                    passAlgo: PBKDF2_ALGO,
                    nickname,
                    avatar,
                    goal,
                    participantId,
                    consentAcceptedAt,
                    createdAt: new Date().toISOString()
                };
                saveLocalAccounts(accounts, ls);
            }

            const session = {
                signedIn: true,
                playerId: payload.playerId,
                username: uname,
                nickname,
                avatar,
                goal,
                participantId,
                consentAcceptedAt,
                mode
            };
            saveSession(session, ls);
            if (typeof SheetsBackend !== 'undefined') {
                const cfgPatch = { playerId: session.playerId, nickname, participantId };
                if (researchOptIn) cfgPatch.logTelemetry = true;
                SheetsBackend.saveConfig(cfgPatch, ls);
            }
            return { ok: true, session };
        },

        async logIn(username, password, storage) {
            const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
            const uname = cleanUsername(username);
            if (uname.length < 3 || !password) return { ok: false, error: 'Enter your username and password/PIN.' };

            try { _requireWebCrypto(); } catch (err) {
                return { ok: false, error: err && err.message ? err.message : 'Web Crypto unavailable.' };
            }

            if (typeof SheetsBackend !== 'undefined' && SheetsBackend.isConfigured(ls)) {
                try {
                    const saltRes = await SheetsBackend._postPayload({ action: 'login_salt', username: uname }, ls);
                    const saltInfo = saltRes && saltRes.data && saltRes.data.result;
                    const remoteSalt = (saltInfo && saltInfo.passSalt) ? String(saltInfo.passSalt).trim().toLowerCase() : '';
                    const loginReq = { action: 'login', username: uname };
                    if (remoteSalt) {
                        const d = await hashPassword(uname, password, remoteSalt);
                        loginReq.passHash = d.hash;
                    } else {
                        // Legacy Sheets account without random salt: verify legacy SHA-256 and upgrade in one round-trip.
                        loginReq.passHash = await _legacyHashPassword(uname, password);
                        const upgraded = await hashPassword(uname, password);
                        loginReq.newPassHash = upgraded.hash;
                        loginReq.newPassSalt = upgraded.salt;
                    }
                    const r = await SheetsBackend._postPayload(loginReq, ls);
                    const remote = r.data && r.data.result;
                    if (!remote || !remote.profile) return { ok: false, error: 'Invalid login response from Google Sheets.' };
                    const rp = remote.profile;
                    const session = {
                        signedIn: true,
                        playerId: rp.playerId,
                        username: uname,
                        nickname: rp.nickname || uname,
                        avatar: getAvatarSpec(rp.avatar).id,
                        goal: rp.goal || GOALS[0],
                        participantId: rp.participantId || '',
                        consentAcceptedAt: rp.consentAcceptedAt || '',
                        mode: 'sheets'
                    };
                    saveSession(session, ls);
                    const cfgSync = { playerId: session.playerId, nickname: session.nickname, participantId: session.participantId };
                    if (session.consentAcceptedAt) cfgSync.logTelemetry = true;
                    SheetsBackend.saveConfig(cfgSync, ls);
                    applyRemoteData(remote, ls);
                    return { ok: true, session, remote };
                } catch (err) {
                    return { ok: false, error: err && err.message ? err.message : 'Login failed.' };
                }
            }

            const accounts = loadLocalAccounts(ls);
            const acc = accounts[uname];
            if (!acc) return { ok: false, error: `No local account found for @${uname}. Create an account or connect Google Sheets in Settings.` };

            let verified = false;
            if (acc.passSalt && acc.passAlgo === PBKDF2_ALGO) {
                const d = await hashPassword(uname, password, acc.passSalt);
                verified = (acc.passHash === d.hash);
            } else {
                // Legacy local account migration on valid password
                const leg = await _legacyHashPassword(uname, password);
                if (acc.passHash === leg) {
                    verified = true;
                    const upgraded = await hashPassword(uname, password);
                    acc.passHash = upgraded.hash;
                    acc.passSalt = upgraded.salt;
                    acc.passAlgo = PBKDF2_ALGO;
                    accounts[uname] = acc;
                    saveLocalAccounts(accounts, ls);
                }
            }
            if (!verified) return { ok: false, error: `Incorrect password for @${uname}.` };

            const session = {
                signedIn: true,
                playerId: acc.playerId,
                username: uname,
                nickname: acc.nickname || uname,
                avatar: getAvatarSpec(acc.avatar).id,
                goal: acc.goal || GOALS[0],
                participantId: acc.participantId || '',
                consentAcceptedAt: acc.consentAcceptedAt || '',
                mode: 'local'
            };
            saveSession(session, ls);
            if (typeof SheetsBackend !== 'undefined') {
                const cfgSync = { playerId: session.playerId, nickname: session.nickname, participantId: session.participantId };
                if (session.consentAcceptedAt) cfgSync.logTelemetry = true;
                SheetsBackend.saveConfig(cfgSync, ls);
            }
            return { ok: true, session };
        },

        async updateProfile(patch, storage) {
            const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
            const cur = getSession(ls);
            if (!cur) return { ok: false, error: 'Not signed in.' };

            let participantId = String(patch.participantId !== undefined ? patch.participantId : cur.participantId).trim().slice(0, 48);
            let consentAcceptedAt = cur.consentAcceptedAt || '';
            let logTelemetryPatch;

            if (patch.researchOptIn === true) {
                if (!patch.consentAccepted && !consentAcceptedAt) {
                    return { ok: false, error: 'Please confirm the informed consent & 18+ checkbox to join Open Research.' };
                }
                if (!participantId) participantId = generateOpenParticipantId();
                if (!consentAcceptedAt) consentAcceptedAt = new Date().toISOString();
                logTelemetryPatch = true;
            } else if (patch.researchOptIn === false) {
                consentAcceptedAt = '';
                if (isOpenResearchId(participantId) && (patch.participantId === undefined || patch.participantId === cur.participantId)) {
                    participantId = '';
                }
                logTelemetryPatch = false;
            }

            const next = Object.assign({}, cur, {
                nickname: String(patch.nickname || cur.nickname).trim().slice(0, 32) || cur.username,
                avatar: getAvatarSpec(patch.avatar || cur.avatar).id,
                goal: GOALS.includes(patch.goal) ? patch.goal : cur.goal,
                participantId,
                consentAcceptedAt
            });
            saveSession(next, ls);

            const accounts = loadLocalAccounts(ls);
            if (accounts[next.username]) {
                accounts[next.username] = Object.assign(accounts[next.username], {
                    nickname: next.nickname,
                    avatar: next.avatar,
                    goal: next.goal,
                    participantId: next.participantId,
                    consentAcceptedAt: next.consentAcceptedAt
                });
                saveLocalAccounts(accounts, ls);
            }

            if (typeof SheetsBackend !== 'undefined') {
                const cfgPatch = { playerId: next.playerId, nickname: next.nickname, participantId: next.participantId };
                if (typeof logTelemetryPatch === 'boolean') cfgPatch.logTelemetry = logTelemetryPatch;
                SheetsBackend.saveConfig(cfgPatch, ls);
                if (SheetsBackend.isConfigured(ls)) {
                    try { await SheetsBackend.syncNow(ls); } catch (_) {}
                }
            }
            return { ok: true, session: next };
        },

        signOut(storage) {
            const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
            saveSession(null, ls);
            return { ok: true };
        }
    };

    root.AuthProfile = AuthProfile;
    if (typeof module !== 'undefined' && module.exports) module.exports = AuthProfile;
})(typeof window !== 'undefined' ? window : globalThis);
