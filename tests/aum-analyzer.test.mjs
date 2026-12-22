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

test('AumAnalyzer enforces each individual decision boundary (peak, tonality, highRatio, low+mid, centroid, vowel cutoffs)', () => {
    const A = loadAnalyzer();
    const binHz = 48000 / 2048; // 23.4375 Hz/bin

    // 1. Low peak (< 0.22 -> value 50/255 ≈ 0.196) fails peak gate even with clean low frequency
    const lowPeak = new Uint8Array(1024);
    lowPeak[Math.round(180 / binHz)] = 50;
    lowPeak[Math.round(360 / binHz)] = 45;
    const rPeak = A.analyzeFrame(lowPeak, 48000, 2048);
    assert.equal(rPeak.state, 'interference');

    // 2. High-band energy >= 22% fails highRatio gate
    const highLeak = makeSpectrum([[180, 200], [2400, 120]], 0);
    const rHigh = A.analyzeFrame(highLeak, 48000, 2048);
    assert.ok(rHigh.highRatio >= 0.22);
    assert.equal(rHigh.state, 'interference');

    // 3. Gap band (1500..1800 Hz) drops low+mid share below 70% while keeping highRatio = 0
    const gapBand = makeSpectrum([[1650, 220]], 0);
    const rLowMid = A.analyzeFrame(gapBand, 48000, 2048);
    assert.ok((rLowMid.lowRatio + rLowMid.midRatio) < 0.70);
    assert.equal(rLowMid.state, 'interference');

    // 4. Warm harmonic tone at 1420 Hz (inside mid band, low+mid = 1.0, high = 0) fails centroid <= 1350 Hz gate
    const highCentroid = makeSpectrum([[1420, 220]], 0);
    const rCent = A.analyzeFrame(highCentroid, 48000, 2048);
    assert.ok(rCent.centroidHz > 1350);
    assert.equal(rCent.state, 'interference');

    // 5. Broad low-mid plateau fails tonality >= 0.25 gate while passing band ratios & centroid
    const lowTone = new Uint8Array(1024);
    for (let i = Math.floor(80 / binHz); i <= Math.ceil(1200 / binHz); i++) lowTone[i] = 90;
    lowTone[Math.round(300 / binHz)] = 110;
    const rTone = A.analyzeFrame(lowTone, 48000, 2048);
    assert.ok(rTone.tonality < 0.25);
    assert.equal(rTone.state, 'interference');

    // 6. Vowel boundaries: <250 Hz -> MMM, 250..459 Hz -> OOO, >=460 Hz -> AAA
    assert.equal(A.analyzeFrame(makeSpectrum([[210, 220]], 0), 48000, 2048).vowelStage, 'MMM');
    assert.equal(A.analyzeFrame(makeSpectrum([[350, 220]], 0), 48000, 2048).vowelStage, 'OOO');
    assert.equal(A.analyzeFrame(makeSpectrum([[520, 220]], 0), 48000, 2048).vowelStage, 'AAA');
});
