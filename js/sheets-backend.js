/**
 * SheetsBackend — zero-server Google Sheets backend client for FIT-ARCADE.
 *
 * Talks to a deployed Google Apps Script Web App (`tools/google-apps-script/Code.gs`)
 * via CORS-safe `text/plain;charset=utf-8` JSON POSTs and standard JSON GETs.
 *
 * Supports:
 *   A) Personal Workout Tracker + Global Arcade Leaderboard + Cross-Device Sync
 *   B) Research / Lab Participant Study Telemetry (pseudonymous Participant IDs)
 *   C) Offline retry queue in localStorage so flaky Wi-Fi never loses a session
 */
(function (root) {
    const CFG_KEY = 'fitarcade.sheetsConfig';
    const QUEUE_KEY = 'fitarcade.sheetsQueue';
    const MAX_QUEUE = 60;
    const DEFAULT_ENDPOINT_URL = 'https://script.google.com/macros/s/AKfycbxTbsaFiZAMGcQuTvqO_PSjxtkguwTgBzMy8gIDB81aUO0hZPTfmfcMVcxjMfCMFTID/exec';
    const LIVE_HOSTS = new Set(['fitarcade.onlysanket.in', 'sanketsalvinitk.github.io']);

    function resolveDefaultEndpoint(hostname) {
        const host = hostname !== undefined
            ? String(hostname || '').toLowerCase()
            : (typeof location !== 'undefined' && location && location.hostname
                ? String(location.hostname).toLowerCase()
                : '');
        return LIVE_HOSTS.has(host) ? DEFAULT_ENDPOINT_URL : '';
    }

    function randomPlayerId() {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let id = 'FA-';
        for (let i = 0; i < 6; i++) id += chars[Math.floor(Math.random() * chars.length)];
        return id;
    }

    function loadConfig(storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        const defaultUrl = resolveDefaultEndpoint();
        const defaults = {
            endpointUrl: defaultUrl,
            token: '',
            playerId: randomPlayerId(),
            nickname: 'NOVA_PLAYER',
            participantId: '',
            autoSync: true,
            logTelemetry: false,
            customCleared: false
        };
        if (!ls) return defaults;
        try {
            const raw = ls.getItem(CFG_KEY);
            if (!raw) {
                ls.setItem(CFG_KEY, JSON.stringify(defaults));
                return defaults;
            }
            const parsed = JSON.parse(raw);
            const merged = Object.assign(defaults, parsed, {
                playerId: (parsed && parsed.playerId) ? String(parsed.playerId).trim() : defaults.playerId
            });
            // Auto-upgrade blank endpointUrl on live deployed hosts unless the user explicitly cleared it
            if (!merged.endpointUrl && !merged.customCleared && defaultUrl) {
                merged.endpointUrl = defaultUrl;
            }
            return merged;
        } catch (_) {
            return defaults;
        }
    }

    function saveConfig(patch, storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        const cur = loadConfig(ls);
        const next = Object.assign({}, cur, patch || {});
        next.endpointUrl = String(next.endpointUrl || '').trim();
        if (patch && Object.prototype.hasOwnProperty.call(patch, 'endpointUrl')) {
            next.customCleared = next.endpointUrl === '';
        }
        next.token = String(next.token || '').trim();
        next.playerId = String(next.playerId || cur.playerId || randomPlayerId()).trim();
        next.nickname = String(next.nickname || 'NOVA_PLAYER').trim().slice(0, 32);
        next.participantId = String(next.participantId || '').trim().slice(0, 48);
        next.autoSync = next.autoSync !== false;
        next.logTelemetry = !!next.logTelemetry;
        try { if (ls) ls.setItem(CFG_KEY, JSON.stringify(next)); } catch (_) {}
        return next;
    }

    function loadQueue(storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        if (!ls) return [];
        try {
            const arr = JSON.parse(ls.getItem(QUEUE_KEY) || '[]');
            return Array.isArray(arr) ? arr : [];
        } catch (_) {
            return [];
        }
    }

    function saveQueue(arr, storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        const trimmed = Array.isArray(arr) ? arr.slice(-MAX_QUEUE) : [];
        try { if (ls) ls.setItem(QUEUE_KEY, JSON.stringify(trimmed)); } catch (_) {}
        return trimmed;
    }

    function enqueue(item, storage) {
        const q = loadQueue(storage);
        q.push(Object.assign({ queuedAt: new Date().toISOString() }, item));
        return saveQueue(q, storage);
    }

    function buildQueryUrl(baseUrl, params) {
        const sep = baseUrl.includes('?') ? '&' : '?';
        const qs = Object.entries(params)
            .filter(([, v]) => v !== undefined && v !== null && v !== '')
            .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
            .join('&');
        return qs ? `${baseUrl}${sep}${qs}` : baseUrl;
    }

    function collectLocalProfile(cfg) {
        const c = cfg || loadConfig();
        const prog = (typeof Store !== 'undefined' && Store.getProgress) ? Store.getProgress() : {};
        const story = (typeof StoryEngine !== 'undefined' && StoryEngine.loadProgress) ? StoryEngine.loadProgress() : {};
        const ach = (typeof Engagement !== 'undefined' && Engagement.loadAchievements) ? Engagement.loadAchievements() : {};
        const auth = (typeof AuthProfile !== 'undefined' && AuthProfile.getSession) ? AuthProfile.getSession() : null;
        let bio = {};
        try { bio = JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem('fitarcade.profile')) || '{}'); } catch (_) {}
        return {
            action: 'sync_profile',
            playerId: c.playerId,
            nickname: (auth && auth.nickname) || c.nickname,
            participantId: (auth && auth.participantId !== undefined) ? auth.participantId : c.participantId,
            age: Number(bio.age) || 30,
            restHR: Number(bio.restHR) || 65,
            fitnessLevel: bio.fitness || 'intermediate',
            xp: Number(prog.xp) || 0,
            level: Number(prog.level) || 1,
            streak: Number(prog.streak) || 0,
            storyUnlocked: Number(story.unlocked) || 0,
            storyCompleted: !!story.completed,
            storyStarsJson: JSON.stringify(story.stars || {}),
            username: (auth && auth.username) || '',
            avatar: (auth && auth.avatar) || 'nova_arcane',
            goal: (auth && auth.goal) || 'Full-Body Fitness',
            achievementsJson: JSON.stringify(ach || {}),
            consentAcceptedAt: (auth && auth.consentAcceptedAt) || ''
        };
    }

    function collectLocalScores(cfg) {
        const c = cfg || loadConfig();
        const bests = (typeof Store !== 'undefined' && Store.getBestScores) ? Store.getBestScores() : {};
        const meta = (typeof GAME_META !== 'undefined') ? GAME_META : {};
        return Object.entries(bests)
            .filter(([, sc]) => Number(sc) > 0)
            .map(([file, sc]) => ({
                action: 'upsert_score',
                playerId: c.playerId,
                nickname: c.nickname,
                gameFile: file,
                gameTitle: (meta[file] && meta[file].title) || file,
                bestScore: Number(sc)
            }));
    }

    const SheetsBackend = {
        DEFAULT_ENDPOINT_URL,
        resolveDefaultEndpoint,
        loadConfig,
        saveConfig,
        loadQueue,
        enqueue,
        buildQueryUrl,
        collectLocalProfile,
        collectLocalScores,
        _fetchImpl: null,

        _fetch(url, init) {
            const fn = this._fetchImpl || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
            if (!fn) return Promise.reject(new Error('fetch unavailable'));
            return fn(url, init);
        },

        isConfigured(storage) {
            const c = loadConfig(storage);
            return /^https?:\/\/.+/.test(c.endpointUrl);
        },

        async ping(storage) {
            const c = loadConfig(storage);
            if (!this.isConfigured(storage)) return { ok: false, error: 'Enter your Google Apps Script Web App URL first.' };
            try {
                const url = buildQueryUrl(c.endpointUrl, { action: 'ping', token: c.token });
                const res = await this._fetch(url, { method: 'GET' });
                const data = await res.json();
                return data && data.ok ? { ok: true, data } : { ok: false, error: (data && data.error) || 'Invalid response' };
            } catch (err) {
                return { ok: false, error: err && err.message ? err.message : String(err) };
            }
        },

        async _postPayload(payload, storage) {
            const c = loadConfig(storage);
            if (!this.isConfigured(storage)) return { ok: false, queued: false, error: 'Not configured' };
            const body = Object.assign({}, payload, c.token ? { token: c.token } : {});
            const res = await this._fetch(c.endpointUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify(body)
            });
            const data = await res.json();
            if (!data || !data.ok) throw new Error((data && data.error) || 'Sheets POST failed');
            return { ok: true, data };
        },

        async logWorkout(stats, meta, storage) {
            const c = loadConfig(storage);
            const m = meta || {};
            const avgHR = (stats && stats.hrCount > 0) ? Math.round(stats.hrSum / stats.hrCount) : 0;
            const item = {
                action: 'log_workout',
                timestamp: new Date().toISOString(),
                playerId: c.playerId,
                nickname: c.nickname,
                participantId: c.participantId,
                mode: m.mode || 'single',
                program: (stats && stats.program) || 'FIT-ARCADE',
                playMode: (typeof window !== 'undefined' && window.KEYBOARD_MODE) ? 'keyboard' : 'exergame',
                durationSec: Number(stats && stats.elapsed) || 0,
                reps: Number(stats && stats.reps) || 0,
                score: Number(stats && stats.score) || 0,
                calories: Number(m.calories) || 0,
                avgHR,
                peakHR: Number(stats && stats.hrPeak) || 0,
                profile: collectLocalProfile(c),
                scores: collectLocalScores(c)
            };

            if (!c.autoSync || !this.isConfigured(storage)) {
                return { ok: false, skipped: true };
            }
            try {
                const r = await this._postPayload(item, storage);
                await this.flushQueue(storage);
                if (c.logTelemetry || c.participantId) {
                    await this.logTelemetry({
                        gameFile: m.gameFile || item.program,
                        meanHR: avgHR,
                        peakHR: item.peakHR,
                        hrConfidence: Number(m.hrConfidence) || 0,
                        meanEffort: Number(m.meanEffort) || 0,
                        totalReps: item.reps,
                        score: item.score,
                        notes: `${item.mode} · ${item.playMode}`
                    }, storage);
                }
                return r;
            } catch (err) {
                enqueue(item, storage);
                return { ok: false, queued: true, error: err.message };
            }
        },

        async logTelemetry(rec, storage) {
            const c = loadConfig(storage);
            if (!this.isConfigured(storage)) return { ok: false, skipped: true };
            const rppgMethod = (typeof rppgEstimator !== 'undefined' && rppgEstimator.method) ? rppgEstimator.method : 'pos';
            const item = Object.assign({
                action: 'log_telemetry',
                timestamp: new Date().toISOString(),
                participantId: c.participantId || c.playerId,
                playerId: c.playerId,
                rppgMethod
            }, rec || {});
            try {
                return await this._postPayload(item, storage);
            } catch (err) {
                enqueue(item, storage);
                return { ok: false, queued: true, error: err.message };
            }
        },

        async flushQueue(storage) {
            const q = loadQueue(storage);
            if (!q.length || !this.isConfigured(storage)) return { ok: true, flushed: 0, remaining: q.length };
            try {
                await this._postPayload({ action: 'batch', items: q }, storage);
                saveQueue([], storage);
                return { ok: true, flushed: q.length, remaining: 0 };
            } catch (err) {
                return { ok: false, flushed: 0, remaining: q.length, error: err.message };
            }
        },

        async syncNow(storage) {
            const c = loadConfig(storage);
            if (!this.isConfigured(storage)) return { ok: false, error: 'Google Sheets Web App URL not configured.' };
            const batch = [collectLocalProfile(c)].concat(collectLocalScores(c));
            const queued = loadQueue(storage);
            const allItems = queued.concat(batch);
            try {
                await this._postPayload({ action: 'batch', items: allItems }, storage);
                saveQueue([], storage);
                return { ok: true, synced: allItems.length };
            } catch (err) {
                return { ok: false, error: err.message };
            }
        },

        async pullProfile(playerIdOverride, storage) {
            const c = loadConfig(storage);
            if (!this.isConfigured(storage)) return { ok: false, error: 'Google Sheets Web App URL not configured.' };
            const pid = String(playerIdOverride || c.playerId || '').trim();
            if (!pid) return { ok: false, error: 'Missing Player Sync ID.' };
            try {
                const url = buildQueryUrl(c.endpointUrl, { action: 'profile', playerId: pid, token: c.token });
                const res = await this._fetch(url, { method: 'GET' });
                const data = await res.json();
                if (!data || !data.ok) return { ok: false, error: (data && data.error) || 'Pull failed' };
                const remote = data.data || {};

                // Merge remote progress safely (taking max XP, streak, story progress & best scores)
                if (remote.profile) {
                    const rp = remote.profile;
                    saveConfig({ playerId: pid, nickname: rp.nickname || c.nickname, participantId: rp.participantId || c.participantId }, storage);
                    if (typeof Store !== 'undefined') {
                        const loc = Store.getProgress();
                        loc.xp = Math.max(loc.xp || 0, Number(rp.xp) || 0);
                        loc.level = Math.max(loc.level || 1, Number(rp.level) || 1);
                        loc.streak = Math.max(loc.streak || 0, Number(rp.streak) || 0);
                        Store.saveProgress(loc);
                    }
                    if (typeof StoryEngine !== 'undefined') {
                        const locS = StoryEngine.loadProgress();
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
                        });
                    }
                }
                if (remote.bestScores && typeof Store !== 'undefined') {
                    for (const [file, sc] of Object.entries(remote.bestScores)) {
                        Store.recordBestScore(file, sc);
                    }
                }
                return { ok: true, data: remote };
            } catch (err) {
                return { ok: false, error: err.message };
            }
        },

        async fetchLeaderboard(gameFile = 'all', limit = 15, storage) {
            const c = loadConfig(storage);
            if (!this.isConfigured(storage)) return { ok: false, entries: [], error: 'Connect Google Sheets in Settings to view the Global Leaderboard.' };
            try {
                const url = buildQueryUrl(c.endpointUrl, { action: 'leaderboard', game: gameFile || 'all', limit, token: c.token });
                const res = await this._fetch(url, { method: 'GET' });
                const data = await res.json();
                if (!data || !data.ok) return { ok: false, entries: [], error: (data && data.error) || 'Failed to load leaderboard' };
                return { ok: true, entries: Array.isArray(data.entries) ? data.entries : [] };
            } catch (err) {
                return { ok: false, entries: [], error: err.message };
            }
        }
    };

    if (typeof window !== 'undefined' && window.addEventListener) {
        window.addEventListener('online', () => { SheetsBackend.flushQueue(); });
    }

    root.SheetsBackend = SheetsBackend;
    if (typeof module !== 'undefined' && module.exports) module.exports = SheetsBackend;
})(typeof window !== 'undefined' ? window : globalThis);
