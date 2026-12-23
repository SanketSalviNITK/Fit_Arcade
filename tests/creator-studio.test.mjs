import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadScripts } from './helpers/load.mjs';

function makeLS() {
    const map = new Map();
    return {
        getItem: (k) => (map.has(k) ? map.get(k) : null),
        setItem: (k, v) => map.set(k, String(v)),
        removeItem: (k) => map.delete(k)
    };
}

test('CreatorStudio generates compliant thematic starter HTML and blocks unsafe submissions', () => {
    const { get } = loadScripts(['js/creator-studio.js']);
    const CS = get('CreatorStudio');

    // Every official backdrop in SPRITE_KIT exists on disk
    assert.ok(fs.existsSync(CS.SPRITE_KIT.heroSheet.path), 'Hero sheet missing');
    for (const b of CS.SPRITE_KIT.backdrops) {
        assert.ok(fs.existsSync(b.path), `Backdrop missing: ${b.path}`);
    }

    const starter = CS.generateThematicStarter({ title: 'Neon Jump', backdrop: CS.SPRITE_KIT.backdrops[0].path });
    const ok = CS.auditSubmissionHtml(starter);
    assert.equal(ok.ok, true, JSON.stringify(ok.errors));
    assert.deepEqual(Array.from(ok.mapKeys), ['jump', 'squat']);

    // Wrapped srcdoc injects <base> and strict connect-src 'none' CSP
    const wrapped = CS.prepareSandboxedHtml(starter, 'https://fitarcade.onlysanket.in/games/');
    assert.ok(wrapped.includes('<base href="https://fitarcade.onlysanket.in/games/">'));
    assert.ok(wrapped.includes("connect-src 'none'"));

    // Unsafe HTML rejected
    const evil = starter.replace('</body>', '<script>fetch("https://evil.example"); document.cookie="x";</script></body>');
    const bad = CS.auditSubmissionHtml(evil);
    assert.equal(bad.ok, false);
    assert.ok(bad.errors.some((e) => e.includes('no-fetch')));
    assert.ok(bad.errors.some((e) => e.includes('no-cookie')));
});

test('CreatorStudio end-to-end local submit -> admin approve -> plays -> 1-5 star ratings lifecycle', async () => {
    const ls = makeLS();
    const { get } = loadScripts(['js/creator-studio.js'], { localStorage: ls });
    const CS = get('CreatorStudio');
    const html = CS.generateThematicStarter({ title: 'Cyber Sprint' });

    const sub = await CS.submitGame({
        authorUsername: 'dev_alex',
        authorName: 'Alex Rivera',
        authorUrl: 'https://github.com/dev_alex',
        title: 'Cyber Sprint',
        desc: 'Jump neon gates!',
        codeHtml: html
    }, ls);
    assert.equal(sub.ok, true);
    assert.equal(sub.game.status, 'pending');

    // Pending game must NOT appear in approved list yet
    assert.equal((await CS.getApprovedGames(ls)).length, 0);
    assert.equal((await CS.getMySubmissions('dev_alex', ls)).length, 1);

    // Admin approves
    const rev = await CS.reviewGame(sub.game.gameId, 'approved', 'Clean theme & controls!', '', ls);
    assert.equal(rev.ok, true);
    const approved = await CS.getApprovedGames(ls);
    assert.equal(approved.length, 1);
    assert.equal(approved[0].reviewNotes, 'Clean theme & controls!');

    // Record plays & ratings
    await CS.recordPlay(`community:${sub.game.gameId}`, ls);
    await CS.recordPlay(`community:${sub.game.gameId}`, ls);
    await CS.rateGame(`community:${sub.game.gameId}`, 5, 'Super fun!', { nickname: 'Player1' }, ls);
    await CS.rateGame(`community:${sub.game.gameId}`, 4, 'Nice sprites', { nickname: 'Player2' }, ls);

    const mine = await CS.getMySubmissions('dev_alex', ls);
    assert.equal(mine[0].plays, 2);
    assert.equal(mine[0].ratingCount, 2);
    assert.equal(mine[0].avgRating, 4.5);

    const gas = fs.readFileSync('tools/google-apps-script/Code.gs', 'utf8');
    assert.ok(gas.includes('CommunityGames') && gas.includes('GameRatings') && gas.includes('function _reviewCommunityGame') && gas.includes('function _readAdminOverview'));
});

test('CreatorStudio getAdminOverview aggregates developers, Study A participants, hands-free rating %, and CSV exports', async () => {
    const ls = makeLS();
    ls.setItem('fitarcade.localAccounts', JSON.stringify({
        dev_p03: { playerId: 'FA-P03', username: 'dev_p03', nickname: 'Priya', participantId: 'P03', createdAt: '2026-12-22T00:00:00Z' },
        vol_pub: { playerId: 'FA-PUB1', username: 'vol_pub', nickname: 'Rohan', participantId: 'PUB-8K4M2P', consentAcceptedAt: '2026-12-22T12:00:00Z', createdAt: '2026-12-22T12:00:00Z' }
    }));
    const { get } = loadScripts(['js/games-registry.js', 'js/creator-studio.js'], { localStorage: ls });
    const CS = get('CreatorStudio');

    const sub = await CS.submitGame({
        authorUsername: 'dev_p03',
        authorName: 'Priya',
        title: 'Study A Dash',
        codeHtml: CS.generateThematicStarter({ title: 'Study A Dash' })
    }, ls);
    await CS.reviewGame(sub.game.gameId, 'approved', 'Great!', '', ls);
    await CS.recordPlay(`community:${sub.game.gameId}`, ls);
    await CS.rateGame(`community:${sub.game.gameId}`, 5, '', { nickname: 'Tester', inputMethod: 'clap' }, ls);
    await CS.rateGame('games/rooftop-runner.html', 4, '', { nickname: 'Tester', inputMethod: 'gesture' }, ls);

    const ov = await CS.getAdminOverview('', ls);
    assert.equal(ov.summary.developers, 1);
    assert.equal(ov.summary.studyAParticipants, 1);
    assert.equal(ov.summary.openResearchParticipants, 1);
    assert.equal(ov.summary.totalRatings, 2);
    assert.equal(ov.summary.overallAvgRating, 4.5);
    assert.equal(ov.summary.handsFreeRatingPct, 100);
    const p03 = ov.people.find((p) => p.username === 'dev_p03');
    const pub = ov.people.find((p) => p.username === 'vol_pub');
    assert.equal(p03.participantId, 'P03');
    assert.ok(p03.roles.includes('developer') && p03.roles.includes('study_a'));
    assert.ok(pub.roles.includes('open_research') && !pub.roles.includes('study_a'));
    assert.equal(pub.consentAcceptedAt, '2026-12-22T12:00:00Z');

    const pCsv = CS.adminPeopleToCSV(ov.people);
    const gCsv = CS.adminGamesToCSV(ov.games);
    assert.ok(pCsv.includes('dev_p03') && pCsv.includes('P03') && pCsv.includes('PUB-8K4M2P') && pCsv.includes('consentAcceptedAt'));
    assert.ok(gCsv.includes('Study A Dash') && gCsv.includes('ROOFTOP RUNNER'));
});
