import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from './helpers/load.mjs';

function loadEng() {
    const store = new Map();
    const fakeLS = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
    const { get } = loadScripts(['js/engagement.js'], { localStorage: fakeLS });
    return { E: get('Engagement'), fakeLS };
}

test('Daily Challenge rotates deterministically by date and claims bonus once', () => {
    const { E, fakeLS } = loadEng();
    const ch = E.getDailyChallenge('2026-12-20');
    assert.ok(ch.id && ch.target > 0 && ch.xp >= 150);
    assert.equal(E.getDailyChallenge('2026-12-20').id, ch.id);

    const delta = { [ch.metric]: Math.ceil(ch.target / 2) };
    const r1 = E.updateDailyProgress(delta, fakeLS, '2026-12-20');
    assert.equal(r1.justCompleted, false);

    const r2 = E.updateDailyProgress({ [ch.metric]: ch.target }, fakeLS, '2026-12-20');
    assert.equal(r2.justCompleted, true);
    assert.equal(r2.state.claimed, true);

    // Subsequent updates on same day do not double-claim
    const r3 = E.updateDailyProgress({ [ch.metric]: 10 }, fakeLS, '2026-12-20');
    assert.equal(r3.justCompleted, false);
});

test('Achievements unlock cleanly across progression, high scores, and Story milestones', () => {
    const { E, fakeLS } = loadEng();
    assert.equal(E.ACHIEVEMENTS.length, 12);

    const r1 = E.evaluateAchievements({
        progress: { totalWorkouts: 1, totalReps: 120, streak: 3, level: 5 },
        bestScores: { 'games/rooftop-runner.html': 1420 },
        story: { unlocked: 8, completed: true, completedChapters: [0, 1, 2, 7, 8], stars: { 0: 3, 1: 3, 2: 3 } }
    }, fakeLS);

    assert.ok(r1.newlyUnlocked.length >= 10, `expected >=10 unlocked, got ${r1.newlyUnlocked.length}`);
    // Re-evaluating with same snapshot unlocks 0 duplicates
    const r2 = E.evaluateAchievements({
        progress: { totalWorkouts: 1, totalReps: 120, streak: 3, level: 5 },
        bestScores: { 'games/rooftop-runner.html': 1420 },
        story: { unlocked: 8, completed: true, completedChapters: [0, 1, 2, 7, 8], stars: { 0: 3, 1: 3, 2: 3 } }
    }, fakeLS);
    assert.equal(r2.newlyUnlocked.length, 0);
});

test('computeAnalytics and toCSV summarize workout history accurately', () => {
    const { E } = loadEng();
    const hist = [
        { date: '2026-12-20', program: 'STORY', reps: 52, kcal: 34, elapsed: 240, avgHR: 124, peakHR: 148, games: 4, xp: 240 },
        { date: '2026-12-19', program: 'UPPER HIIT', reps: 38, kcal: 22, elapsed: 180, avgHR: 116, peakHR: 136, games: 3, xp: 180 }
    ];
    const an = E.computeAnalytics(hist, { 'games/street-brawler.html': 920 });
    assert.equal(an.totalSessions, 2);
    assert.equal(an.totalReps, 90);
    assert.equal(an.totalKcal, 56);
    assert.equal(an.meanHR, 120);
    assert.equal(an.peakHR, 148);

    const csv = E.toCSV(hist);
    assert.ok(csv.startsWith('date,program,reps,kcal'));
    assert.equal(csv.split('\n').length, 3);
});
