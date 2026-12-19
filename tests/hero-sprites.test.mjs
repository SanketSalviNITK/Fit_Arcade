import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadScripts } from './helpers/load.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

function loadHeroSprites() {
    const win = { addEventListener() {} };
    const { get } = loadScripts(['js/motion-bus.js', 'js/hero-sprites.js'], { window: win });
    return { HeroSprites: get('HeroSprites'), motionBus: get('motionBus') };
}

test('HeroSprites ACTIONS match assets/sprites/hero/manifest.json and PNGs exist on disk', () => {
    const { HeroSprites } = loadHeroSprites();
    const manifest = JSON.parse(readFileSync(ROOT + 'assets/sprites/hero/manifest.json', 'utf8'));

    assert.ok(existsSync(ROOT + 'assets/sprites/hero/' + manifest.masterSheet), 'master sheet PNG missing');
    assert.equal(HeroSprites.FRAME_W, manifest.frameWidth);
    assert.equal(HeroSprites.FRAME_H, manifest.frameHeight);
    assert.equal(HeroSprites.COLS, manifest.columns);

    for (const [name, meta] of Object.entries(manifest.actions)) {
        const spec = HeroSprites.ACTIONS[name];
        assert.ok(spec, `HeroSprites missing manifest action: ${name}`);
        assert.equal(spec.row, meta.row, `${name} row mismatch`);
        assert.equal(spec.frames, meta.frames, `${name} frame count mismatch`);
        assert.ok(existsSync(ROOT + 'assets/sprites/hero/' + meta.file), `missing strip PNG: ${meta.file}`);
    }
});

test('all 20 MotionBus discrete events resolve to non-idle HeroSprites actions', () => {
    const { HeroSprites, motionBus } = loadHeroSprites();
    const events = Object.keys(motionBus.edgeMap);
    assert.equal(events.length, 20);

    for (const evt of events) {
        const resolved = HeroSprites.resolve(evt);
        assert.ok(HeroSprites.ACTIONS[resolved.action], `${evt} resolved to unknown action ${resolved.action}`);
        assert.notEqual(resolved.action, 'idle', `${evt} should map to a dedicated action, not idle`);
    }
});

test('frameRange computes exact 4-column atlas indices', () => {
    const { HeroSprites } = loadHeroSprites();
    assert.deepEqual({ ...HeroSprites.frameRange('idle') }, { start: 0, end: 3, frames: 4, fps: 6, repeat: -1 });
    assert.deepEqual({ ...HeroSprites.frameRange('jab') }, { start: 4, end: 7, frames: 4, fps: 15, repeat: 0 });
    assert.deepEqual({ ...HeroSprites.frameRange('hurt') }, { start: 64, end: 65, frames: 2, fps: 8, repeat: 0 });
});
