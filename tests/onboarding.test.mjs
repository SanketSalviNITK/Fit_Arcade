import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const code = fs.readFileSync(path.join(ROOT, 'js', 'onboarding.js'), 'utf8');
const sandbox = { console, Math, Array, Object, Number, String, JSON };
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.runInNewContext(code, sandbox);
const Onboarding = sandbox.Onboarding;

function makeMemStorage() {
    const map = new Map();
    return {
        getItem(k) { return map.has(k) ? map.get(k) : null; },
        setItem(k, v) { map.set(k, String(v)); },
        removeItem(k) { map.delete(k); }
    };
}

describe('Onboarding — Field Guide, Trailer & Hub Spotlight Tour', () => {
    it('defines 4 Hub tour steps targeting real selectors in index.html', () => {
        const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
        assert.equal(Onboarding.TOUR_STEPS.length, 4);
        for (const step of Onboarding.TOUR_STEPS) {
            assert.ok(step.title && step.body && step.selector);
            if (step.selector.startsWith('#')) {
                assert.ok(html.includes(`id="${step.selector.slice(1)}"`), `Missing ${step.selector} in index.html`);
            } else if (step.selector.startsWith('.')) {
                assert.ok(html.includes(`class="${step.selector.slice(1)}"`), `Missing ${step.selector} in index.html`);
            }
        }
    });

    it('references existing Nova coach move GIFs and web-optimized showcase trailer', () => {
        assert.equal(Onboarding.GUIDE_MOVES.length, 8);
        for (const m of Onboarding.GUIDE_MOVES) {
            const p = path.join(ROOT, 'assets', 'coach', 'moves', m.file);
            assert.ok(fs.existsSync(p), `Missing Nova coach GIF: ${p}`);
        }
        const trailer = path.join(ROOT, 'assets', 'video', 'showcase.mp4');
        assert.ok(fs.existsSync(trailer), 'Missing web-optimized showcase.mp4 trailer');
    });

    it('persists and resets first-visit Hub tour completion flag cleanly', () => {
        const ls = makeMemStorage();
        assert.equal(Onboarding.isTourDone(ls), false);
        Onboarding.markTourDone(ls);
        assert.equal(Onboarding.isTourDone(ls), true);
        Onboarding.resetTour(ls);
        assert.equal(Onboarding.isTourDone(ls), false);
    });
});
