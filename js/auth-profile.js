/**
 * AuthProfile — Salted SHA-256 Sign Up, Log In & Personalized Player Profile
 * powered by Google Sheets (Apps Script `signup` / `login` / `sync_profile`),
 * with graceful local-device account vault fallback when Sheets is not connected yet.
 */
(function (root) {
    const SESSION_KEY = 'fitarcade.authSession';
    const LOCAL_ACCOUNTS_KEY = 'fitarcade.localAccounts';

    const AVATARS = [
        { id: 'nova_arcane', label: 'Arcane Nova',   img: 'assets/story/cinematic/portrait_nova_arcane.jpg' },
        { id: 'vex9_core',   label: 'VEX-9 Core',    img: 'assets/story/cinematic/portrait_vex9_arcane.jpg' },
        { id: 'nova_flap',   label: 'Sky Pilot',     img: 'assets/coach/moves/arm_flap.gif' },
        { id: 'nova_punch',  label: 'Cyber Brawler', img: 'assets/coach/moves/uppercut.gif' },
        { id: 'nova_shield', label: 'Aegis Guard',   img: 'assets/coach/moves/guard.gif' },
        { id: 'nova_zen',    label: 'Zen Master',    img: 'assets/coach/moves/aum_breath.gif' }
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

    function getAvatarSpec(id) {
        return AVATARS.find((a) => a.id === id) || AVATARS[0];
    }

    async function hashPassword(username, password) {
        const uname = cleanUsername(username);
        const raw = `fitarcade-v1:${uname}:${String(password || '')}`;
        const subtle = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null;
        if (subtle) {
            const bytes = new TextEncoder().encode(raw);
            const buf = await subtle.digest('SHA-256', bytes);
            return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
        }
        // Pure-JS fallback (only for non-HTTPS file:// contexts lacking crypto.subtle)
        let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
        for (let i = 0; i < raw.length; i++) {
            const ch = raw.charCodeAt(i);
            h1 = Math.imul(h1 ^ ch, 2654435761);
            h2 = Math.imul(h2 ^ ch, 1597334677);
        }
        const hex = ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).repeat(4);
        return hex.slice(0, 64);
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
        cleanUsername,
        getAvatarSpec,
        hashPassword,
        getSession,

        async signUp(fields, storage) {
            const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
            const uname = cleanUsername(fields && fields.username);
            const password = String((fields && fields.password) || '');
            if (uname.length < 3) return { ok: false, error: 'Username must be at least 3 characters (letters, numbers, _).' };
            if (password.length < 4) return { ok: false, error: 'Password / PIN must be at least 4 characters.' };

            const passHash = await hashPassword(uname, password);
            const nickname = String((fields && fields.nickname) || uname).trim().slice(0, 32) || uname;
            const avatar = getAvatarSpec(fields && fields.avatar).id;
            const goal = GOALS.includes(fields && fields.goal) ? fields.goal : GOALS[0];
            const participantId = String((fields && fields.participantId) || '').trim().slice(0, 48);

            const baseCfg = (typeof SheetsBackend !== 'undefined') ? SheetsBackend.loadConfig(ls) : { playerId: 'FA-' + Math.random().toString(36).slice(2, 8).toUpperCase() };
            const localProf = (typeof SheetsBackend !== 'undefined') ? SheetsBackend.collectLocalProfile(baseCfg) : {};
            const payload = Object.assign({}, localProf, {
                action: 'signup',
                playerId: baseCfg.playerId,
                username: uname,
                passHash,
                nickname,
                avatar,
                goal,
                participantId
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
                    nickname,
                    avatar,
                    goal,
                    participantId,
                    createdAt: new Date().toISOString()
                };
                saveLocalAccounts(accounts, ls);
            }

            const session = { signedIn: true, playerId: payload.playerId, username: uname, nickname, avatar, goal, participantId, mode };
            saveSession(session, ls);
            if (typeof SheetsBackend !== 'undefined') {
                SheetsBackend.saveConfig({ playerId: session.playerId, nickname, participantId }, ls);
            }
            return { ok: true, session };
        },

        async logIn(username, password, storage) {
            const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
            const uname = cleanUsername(username);
            if (uname.length < 3 || !password) return { ok: false, error: 'Enter your username and password/PIN.' };
            const passHash = await hashPassword(uname, password);

            if (typeof SheetsBackend !== 'undefined' && SheetsBackend.isConfigured(ls)) {
                try {
                    const r = await SheetsBackend._postPayload({ action: 'login', username: uname, passHash }, ls);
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
                        mode: 'sheets'
                    };
                    saveSession(session, ls);
                    SheetsBackend.saveConfig({ playerId: session.playerId, nickname: session.nickname, participantId: session.participantId }, ls);
                    applyRemoteData(remote, ls);
                    return { ok: true, session, remote };
                } catch (err) {
                    return { ok: false, error: err && err.message ? err.message : 'Login failed.' };
                }
            }

            const accounts = loadLocalAccounts(ls);
            const acc = accounts[uname];
            if (!acc) return { ok: false, error: `No local account found for @${uname}. Create an account or connect Google Sheets in Settings.` };
            if (acc.passHash !== passHash) return { ok: false, error: `Incorrect password for @${uname}.` };

            const session = {
                signedIn: true,
                playerId: acc.playerId,
                username: uname,
                nickname: acc.nickname || uname,
                avatar: getAvatarSpec(acc.avatar).id,
                goal: acc.goal || GOALS[0],
                participantId: acc.participantId || '',
                mode: 'local'
            };
            saveSession(session, ls);
            if (typeof SheetsBackend !== 'undefined') {
                SheetsBackend.saveConfig({ playerId: session.playerId, nickname: session.nickname, participantId: session.participantId }, ls);
            }
            return { ok: true, session };
        },

        async updateProfile(patch, storage) {
            const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
            const cur = getSession(ls);
            if (!cur) return { ok: false, error: 'Not signed in.' };
            const next = Object.assign({}, cur, {
                nickname: String(patch.nickname || cur.nickname).trim().slice(0, 32) || cur.username,
                avatar: getAvatarSpec(patch.avatar || cur.avatar).id,
                goal: GOALS.includes(patch.goal) ? patch.goal : cur.goal,
                participantId: String(patch.participantId !== undefined ? patch.participantId : cur.participantId).trim().slice(0, 48)
            });
            saveSession(next, ls);

            const accounts = loadLocalAccounts(ls);
            if (accounts[next.username]) {
                accounts[next.username] = Object.assign(accounts[next.username], {
                    nickname: next.nickname, avatar: next.avatar, goal: next.goal, participantId: next.participantId
                });
                saveLocalAccounts(accounts, ls);
            }

            if (typeof SheetsBackend !== 'undefined') {
                SheetsBackend.saveConfig({ playerId: next.playerId, nickname: next.nickname, participantId: next.participantId }, ls);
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
