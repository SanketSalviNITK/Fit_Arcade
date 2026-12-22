#!/usr/bin/env node
/**
 * FIT-ARCADE Automated Game Compatibility & Security Checker.
 *
 * Runs locally (`npm run verify:games`) and in GitHub Actions on every PR.
 * Validates:
 *   1. Registry integrity (every entry in js/games-registry.js exists in games/,
 *      community entries include valid author credit metadata).
 *   2. Motion-seam compatibility (loads ../js/motion-bridge.js and declares
 *      window.MOTION_MAP using only the 22 canonical MotionBus discrete events).
 *   3. Security rules (strictly enforced on all `community: true` games,
 *      games/_template.html, and any file passed via --strict <path>):
 *        - Max file size <= 2 MB
 *        - No network exfiltration (fetch, XMLHttpRequest, WebSocket, sendBeacon)
 *        - No camera/mic access (getUserMedia, navigator.mediaDevices)
 *        - No parent DOM / cookie / dynamic eval access
 *        - External <script src> restricted to allowlisted engine CDNs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

export const MAX_COMMUNITY_HTML_BYTES = 2 * 1024 * 1024; // 2 MB

export const ALLOWED_CDN_PREFIXES = [
    'https://cdn.jsdelivr.net/npm/phaser@',
    'https://cdnjs.cloudflare.com/ajax/libs/three.js/',
    'https://unpkg.com/three@'
];

export const SECURITY_RULES = [
    { id: 'no-fetch',        re: /\bfetch\s*\(/,                    msg: 'Disallowed network call: fetch()' },
    { id: 'no-xhr',          re: /\bXMLHttpRequest\b/,              msg: 'Disallowed network call: XMLHttpRequest' },
    { id: 'no-websocket',    re: /\bnew\s+WebSocket\b/,             msg: 'Disallowed network call: WebSocket' },
    { id: 'no-beacon',       re: /\bsendBeacon\s*\(/,               msg: 'Disallowed network call: navigator.sendBeacon()' },
    { id: 'no-media',        re: /\bgetUserMedia\b|\bnavigator\.mediaDevices\b/, msg: 'Games must not access camera/mic directly; use MotionBridge' },
    { id: 'no-cookie',       re: /\bdocument\.cookie\b/,            msg: 'Disallowed access to document.cookie' },
    { id: 'no-parent-dom',   re: /\b(?:window\.)?(?:parent|top)\.(?:document|localStorage|sessionStorage)\b/, msg: 'Disallowed parent/top DOM or storage access' },
    { id: 'no-eval',         re: /\beval\s*\(|\bnew\s+Function\s*\(/, msg: 'Disallowed dynamic code execution (eval / new Function)' },
    { id: 'no-js-url',       re: /javascript\s*:/i,                 msg: 'Disallowed javascript: URL' },
    { id: 'no-nested-iframe', re: /<\s*iframe\b/i,                  msg: 'Disallowed nested <iframe> element' }
];

export function loadCanonicalEvents(rootDir = ROOT) {
    const code = fs.readFileSync(path.join(rootDir, 'js', 'motion-bus.js'), 'utf8');
    const sandbox = { console, window: {}, globalThis: {}, setTimeout, clearTimeout };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    vm.runInNewContext(code + '\nglobalThis.__MotionBusClass = MotionBus;', sandbox);
    const bus = new sandbox.__MotionBusClass();
    return new Set(Object.keys(bus.edgeMap));
}

export function loadRegistry(rootDir = ROOT) {
    const code = fs.readFileSync(path.join(rootDir, 'js', 'games-registry.js'), 'utf8');
    const sandbox = { console, window: {}, globalThis: {} };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    vm.runInNewContext(code, sandbox);
    return sandbox.GamesRegistry;
}

/** Extract top-level keys declared in window.MOTION_MAP = { ... } */
export function extractMotionMapKeys(html) {
    const m = html.match(/window\.MOTION_MAP\s*=\s*\{([\s\S]*?)\};/);
    if (!m) return null;
    const body = m[1];
    // Strip JS comments before matching keys
    const clean = body.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    const keys = [];
    const keyRe = /(?:^|[{,\n])\s*(?:['"]([A-Za-z0-9_]+)['"]|([A-Za-z_][A-Za-z0-9_]*))\s*:\s*\{/g;
    let km;
    while ((km = keyRe.exec(clean)) !== null) {
        keys.push(km[1] || km[2]);
    }
    return keys;
}

/** Audit a single game HTML string for compatibility + optional strict security rules. */
export function auditGameHtml(html, { canonicalEvents, strictSecurity = true, byteSize = Buffer.byteLength(html, 'utf8') } = {}) {
    const errors = [];
    const warnings = [];
    const events = canonicalEvents || loadCanonicalEvents();

    // 1. Compatibility: bridge import + MOTION_MAP
    if (!/<script[^>]+src=["']\.\.\/js\/motion-bridge\.js["']/i.test(html)) {
        errors.push('Missing required <script src="../js/motion-bridge.js"></script> import.');
    }
    const mapKeys = extractMotionMapKeys(html);
    if (!mapKeys || mapKeys.length === 0) {
        errors.push('Missing or empty window.MOTION_MAP declaration.');
    } else {
        for (const k of mapKeys) {
            if (!events.has(k)) {
                errors.push(`Unknown MOTION_MAP event "${k}". Must be one of the 22 canonical MotionBus events.`);
            }
        }
    }

    // 2. Security rules (strict on community games, template, and PR targets)
    if (strictSecurity) {
        if (byteSize > MAX_COMMUNITY_HTML_BYTES) {
            errors.push(`HTML file exceeds ${(MAX_COMMUNITY_HTML_BYTES / 1048576).toFixed(1)} MB limit (${byteSize} bytes).`);
        }

        // Strip HTML comments before checking JS/HTML security patterns
        const noHtmlComments = html.replace(/<!--[\s\S]*?-->/g, '');
        for (const rule of SECURITY_RULES) {
            if (rule.re.test(noHtmlComments)) {
                errors.push(`[${rule.id}] ${rule.msg}`);
            }
        }

        // Check every <script src="..."> URL
        const scriptSrcRe = /<script[^>]+src=["']([^"']+)["']/gi;
        let sm;
        while ((sm = scriptSrcRe.exec(noHtmlComments)) !== null) {
            const src = sm[1].trim();
            const isLocal = /^\.\.\/js\/[A-Za-z0-9_./-]+\.js$/.test(src) && !src.includes('..', 3);
            const isAllowedCdn = ALLOWED_CDN_PREFIXES.some((p) => src.startsWith(p));
            if (!isLocal && !isAllowedCdn) {
                errors.push(`[script-allowlist] Disallowed external script src: "${src}"`);
            }
        }
    }

    return { ok: errors.length === 0, errors, warnings, mapKeys: mapKeys || [] };
}

export function auditRepository(rootDir = ROOT, extraStrictFiles = []) {
    const canonicalEvents = loadCanonicalEvents(rootDir);
    const registry = loadRegistry(rootDir);
    const results = [];
    let allOk = true;

    const strictSet = new Set(extraStrictFiles.map((f) => f.replace(/\\/g, '/')));

    // Audit every registered game
    for (const g of registry.GAMES) {
        const rel = g.file.replace(/\\/g, '/');
        const full = path.join(rootDir, rel);
        const errs = [];

        if (!rel.startsWith('games/') || rel.includes('..')) {
            errs.push(`Invalid registry file path "${rel}" (must live inside games/).`);
        } else if (!fs.existsSync(full)) {
            errs.push(`Registered game file does not exist: ${rel}`);
        }

        if (g.community) {
            if (!g.author || !String(g.author.name || '').trim()) {
                errs.push(`Community game "${rel}" must declare author.name in js/games-registry.js.`);
            }
            if (g.author && g.author.url && !/^https:\/\/[^\s"'<>]+$/i.test(String(g.author.url))) {
                errs.push(`Community game "${rel}" author.url must be a valid https:// URL.`);
            }
        }

        if (fs.existsSync(full)) {
            const html = fs.readFileSync(full, 'utf8');
            const strict = !!g.community || strictSet.has(rel);
            const res = auditGameHtml(html, {
                canonicalEvents,
                strictSecurity: strict,
                byteSize: fs.statSync(full).size
            });
            errs.push(...res.errors);
        }

        if (errs.length) allOk = false;
        results.push({ file: rel, community: !!g.community, ok: errs.length === 0, errors: errs });
    }

    // Always strictly audit the starter template so contributors start from a compliant file
    const tplRel = 'games/_template.html';
    const tplFull = path.join(rootDir, tplRel);
    if (fs.existsSync(tplFull)) {
        const html = fs.readFileSync(tplFull, 'utf8');
        const res = auditGameHtml(html, { canonicalEvents, strictSecurity: true, byteSize: fs.statSync(tplFull).size });
        if (!res.ok) allOk = false;
        results.push({ file: tplRel, community: true, ok: res.ok, errors: res.errors });
    }

    return { ok: allOk, results };
}

// CLI execution
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
    const strictFiles = [];
    for (let i = 2; i < process.argv.length; i++) {
        if (process.argv[i] === '--strict' && process.argv[i + 1]) {
            strictFiles.push(process.argv[++i]);
        }
    }
    const report = auditRepository(ROOT, strictFiles);
    for (const r of report.results) {
        const tag = r.ok ? 'PASS' : 'FAIL';
        const kind = r.community ? 'community/strict' : 'official';
        console.log(`[${tag}] ${r.file} (${kind})`);
        for (const e of r.errors) console.error(`       - ${e}`);
    }
    if (!report.ok) {
        console.error('\nGame compatibility & security check FAILED.');
        process.exit(1);
    }
    console.log(`\nAll ${report.results.length} games passed compatibility & security checks.`);
}
