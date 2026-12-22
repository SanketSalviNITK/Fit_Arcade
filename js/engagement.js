/**
 * Engagement — Daily Challenges, 12 Unlockable Arcade Achievements,
 * Workout Analytics aggregation, and CSV/JSON export for FIT-ARCADE.
 */
(function (root) {
    const ACH_KEY = 'fitarcade.achievements';
    const DAILY_KEY = 'fitarcade.daily';

    const ACHIEVEMENTS = [
        { id: 'first_sweat',    icon: '⚡', name: 'First Sweat',       desc: 'Complete your first workout session',          check: (s) => (s.progress.totalWorkouts || 0) >= 1 },
        { id: 'rep_100',        icon: '💪', name: 'Century Club',      desc: 'Perform 100+ lifetime motion reps',            check: (s) => (s.progress.totalReps || 0) >= 100 },
        { id: 'rep_500',        icon: '🔥', name: 'Iron Kinetic',      desc: 'Perform 500+ lifetime motion reps',            check: (s) => (s.progress.totalReps || 0) >= 500 },
        { id: 'streak_3',       icon: '🗓️', name: '3-Day Flame',       desc: 'Maintain a 3-day workout streak',              check: (s) => (s.progress.streak || 0) >= 3 },
        { id: 'streak_7',       icon: '🏆', name: 'Unstoppable Week',  desc: 'Maintain a 7-day workout streak',              check: (s) => (s.progress.streak || 0) >= 7 },
        { id: 'level_5',        icon: '🚀', name: 'Cyber Athlete',     desc: 'Reach Player Level 5',                         check: (s) => (s.progress.level || 1) >= 5 },
        { id: 'high_scorer',    icon: '🎯', name: 'Arcade Legend',     desc: 'Score 1,000+ in any single arcade stage',      check: (s) => Object.values(s.bestScores || {}).some((v) => Number(v) >= 1000) },
        { id: 'cure_finder',    icon: '🧪', name: 'Cure Hunter',       desc: 'Clear Act I (Chapter 3) in Story Mode',        check: (s) => (s.story.completedChapters || []).includes(2) || (s.story.unlocked || 0) >= 3 || !!s.story.completed },
        { id: 'boss_slayer',    icon: '🤖', name: 'VEX-9 Slayer',      desc: 'Defeat VEX-9 in Mainframe Showdown (Ch 8)',    check: (s) => (s.story.completedChapters || []).includes(7) || !!s.story.completed },
        { id: 'zen_master',     icon: '🧘', name: 'Zen Resonance',     desc: 'Complete Resonance Sanctuary (Ch 9)',          check: (s) => (s.story.completedChapters || []).includes(8) || !!s.story.completed },
        { id: 'campaign_hero',  icon: '🌟', name: 'Order Restored',    desc: 'Finish all 9 chapters of Operation: Cure Drive', check: (s) => !!s.story.completed },
        { id: 'star_collector', icon: '⭐', name: 'Perfectionist',     desc: 'Earn 3★ on at least 3 Story Chapters',         check: (s) => Object.values(s.story.stars || {}).filter((v) => Number(v) >= 3).length >= 3 }
    ];

    const DAILY_POOL = [
        { id: 'daily_reps_25',    title: 'Perform 25 Full-Body Reps',      metric: 'reps',     target: 25,  xp: 150 },
        { id: 'daily_kcal_15',    title: 'Burn 15+ Active Calories',       metric: 'kcal',     target: 15,  xp: 150 },
        { id: 'daily_score_400',  title: 'Score 400+ Arcade Points',       metric: 'score',    target: 400, xp: 150 },
        { id: 'daily_sessions_2', title: 'Complete 2 Workout Sessions',    metric: 'sessions', target: 2,   xp: 175 },
        { id: 'daily_story_ch',   title: 'Clear a Story Mode Chapter',     metric: 'chapters', target: 1,   xp: 175 },
        { id: 'daily_reps_40',    title: 'Hit a 40-Rep Cardio Burst',      metric: 'reps',     target: 40,  xp: 200 }
    ];

    function todayKey(dateObj) {
        const d = dateObj || new Date();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${d.getFullYear()}-${m}-${day}`;
    }

    function getDailyChallenge(dateKey) {
        const dk = dateKey || todayKey();
        let hash = 0;
        for (let i = 0; i < dk.length; i++) hash = (hash * 31 + dk.charCodeAt(i)) >>> 0;
        return Object.assign({ date: dk }, DAILY_POOL[hash % DAILY_POOL.length]);
    }

    function loadDailyState(storage, dateKey) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        const dk = dateKey || todayKey();
        const fresh = { date: dk, reps: 0, kcal: 0, score: 0, sessions: 0, chapters: 0, claimed: false };
        if (!ls) return fresh;
        try {
            const raw = JSON.parse(ls.getItem(DAILY_KEY) || 'null');
            if (!raw || raw.date !== dk) return fresh;
            return Object.assign(fresh, raw);
        } catch (_) {
            return fresh;
        }
    }

    function saveDailyState(st, storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        try { if (ls) ls.setItem(DAILY_KEY, JSON.stringify(st)); } catch (_) {}
        return st;
    }

    function updateDailyProgress(delta, storage, dateKey) {
        const st = loadDailyState(storage, dateKey);
        const d = delta || {};
        st.reps += Number(d.reps) || 0;
        st.kcal += Number(d.kcal) || 0;
        st.score += Number(d.score) || 0;
        st.sessions += Number(d.sessions) || 0;
        st.chapters += Number(d.chapters) || 0;

        const ch = getDailyChallenge(st.date);
        const curVal = Number(st[ch.metric]) || 0;
        let justCompleted = false;
        if (!st.claimed && curVal >= ch.target) {
            st.claimed = true;
            justCompleted = true;
        }
        saveDailyState(st, storage);
        return { state: st, challenge: ch, value: curVal, pct: Math.min(1, curVal / ch.target), justCompleted };
    }

    function loadAchievements(storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        if (!ls) return {};
        try {
            const p = JSON.parse(ls.getItem(ACH_KEY) || '{}');
            return (p && typeof p === 'object') ? p : {};
        } catch (_) {
            return {};
        }
    }

    function evaluateAchievements(snapshot, storage) {
        const ls = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
        const unlocked = loadAchievements(ls);
        const newlyUnlocked = [];
        const now = new Date().toISOString();

        for (const badge of ACHIEVEMENTS) {
            if (unlocked[badge.id]) continue;
            let ok = false;
            try { ok = !!badge.check(snapshot); } catch (_) { ok = false; }
            if (ok) {
                unlocked[badge.id] = now;
                newlyUnlocked.push(badge);
            }
        }
        if (newlyUnlocked.length > 0 && ls) {
            try { ls.setItem(ACH_KEY, JSON.stringify(unlocked)); } catch (_) {}
        }
        return { unlocked, newlyUnlocked };
    }

    function computeAnalytics(history, bestScores) {
        const list = Array.isArray(history) ? history : [];
        const recent = list.slice(0, 12).reverse();
        const totalSessions = list.length;
        const totalReps = list.reduce((a, r) => a + (Number(r.reps) || 0), 0);
        const totalKcal = list.reduce((a, r) => a + (Number(r.kcal) || 0), 0);
        const totalSec = list.reduce((a, r) => a + (Number(r.elapsed) || 0), 0);
        const hrSamples = list.filter((r) => Number(r.avgHR) > 0);
        const meanHR = hrSamples.length ? Math.round(hrSamples.reduce((a, r) => a + Number(r.avgHR), 0) / hrSamples.length) : 0;
        const peakHR = list.reduce((m, r) => Math.max(m, Number(r.peakHR) || 0), 0);

        const topGames = Object.entries(bestScores || {})
            .filter(([, sc]) => Number(sc) > 0)
            .sort((a, b) => Number(b[1]) - Number(a[1]));

        // Full-body muscle-group coverage distribution derived from js/games-registry.js
        const MUSCLE_MAP = (typeof GamesRegistry !== 'undefined')
            ? GamesRegistry.toMuscleMap()
            : {
                'games/jetpack-flappy.html':      'Shoulders & Back',
                'games/industrial-rope.html':     'Shoulders & Back',
                'games/wall-climber.html':        'Shoulders & Back',
                'games/rooftop-runner.html':      'Legs & Parkour',
                'games/hoverboard-alley.html':    'Core & Obliques',
                'games/cyber-train.html':         'Chest & Core',
                'games/street-brawler.html':      'Chest & Core',
                'games/mainframe-boss.html':      'Full-Body Boss',
                'games/resonance-sanctuary.html': 'Breath & Recovery'
            };
        const BUCKET_COLORS = {
            'Shoulders & Back':  '#00e5ff',
            'Legs & Parkour':    '#ffb800',
            'Chest & Core':      '#ff2a6d',
            'Core & Obliques':   '#a855f7',
            'Full-Body Boss':    '#ff6a00',
            'Breath & Recovery': '#22e58b'
        };
        const counts = {};
        Object.keys(BUCKET_COLORS).forEach((k) => { counts[k] = 0; });
        for (const [file, sc] of Object.entries(bestScores || {})) {
            if (Number(sc) > 0 && MUSCLE_MAP[file]) counts[MUSCLE_MAP[file]] += Math.max(1, Math.round(Math.log10(Number(sc) + 10)));
        }
        // Also weight from workout history program names when individual scores aren't recorded yet
        for (const h of list) {
            const p = String(h.program || '').toUpperCase();
            if (p.includes('UPPER')) counts['Shoulders & Back'] += 2;
            else if (p.includes('LEG') || p.includes('ROOFTOP')) counts['Legs & Parkour'] += 2;
            else if (p.includes('ZEN') || p.includes('SANCTUARY')) counts['Breath & Recovery'] += 2;
            else if (p.includes('STORY') || p.includes('FULL')) {
                counts['Shoulders & Back'] += 1;
                counts['Legs & Parkour'] += 1;
                counts['Chest & Core'] += 1;
                counts['Breath & Recovery'] += 1;
            }
        }
        const sumBuckets = Object.values(counts).reduce((a, b) => a + b, 0);
        const muscleCoverage = Object.entries(BUCKET_COLORS).map(([label, color]) => ({
            label,
            color,
            value: counts[label],
            pct: sumBuckets > 0 ? Math.round((counts[label] / sumBuckets) * 100) : 0
        }));

        return {
            totalSessions,
            totalReps,
            totalKcal: Math.round(totalKcal),
            totalMin: Math.round(totalSec / 60),
            meanHR,
            peakHR,
            recent,
            topGames,
            muscleCoverage
        };
    }

    function toCSV(history) {
        const cols = ['date', 'program', 'reps', 'kcal', 'elapsed', 'avgHR', 'peakHR', 'games', 'xp'];
        const rows = [cols.join(',')];
        for (const h of (Array.isArray(history) ? history : [])) {
            rows.push(cols.map((c) => {
                const v = String(h && h[c] != null ? h[c] : '').replace(/"/g, '""');
                return v.includes(',') ? `"${v}"` : v;
            }).join(','));
        }
        return rows.join('\n');
    }

    function showToast(title, subtitle, icon) {
        if (typeof document === 'undefined') return;
        const stack = document.getElementById('toast-stack');
        if (!stack) return;
        const el = document.createElement('div');
        el.className = 'arcade-toast';
        el.innerHTML = `
            <span class="toast-icon">${icon || '🏆'}</span>
            <div class="toast-copy">
                <div class="toast-title">${String(title || '').replace(/[<>&]/g, '')}</div>
                <div class="toast-sub">${String(subtitle || '').replace(/[<>&]/g, '')}</div>
            </div>
        `;
        stack.appendChild(el);
        requestAnimationFrame(() => el.classList.add('show'));
        setTimeout(() => {
            el.classList.remove('show');
            setTimeout(() => el.remove(), 300);
        }, 4200);
    }

    const Engagement = {
        ACHIEVEMENTS,
        DAILY_POOL,
        todayKey,
        getDailyChallenge,
        loadDailyState,
        updateDailyProgress,
        loadAchievements,
        evaluateAchievements,
        computeAnalytics,
        toCSV,
        showToast
    };

    root.Engagement = Engagement;
    if (typeof module !== 'undefined' && module.exports) module.exports = Engagement;
})(typeof window !== 'undefined' ? window : globalThis);
