import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from './helpers/load.mjs';

function loadAnalyzer() {
    const { get } = loadScripts(['js/aum-analyzer.js']);
    return get('AumAnalyzer');
}

/** Synthesize a 1024-bin byte spectrum (fftSize=2048, sampleRate=48000 -> 23.4375 Hz/bin). */
function makeSpectrum(peaks, noiseFloor = 0) {
    const bins = new Uint8Array(1024);
    if (noiseFloor > 0) bins.fill(noiseFloor);
    const binHz = 48000 / 2048;
    for (const [freq, amp] of peaks) {
        const idx = Math.round(freq / binHz);
        for (let d = -1; d <= 1; d++) {
            const i = idx + d;
            if (i >= 0 && i < bins.length) {
                const v = Math.round(amp * (d === 0 ? 1 : 0.45));
                if (v > bins[i]) bins[i] = v;
            }
        }
    }
    return bins;
}

test('silent room classifies as silent', () => {
    const A = loadAnalyzer();
    const res = A.analyzeFrame(new Uint8Array(1024), 48000, 2048);
    assert.equal(res.state, 'silent');
    assert.equal(res.level < 0.04, true);
});

test('clean low-mid harmonic AUM tone classifies as aum and tracks AAA -> OOO -> MMM stages', () => {
    const A = loadAnalyzer();
    // "AAA": strong fundamental 150 Hz + warm mid formants ~750-950 Hz
    const aaa = A.analyzeFrame(makeSpectrum([[150, 210], [300, 140], [750, 190], [900, 160]], 2), 48000, 2048);
    assert.equal(aaa.state, 'aum');
    assert.equal(aaa.vowelStage, 'AAA');

    // "OOO": fundamental 140 Hz + rounded formant ~450 Hz
    const ooo = A.analyzeFrame(makeSpectrum([[140, 220], [280, 160], [460, 190]], 2), 48000, 2048);
    assert.equal(ooo.state, 'aum');
    assert.equal(ooo.vowelStage, 'OOO');

    // "MMM": pure closed nasal hum 130 Hz + 260 Hz
    const mmm = A.analyzeFrame(makeSpectrum([[130, 235], [260, 150]], 2), 48000, 2048);
    assert.equal(mmm.state, 'aum');
    assert.equal(mmm.vowelStage, 'MMM');
});

test('broadband speech / sharp consonants / noise classifies as interference', () => {
    const A = loadAnalyzer();
    // High-frequency fricative/consonant burst ("sss" / "t" / talking chatter)
    const speech = makeSpectrum([[220, 90], [2200, 185], [2600, 175], [3100, 165], [3600, 150]], 38);
    const res = A.analyzeFrame(speech, 48000, 2048);
    assert.equal(res.state, 'interference');
    assert.equal(res.highRatio > 0.24, true);
});

test('flat broadband room noise (clap/fan) fails tonality check and classifies as interference', () => {
    const A = loadAnalyzer();
    const clap = new Uint8Array(1024).fill(95);
    const res = A.analyzeFrame(clap, 48000, 2048);
    assert.equal(res.state, 'interference');
});
