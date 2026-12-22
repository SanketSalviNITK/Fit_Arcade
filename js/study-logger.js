/**
 * StudyLogger — DOM-free CSV & raw FFT spectra formatter for Study B
 * (Resonance Sanctuary frame-by-frame audio + rPPG logging).
 *
 * Activated strictly via `?study=<participantCode>` (off by default for normal play).
 * Never sends data to Google Sheets; exports locally via Blob download or optional
 * local collector (`tools/collector.mjs`).
 */
(function (root) {
    const STUDY_COLUMNS = [
        't_ms',
        'phase',
        'state',
        'level',
        'tonality',
        'centroidHz',
        'lowRatio',
        'midRatio',
        'highRatio',
        'vowelStage',
        'ringCharge_s',
        'rings',
        'bpm_shown',
        'bpm_live',
        'confidence',
        'hr_live',
        'targetHR',
        'restHR',
        'input'
    ];

    function fmtNum(v, decimals) {
        if (v === null || v === undefined || v === '') return '';
        const n = Number(v);
        if (!Number.isFinite(n)) return '';
        return typeof decimals === 'number' ? n.toFixed(decimals) : String(n);
    }

    function csvCell(v) {
        if (v === null || v === undefined) return '';
        const s = String(v);
        if (s.includes(',') || s.includes('"') || s.includes('\n')) {
            return '"' + s.replace(/"/g, '""') + '"';
        }
        return s;
    }

    function headerRow() {
        return STUDY_COLUMNS.join(',');
    }

    function formatRow(rec) {
        const r = rec || {};
        const a = r.analysis || {};
        const b = r.bio || {};
        const vals = [
            fmtNum(r.t_ms, 2),
            r.phase || '',
            r.state !== undefined ? r.state : (a.state || ''),
            fmtNum(r.level !== undefined ? r.level : a.level, 4),
            fmtNum(r.tonality !== undefined ? r.tonality : a.tonality, 4),
            fmtNum(r.centroidHz !== undefined ? r.centroidHz : a.centroidHz, 2),
            fmtNum(r.lowRatio !== undefined ? r.lowRatio : a.lowRatio, 4),
            fmtNum(r.midRatio !== undefined ? r.midRatio : a.midRatio, 4),
            fmtNum(r.highRatio !== undefined ? r.highRatio : a.highRatio, 4),
            r.vowelStage !== undefined ? (r.vowelStage || '') : (a.vowelStage || ''),
            fmtNum(r.ringCharge_s, 3),
            fmtNum(r.rings, 0),
            fmtNum(r.bpm_shown, 1),
            fmtNum(r.bpm_live !== undefined ? r.bpm_live : (b.bpm > 0 ? b.bpm : ''), 1),
            fmtNum(r.confidence !== undefined ? r.confidence : (b.confidence != null ? b.confidence : ''), 3),
            r.hr_live ? '1' : '0',
            fmtNum(r.targetHR !== undefined ? r.targetHR : b.targetHR, 1),
            fmtNum(r.restHR !== undefined ? r.restHR : b.restHR, 1),
            r.input || ''
        ];
        return vals.map(csvCell).join(',');
    }

    function formatSpectraRow(tMs, bins) {
        const parts = [fmtNum(tMs, 2)];
        const arr = bins || [];
        for (let i = 0; i < arr.length; i++) {
            const v = Number(arr[i]);
            parts.push(Number.isFinite(v) ? String(Math.max(0, Math.min(255, Math.round(v)))) : '0');
        }
        return parts.join(',');
    }

    function sanitizeCode(raw, fallback) {
        const clean = String(raw || '').trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32);
        return clean || (fallback || '');
    }

    function parseQueryMap(searchStr) {
        const out = {};
        const str = String(searchStr || '').replace(/^\?/, '');
        if (!str) return out;
        for (const pair of str.split('&')) {
            if (!pair) continue;
            const eq = pair.indexOf('=');
            const rawK = eq >= 0 ? pair.slice(0, eq) : pair;
            const rawV = eq >= 0 ? pair.slice(eq + 1) : '';
            try {
                const k = decodeURIComponent(rawK.replace(/\+/g, ' '));
                const v = decodeURIComponent(rawV.replace(/\+/g, ' '));
                out[k] = v;
            } catch (_) {}
        }
        return out;
    }

    function parseStudyParams(searchStr) {
        const map = parseQueryMap(searchStr);
        const code = sanitizeCode(map.study, '');
        if (!code) return null;
        const condition = sanitizeCode(map.condition, 'cooldown');
        const collector = (map.collector || '').trim();
        return { participantCode: code, condition, collector };
    }

    function buildFilename(participantCode, condition, suffix, dateObj) {
        const d = dateObj || new Date();
        const pad = (n) => String(n).padStart(2, '0');
        const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
        const code = sanitizeCode(participantCode, 'STUDY');
        const cond = sanitizeCode(condition, 'cooldown');
        return `${code}_sanctuary_${cond}_${stamp}${suffix || '.csv'}`;
    }

    function buildForwardQuery(hubSearchStr) {
        const parsed = parseStudyParams(hubSearchStr);
        if (!parsed) return '';
        const parts = [`study=${encodeURIComponent(parsed.participantCode)}`];
        if (parsed.condition && parsed.condition !== 'cooldown') parts.push(`condition=${encodeURIComponent(parsed.condition)}`);
        if (parsed.collector) parts.push(`collector=${encodeURIComponent(parsed.collector)}`);
        return '?' + parts.join('&');
    }

    const StudyLogger = {
        STUDY_COLUMNS,
        headerRow,
        formatRow,
        formatSpectraRow,
        parseStudyParams,
        buildFilename,
        buildForwardQuery
    };

    root.StudyLogger = StudyLogger;
    if (typeof module !== 'undefined' && module.exports) module.exports = StudyLogger;
})(typeof window !== 'undefined' ? window : globalThis);
