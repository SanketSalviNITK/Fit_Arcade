import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from './helpers/load.mjs';

test('StudyLogger formats exact 19-column CSV rows with non-localized decimals and blank empty fields', () => {
    const { get } = loadScripts(['js/study-logger.js']);
    const StudyLogger = get('StudyLogger');

    const header = StudyLogger.headerRow().split(',');
    assert.deepEqual(header, [
        't_ms', 'phase', 'state', 'level', 'tonality', 'centroidHz',
        'lowRatio', 'midRatio', 'highRatio', 'vowelStage', 'ringCharge_s',
        'rings', 'bpm_shown', 'bpm_live', 'confidence', 'hr_live',
        'targetHR', 'restHR', 'input'
    ]);

    const row = StudyLogger.formatRow({
        t_ms: 1734700000123.456,
        phase: 'chant',
        analysis: {
            state: 'aum',
            level: 0.625,
            tonality: 0.51234,
            centroidHz: 320.5,
            lowRatio: 0.55,
            midRatio: 0.35,
            highRatio: 0.04,
            vowelStage: 'OOO'
        },
        ringCharge_s: 1.75,
        rings: 2,
        bpm_shown: 88.4,
        bio: { bpm: 88.2, confidence: 0.74, targetHR: 85, restHR: 65 },
        hr_live: true,
        input: 'mic'
    });
    const cols = row.split(',');
    assert.equal(cols.length, 19);
    assert.equal(cols[0], '1734700000123.46');
    assert.equal(cols[1], 'chant');
    assert.equal(cols[2], 'aum');
    assert.equal(cols[3], '0.6250');
    assert.equal(cols[9], 'OOO');
    assert.equal(cols[15], '1');
    assert.equal(cols[18], 'mic');

    // Empty / silent row leaves vowelStage and missing bpm_live blank
    const syncRow = StudyLogger.formatRow({
        t_ms: 1000.5,
        phase: 'SYNC',
        analysis: { state: 'silent', level: 0, tonality: 0, centroidHz: 0, lowRatio: 0, midRatio: 0, highRatio: 0, vowelStage: null },
        ringCharge_s: 0,
        rings: 0,
        bpm_shown: 114,
        bio: { bpm: 0, confidence: 0, targetHR: 85, restHR: 65 },
        hr_live: false,
        input: 'practice'
    });
    const scols = syncRow.split(',');
    assert.equal(scols[1], 'SYNC');
    assert.equal(scols[9], '');
    assert.equal(scols[13], '');
    assert.equal(scols[15], '0');
});

test('StudyLogger parses ?study params, builds filenames, and formats 1024-bin spectra rows', () => {
    const { get } = loadScripts(['js/study-logger.js']);
    const StudyLogger = get('StudyLogger');

    assert.equal(StudyLogger.parseStudyParams(''), null);
    assert.equal(StudyLogger.parseStudyParams('?foo=bar'), null);

    const parsed = StudyLogger.parseStudyParams('?study=P07&condition=noisy&collector=http://127.0.0.1:8787');
    assert.equal(parsed.participantCode, 'P07');
    assert.equal(parsed.condition, 'noisy');
    assert.equal(parsed.collector, 'http://127.0.0.1:8787');
    assert.equal(StudyLogger.buildForwardQuery('?study=P07&condition=noisy'), '?study=P07&condition=noisy');

    const fname = StudyLogger.buildFilename('P07', 'noisy', '.csv', new Date(2026, 11, 22, 11, 30));
    assert.equal(fname, 'P07_sanctuary_noisy_20261222-1130.csv');

    const bins = new Uint8Array(1024);
    bins[0] = 12;
    bins[1023] = 255;
    const srow = StudyLogger.formatSpectraRow(5000.25, bins);
    const sparts = srow.split(',');
    assert.equal(sparts.length, 1025);
    assert.equal(sparts[0], '5000.25');
    assert.equal(sparts[1], '12');
    assert.equal(sparts[1024], '255');
});
