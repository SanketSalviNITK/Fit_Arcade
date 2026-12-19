/**
 * AumAnalyzer — pure Web Audio FFT harmonic resonance analyzer for
 * FIT-ARCADE's Resonance Sanctuary (Game #9: rPPG + 5x AUM Cool-Down).
 *
 * Classifies live microphone FFT byte spectra (0..255) into:
 *   - 'silent'       : below vocal floor
 *   - 'aum'          : steady low/mid-frequency harmonic chant with low high-freq noise,
 *                      tracking the natural spectral centroid glide AAA -> OOO -> MMM
 *   - 'interference' : speech consonants, chatter, claps, or broadband noise
 */
(function (root) {
    function analyzeFrame(bins, sampleRate, fftSize) {
        if (!bins || !bins.length || !sampleRate || !fftSize) {
            return { state: 'silent', level: 0, tonality: 0, centroidHz: 0, lowRatio: 0, midRatio: 0, highRatio: 0, vowelStage: null };
        }
        const binHz = sampleRate / fftSize;
        const minBin = Math.max(1, Math.floor(80 / binHz));
        const maxBin = Math.min(bins.length - 1, Math.ceil(4500 / binHz));

        let sum = 0;
        let peak = 0;
        let lowE = 0;   // 80..450 Hz (fundamental + MMM hum)
        let midE = 0;   // 450..1500 Hz (AAA / OOO formants)
        let highE = 0;  // 1800..4500 Hz (sibilants, consonants, chatter, claps)
        let weightedHz = 0;
        let totalE = 0;
        let activeBins = 0;

        for (let i = minBin; i <= maxBin; i++) {
            const v = bins[i] / 255;
            const hz = i * binHz;
            sum += v;
            if (v > peak) peak = v;
            const e = v * v;
            totalE += e;
            weightedHz += hz * e;
            if (v > 0.08) activeBins++;
            if (hz < 450) lowE += e;
            else if (hz <= 1500) midE += e;
            else if (hz >= 1800) highE += e;
        }

        const n = Math.max(1, maxBin - minBin + 1);
        const mean = sum / n;
        const level = Math.min(1, peak * 0.72 + mean * 0.65);

        if (level < 0.06 || totalE < 0.002) {
            return { state: 'silent', level, tonality: 0, centroidHz: 0, lowRatio: 0, midRatio: 0, highRatio: 0, vowelStage: null };
        }

        const lowRatio = lowE / totalE;
        const midRatio = midE / totalE;
        const highRatio = highE / totalE;
        const centroidHz = weightedHz / totalE;

        // Peak-to-mean harmonic concentration: pure vocal harmonics concentrate energy
        // in narrow peaks; flat broadband noise / claps spread energy across all bins.
        const crest = mean > 0.0001 ? peak / mean : 0;
        const tonality = Math.max(0, Math.min(1, (crest - 1.4) / 14));

        // Clean AUM chant: harmonic (tonality >= 0.25), dominated by 80..1500 Hz,
        // low high-frequency consonant/chatter energy (< 22%), and warm centroid (<= 1350 Hz).
        const isAum = (
            tonality >= 0.25 &&
            highRatio < 0.22 &&
            (lowRatio + midRatio) >= 0.70 &&
            centroidHz <= 1350 &&
            peak >= 0.22
        );

        let vowelStage = null;
        if (isAum) {
            if (centroidHz >= 460) vowelStage = 'AAA';
            else if (centroidHz >= 250) vowelStage = 'OOO';
            else vowelStage = 'MMM';
        }

        return {
            state: isAum ? 'aum' : 'interference',
            level,
            tonality,
            centroidHz,
            lowRatio,
            midRatio,
            highRatio,
            activeBins,
            vowelStage
        };
    }

    const AumAnalyzer = { analyzeFrame };
    root.AumAnalyzer = AumAnalyzer;
})(typeof window !== 'undefined' ? window : globalThis);
