import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const code = fs.readFileSync(path.join(ROOT, 'js', 'omega-protocol.js'), 'utf8');
const sandbox = { console, Date, Math, Array, Object, Number, String, JSON, isFinite, setTimeout, setInterval, clearInterval };
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.runInNewContext(code, sandbox);
const OmegaProtocol = sandbox.OmegaProtocol;

function makeMemStorage() {
    const map = new Map();
    return {
        getItem(k) { return map.has(k) ? map.get(k) : null; },
        setItem(k, v) { map.set(k, String(v)); },
        removeItem(k) { map.delete(k); },
        clear() { map.clear(); }
    };
}

describe('OmegaProtocol — 21-Day Habit Engine', () => {
    it('defines 21 sequential days with valid stage files, cinematic plates, and boss milestones', () => {
        assert.equal(OmegaProtocol.OMEGA_DAYS.length, 21);
        for (let i = 0; i < 21; i++) {
            const spec = OmegaProtocol.OMEGA_DAYS[i];
            assert.equal(spec.day, i + 1, `Expected day ${i + 1}`);
            assert.equal(spec.week, Math.floor(i / 7) + 1, `Expected week for day ${i + 1}`);
            assert.ok(spec.stages.length >= 2, `Day ${spec.day} should have at least 2 stages`);
            assert.ok(spec.line && spec.line.length > 20, `Day ${spec.day} should have a briefing line`);

            const platePath = path.join(ROOT, 'assets', 'story', 'cinematic', `${spec.plate}.jpg`);
            assert.ok(fs.existsSync(platePath), `Missing Arcane plate for Day ${spec.day}: ${platePath}`);

            for (const st of spec.stages) {
                const gamePath = path.join(ROOT, st.file);
                assert.ok(fs.existsSync(gamePath), `Missing stage file for Day ${spec.day}: ${st.file}`);
            }
        }
        assert.equal(OmegaProtocol.OMEGA_DAYS[6].boss, true, 'Day 7 must be Week 1 Mini-Boss');
        assert.equal(OmegaProtocol.OMEGA_DAYS[13].boss, true, 'Day 14 must be Week 2 Overdrive Boss');
        assert.equal(OmegaProtocol.OMEGA_DAYS[20].boss, true, 'Day 21 must be Finale Boss');
        assert.equal(OmegaProtocol.OMEGA_DAYS[20].finale, true, 'Day 21 must have finale=true');
    });

    it('shatters VEX-9 Quantum Shield segments 21 -> 0 and awards milestone rewards without double-granting', () => {
        const ls = makeMemStorage();
        let sh = OmegaProtocol.shieldStats(ls);
        assert.equal(sh.shattered, 0);
        assert.equal(sh.remaining, 21);
        assert.equal(sh.pct, 100);

        // Complete Days 1..3
        OmegaProtocol.completeProtocolDay(1, ls, '2026-01-01');
        OmegaProtocol.completeProtocolDay(2, ls, '2026-01-02');
        const r3 = OmegaProtocol.completeProtocolDay(3, ls, '2026-01-03');
        assert.equal(r3.reward.title, 'CYBER SCOUT');
        assert.equal(r3.reward.xp, 200);
        assert.equal(r3.shield.shattered, 3);
        assert.equal(r3.shield.remaining, 18);

        // Replaying Day 3 should not re-award milestone
        const r3Replay = OmegaProtocol.completeProtocolDay(3, ls, '2026-01-03');
        assert.equal(r3Replay.newlyCompleted, false);
        assert.equal(r3Replay.reward, null);

        // Complete through Day 7 -> +1 Cryo-Shield (1 -> 2)
        for (let d = 4; d <= 6; d++) OmegaProtocol.completeProtocolDay(d, ls, `2026-01-0${d}`);
        const r7 = OmegaProtocol.completeProtocolDay(7, ls, '2026-01-07');
        assert.equal(r7.reward.title, 'WEEK 1 VANGUARD');
        assert.equal(r7.state.cryoShields, 2);

        // Complete through Day 14 -> +1 Cryo-Shield (2 -> 3)
        for (let d = 8; d <= 13; d++) OmegaProtocol.completeProtocolDay(d, ls, `2026-01-${String(d).padStart(2, '0')}`);
        const r14 = OmegaProtocol.completeProtocolDay(14, ls, '2026-01-14');
        assert.equal(r14.reward.title, 'CITADEL BREACHER');
        assert.equal(r14.state.cryoShields, 3);

        // Complete through Day 21 -> Graduation & 0 shield remaining, Cryo-Shields capped at 3
        for (let d = 15; d <= 20; d++) OmegaProtocol.completeProtocolDay(d, ls, `2026-01-${d}`);
        const r21 = OmegaProtocol.completeProtocolDay(21, ls, '2026-01-21');
        assert.equal(r21.reward.title, 'OMEGA SLAYER');
        assert.equal(r21.state.graduated, true);
        assert.equal(r21.state.cryoShields, 3);
        assert.equal(r21.shield.shattered, 21);
        assert.equal(r21.shield.remaining, 0);
        assert.equal(r21.shield.pct, 0);
    });

    it('enforces calendar-day habit gate with demo fast-forward override and post-Day-21 freedom', () => {
        const ls = makeMemStorage();
        assert.equal(OmegaProtocol.canPlayToday(ls, '2026-02-01'), true);

        OmegaProtocol.completeProtocolDay(1, ls, '2026-02-01');
        assert.equal(OmegaProtocol.canPlayToday(ls, '2026-02-01'), false, 'Same calendar day locked');
        assert.equal(OmegaProtocol.canPlayToday(ls, '2026-02-02'), true, 'Next calendar day unlocked');

        // Demo fast-forward unlocks same day
        OmegaProtocol.unlockNextDayForDemo(ls, '2026-02-01');
        assert.equal(OmegaProtocol.canPlayToday(ls, '2026-02-01'), true, 'Demo fast-forward overrides lock');

        // Graduated players can always replay freely
        for (let d = 2; d <= 21; d++) OmegaProtocol.completeProtocolDay(d, ls, '2026-02-01');
        assert.equal(OmegaProtocol.canPlayToday(ls, '2026-02-01'), true, 'Graduated players unlocked');
    });

    it('absorbs a single missed rest day automatically using Cryo-Shields', () => {
        const ls = makeMemStorage();
        OmegaProtocol.completeProtocolDay(1, ls, '2026-03-01');

        // Next day (gap = 1): no shield spent
        const check1 = OmegaProtocol.checkCryoProtection(ls, '2026-03-02');
        assert.equal(check1.shielded, false);
        assert.equal(check1.state.cryoShields, 1);

        // Missed March 2, returned March 3 (gap = 2): Cryo-Shield absorbs it!
        const check2 = OmegaProtocol.checkCryoProtection(ls, '2026-03-03');
        assert.equal(check2.shielded, true);
        assert.equal(check2.state.cryoShields, 0);
        assert.equal(check2.state.lastCompletedDate, '2026-03-02');

        // Checking again same day does not re-trigger
        const check2Again = OmegaProtocol.checkCryoProtection(ls, '2026-03-03');
        assert.equal(check2Again.shielded, false);

        // With 0 shields remaining, another missed day cannot be absorbed
        const check3 = OmegaProtocol.checkCryoProtection(ls, '2026-03-04');
        assert.equal(check3.shielded, false);
    });

    it('does not spend a Cryo-Shield on a gap >= 3 days, caps shields at 3, and grants +1 shield on Day 21', () => {
        const ls = makeMemStorage();
        OmegaProtocol.completeProtocolDay(1, ls, '2026-04-01');
        assert.equal(OmegaProtocol.loadState(ls).cryoShields, 1);

        // Gap = 3 days (April 1 -> April 4): streak resets naturally, Cryo-Shield is NOT spent and date is NOT bridged
        const gap3 = OmegaProtocol.checkCryoProtection(ls, '2026-04-04');
        assert.equal(gap3.shielded, false);
        assert.equal(gap3.state.cryoShields, 1);
        assert.equal(gap3.state.lastCompletedDate, '2026-04-01');

        // Spend 1 shield via a gap=2 rest day, earn Day 7 (+1 -> 1), Day 14 (+1 -> 2), Day 21 (+1 -> 3)
        OmegaProtocol.checkCryoProtection(ls, '2026-04-03');
        const ls2 = makeMemStorage();
        OmegaProtocol.saveState({
            completedDays: Array.from({ length: 20 }, (_, i) => i + 1),
            cryoShields: 2,
            lastCompletedDate: '2026-05-20',
            expressMode: false,
            graduated: false
        }, ls2);
        const day21 = OmegaProtocol.completeProtocolDay(21, ls2, '2026-05-21');
        assert.equal(day21.reward.cryo, 1);
        assert.equal(day21.state.cryoShields, 3);

        // Already at cap (3): Day 21 reward must stay capped at 3
        const ls3 = makeMemStorage();
        OmegaProtocol.saveState({
            completedDays: Array.from({ length: 20 }, (_, i) => i + 1),
            cryoShields: 3,
            lastCompletedDate: '2026-05-20',
            expressMode: false,
            graduated: false
        }, ls3);
        const day21Cap = OmegaProtocol.completeProtocolDay(21, ls3, '2026-05-21');
        assert.equal(day21Cap.state.cryoShields, 3);
    });

    it('persists Veteran Express Mode toggle cleanly', () => {
        const ls = makeMemStorage();
        assert.equal(OmegaProtocol.loadState(ls).expressMode, false);
        OmegaProtocol.setExpressMode(true, ls);
        assert.equal(OmegaProtocol.loadState(ls).expressMode, true);
        OmegaProtocol.setExpressMode(false, ls);
        assert.equal(OmegaProtocol.loadState(ls).expressMode, false);
    });
});
