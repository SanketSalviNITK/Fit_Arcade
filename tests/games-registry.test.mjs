import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadScripts } from './helpers/load.mjs';

test('GamesRegistry lists valid stage files on disk and derives all hub/audio/circuit/analytics maps', () => {
    const { get } = loadScripts(['js/games-registry.js']);
    const GamesRegistry = get('GamesRegistry');

    assert.ok(Array.isArray(GamesRegistry.GAMES) && GamesRegistry.GAMES.length >= 9);
    const seen = new Set();
    for (const g of GamesRegistry.GAMES) {
        assert.ok(g.file && g.file.startsWith('games/'), `Invalid file path: ${g.file}`);
        assert.ok(!seen.has(g.file), `Duplicate game entry: ${g.file}`);
        seen.add(g.file);
        assert.ok(fs.existsSync(g.file), `Registered stage missing on disk: ${g.file}`);
        assert.ok(g.title && g.controls && g.controls.length > 0, `Missing title/controls for ${g.file}`);
    }

    const meta = GamesRegistry.toMetaMap();
    const primary = GamesRegistry.toPrimaryMoveMap();
    const music = GamesRegistry.toMusicMap();
    const stages = GamesRegistry.toCircuitStages();
    const muscles = GamesRegistry.toMuscleMap();

    assert.equal(Object.keys(meta).length, GamesRegistry.GAMES.length);
    assert.equal(Object.keys(primary).length, GamesRegistry.GAMES.length);
    assert.equal(Object.keys(music).length, GamesRegistry.GAMES.length);
    assert.equal(stages.length, GamesRegistry.GAMES.length);
    assert.equal(Object.keys(muscles).length, GamesRegistry.GAMES.length);
});
