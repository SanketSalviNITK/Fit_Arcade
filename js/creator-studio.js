/**
 * CreatorStudio — In-app Community Game Developer Portal, 16-Bit Sprite & Theme Kit,
 * Visual Motion Mapper, Live Security & Compatibility Scanner, Maintainer Review Queue,
 * Sandboxed srcdoc Launcher, and Visitor Play/Rating Analytics.
 *
 * Works zero-server via Google Sheets Apps Script (`Code.gs` CommunityGames & GameRatings tabs)
 * with a complete local-device vault fallback when Sheets is not yet connected.
 */
(function (root) {
    const LOCAL_GAMES_KEY = 'fitarcade.communityGames';
    const LOCAL_STATS_KEY = 'fitarcade.gameStats';
    const LOCAL_RATINGS_KEY = 'fitarcade.gameRatings';
    const MAX_SHEETS_HTML_CHARS = 48000;

    // 22 canonical MotionBus discrete events + hold posture states for the visual Motion Mapper
    const CANONICAL_MOTIONS = [
        { event: 'jump',            state: 'isJumping',           label: 'Jump',              defaultType: 'tap',  defaultKey: 'Space',      keyCode: 32, key: ' ' },
        { event: 'squat',           state: 'isSquatting',         label: 'Squat / Duck',      defaultType: 'hold', defaultKey: 'ArrowDown',  keyCode: 40, key: 'ArrowDown' },
        { event: 'armFlap',         state: 'isArmFlap',           label: 'Arm Flap (T-Pose)', defaultType: 'tap',  defaultKey: 'Space',      keyCode: 32, key: ' ' },
        { event: 'latPull',         state: 'isLatPull',           label: 'Lat Pull-Down',     defaultType: 'tap',  defaultKey: 'ArrowUp',    keyCode: 38, key: 'ArrowUp' },
        { event: 'armsOverhead',    state: 'isArmsOverhead',      label: 'Arms Overhead',     defaultType: 'tap',  defaultKey: 'ArrowUp',    keyCode: 38, key: 'ArrowUp' },
        { event: 'pushup',          state: 'isPushingFront',      label: 'Superman Thrust',   defaultType: 'tap',  defaultKey: 'Space',      keyCode: 32, key: ' ' },
        { event: 'leanLeft',        state: 'isLeaningLeft',       label: 'Lean Left',         defaultType: 'hold', defaultKey: 'ArrowLeft',  keyCode: 37, key: 'ArrowLeft' },
        { event: 'leanRight',       state: 'isLeaningRight',      label: 'Lean Right',        defaultType: 'hold', defaultKey: 'ArrowRight', keyCode: 39, key: 'ArrowRight' },
        { event: 'punchLeft',       state: 'isPunchingLeft',      label: 'Left Jab',          defaultType: 'tap',  defaultKey: 'ArrowLeft',  keyCode: 37, key: 'ArrowLeft' },
        { event: 'punchRight',      state: 'isPunchingRight',     label: 'Right Jab',         defaultType: 'tap',  defaultKey: 'ArrowRight', keyCode: 39, key: 'ArrowRight' },
        { event: 'crossPunchLeft',  state: 'isCrossPunchingLeft', label: 'Cross Punch Left',  defaultType: 'tap',  defaultKey: 'KeyJ',       keyCode: 74, key: 'j' },
        { event: 'crossPunchRight', state: 'isCrossPunchingRight',label: 'Cross Punch Right', defaultType: 'tap',  defaultKey: 'KeyL',       keyCode: 76, key: 'l' },
        { event: 'uppercutLeft',    state: 'isUppercutLeft',      label: 'Uppercut Left',     defaultType: 'tap',  defaultKey: 'KeyQ',       keyCode: 81, key: 'q' },
        { event: 'uppercutRight',   state: 'isUppercutRight',     label: 'Uppercut Right',    defaultType: 'tap',  defaultKey: 'KeyE',       keyCode: 69, key: 'e' },
        { event: 'kickLeft',        state: 'isKickingLeft',       label: 'Kick Left',         defaultType: 'tap',  defaultKey: 'KeyA',       keyCode: 65, key: 'a' },
        { event: 'kickRight',       state: 'isKickingRight',      label: 'Kick Right',        defaultType: 'tap',  defaultKey: 'KeyD',       keyCode: 68, key: 'd' },
        { event: 'guard',           state: 'isGuarding',          label: 'Guard Block',       defaultType: 'hold', defaultKey: 'KeyG',       keyCode: 71, key: 'g' },
        { event: 'wideStance',      state: 'isWideStance',        label: 'Wide Sumo Stance',  defaultType: 'hold', defaultKey: 'ArrowDown',  keyCode: 40, key: 'ArrowDown' },
        { event: 'highKneeLeft',    state: 'isHighKneeLeft',      label: 'High Knee Left',    defaultType: 'tap',  defaultKey: 'ArrowUp',    keyCode: 38, key: 'ArrowUp' },
        { event: 'highKneeRight',   state: 'isHighKneeRight',     label: 'High Knee Right',   defaultType: 'tap',  defaultKey: 'ArrowUp',    keyCode: 38, key: 'ArrowUp' },
        { event: 'curlingLeft',     state: 'isCurlingLeft',       label: 'Bicep Curl Left',   defaultType: 'tap',  defaultKey: 'KeyZ',       keyCode: 90, key: 'z' },
        { event: 'curlingRight',    state: 'isCurlingRight',      label: 'Bicep Curl Right',  defaultType: 'tap',  defaultKey: 'KeyC',       keyCode: 67, key: 'c' }
    ];
    const CANONICAL_SET = new Set(CANONICAL_MOTIONS.map((m) => m.event));

    // Official 16-Bit Cyberpunk Sprite & Theme Kit (ensures cohesive aesthetic across community games)
    const SPRITE_KIT = {
        palette: [
            { name: 'Void Navy',   hex: '#070b14', usage: 'Stage canvas & deep shadows' },
            { name: 'Neon Cyan',   hex: '#00e5ff', usage: 'Hero energy, rings, HUD highlights' },
            { name: 'Cyber Pink',  hex: '#ff2a6d', usage: 'Hazards, lasers, boss weakpoints' },
            { name: 'Arcade Gold', hex: '#ffb800', usage: 'Collectibles, XP orbs, shields' },
            { name: 'Bio Emerald', hex: '#22e58b', usage: 'Recovery, calm states, success' }
        ],
        heroSheet: {
            title: 'Nova 26-Action Master Sprite Sheet',
            path: 'assets/sprites/hero/nova_master_sheet.png',
            helper: '../js/hero-sprites.js',
            desc: 'Unified 16-bit protagonist sheet (4-column atlas, 26 exercise & combat animations: idle, run, jump, squat, jab, uppercut, kick, guard, climb, superman, meditate).'
        },
        backdrops: [
            { id: 'rooftop',   name: 'Neon Rooftop Skyline',  path: 'assets/sprites/rooftop/city_mid.png',          accent: '#00e5ff' },
            { id: 'brawler',   name: 'Cyber Alley Street',    path: 'assets/sprites/brawler/street_bg.png',         accent: '#ff2a6d' },
            { id: 'climber',   name: 'Megastructure Shaft',   path: 'assets/sprites/climber/climber_bg_neon.png',   accent: '#ffb800' },
            { id: 'rope',      name: 'Industrial Smog Chasm', path: 'assets/sprites/rope/chasm_bg.png',             accent: '#22e58b' },
            { id: 'train',     name: 'Speeding Metro Tunnel', path: 'assets/sprites/train/train_bg_tunnel.png',     accent: '#ff6a00' },
            { id: 'jetpack',   name: 'Cyber Moon Skyline',    path: 'assets/sprites/jetpack/jetpack_bg_sky.png',    accent: '#00e5ff' },
            { id: 'boss',      name: 'VEX-9 Mainframe Core',  path: 'assets/sprites/boss/mainframe_bg.png',         accent: '#ff2a6d' },
            { id: 'sanctuary', name: 'Resonance Sanctuary',   path: 'assets/sprites/sanctuary/sanctuary_bg.png',    accent: '#22e58b' }
        ]
    };

    const ALLOWED_CDN_PREFIXES = [
        'https://cdn.jsdelivr.net/npm/phaser@',
        'https://cdnjs.cloudflare.com/ajax/libs/three.js/',
        'https://unpkg.com/three@'
    ];

    const SECURITY_RULES = [
        { id: 'no-fetch',         re: /\bfetch\s*\(/,                    msg: 'Disallowed network call: fetch()' },
        { id: 'no-xhr',           re: /\bXMLHttpRequest\b/,              msg: 'Disallowed network call: XMLHttpRequest' },
        { id: 'no-websocket',     re: /\bnew\s+WebSocket\b/,             msg: 'Disallowed network call: WebSocket' },
        { id: 'no-beacon',        re: /\bsendBeacon\s*\(/,               msg: 'Disallowed network call: navigator.sendBeacon()' },
        { id: 'no-media',         re: /\bgetUserMedia\b|\bnavigator\.mediaDevices\b/, msg: 'Direct camera/mic access blocked; use MotionBridge' },
        { id: 'no-cookie',        re: /\bdocument\.cookie\b/,            msg: 'Disallowed document.cookie access' },
        { id: 'no-parent-dom',    re: /\b(?:window\.)?(?:parent|top)\.(?:document|localStorage|sessionStorage)\b/, msg: 'Disallowed parent/top DOM or storage access' },
        { id: 'no-eval',          re: /\beval\s*\(|\bnew\s+Function\s*\(/, msg: 'Disallowed eval() / new Function()' },
        { id: 'no-js-url',        re: /javascript\s*:/i,                 msg: 'Disallowed javascript: URL' },
        { id: 'no-nested-iframe', re: /<\s*iframe\b/i,                   msg: 'Disallowed nested <iframe> element' }
    ];

    function extractMotionMapKeys(html) {
        const m = String(html || '').match(/window\.MOTION_MAP\s*=\s*\{([\s\S]*?)\};/);
        if (!m) return null;
        const clean = m[1].replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
        const keys = [];
        const re = /(?:^|[{,\n])\s*(?:['"]([A-Za-z0-9_]+)['"]|([A-Za-z_][A-Za-z0-9_]*))\s*:\s*\{/g;
        let km;
        while ((km = re.exec(clean)) !== null) keys.push(km[1] || km[2]);
        return keys;
    }

    /** In-browser mirror of scripts/verify-community-game.mjs */
    function auditSubmissionHtml(html) {
        const src = String(html || '');
        const errors = [];
        const charLen = src.length;

        if (charLen < 80) errors.push('Game HTML is empty or too short.');
        if (charLen > MAX_SHEETS_HTML_CHARS) {
            errors.push(`Game HTML exceeds ${MAX_SHEETS_HTML_CHARS.toLocaleString()} char zero-server limit (${charLen.toLocaleString()} chars). For larger bundles, submit via GitHub PR.`);
        }
        if (!/<script[^>]+src=["']\.\.\/js\/motion-bridge\.js["']/i.test(src)) {
            errors.push('Missing required <script src="../js/motion-bridge.js"></script> import.');
        }

        const mapKeys = extractMotionMapKeys(src);
        if (!mapKeys || mapKeys.length === 0) {
            errors.push('Missing or empty window.MOTION_MAP = { ... }; declaration.');
        } else {
            for (const k of mapKeys) {
                if (!CANONICAL_SET.has(k)) {
                    errors.push(`Unknown MOTION_MAP event "${k}" — must be one of the 22 canonical motions.`);
                }
            }
        }

        const stripped = src.replace(/<!--[\s\S]*?-->/g, '');
        for (const rule of SECURITY_RULES) {
            if (rule.re.test(stripped)) errors.push(`[${rule.id}] ${rule.msg}`);
        }

        const scriptSrcRe = /<script[^>]+src=["']([^"']+)["']/gi;
        let sm;
        while ((sm = scriptSrcRe.exec(stripped)) !== null) {
            const url = sm[1].trim();
            const isLocal = /^\.\.\/js\/[A-Za-z0-9_./-]+\.js$/.test(url) && !url.includes('..', 3);
            const isCdn = ALLOWED_CDN_PREFIXES.some((p) => url.startsWith(p));
            if (!isLocal && !isCdn) errors.push(`[script-allowlist] Disallowed external script: "${url}"`);
        }

        return { ok: errors.length === 0, errors, mapKeys: mapKeys || [], charLen };
    }

    /** Wrap approved community HTML with <base> + strict CSP for <iframe sandbox="allow-scripts"> srcdoc execution. */
    function prepareSandboxedHtml(rawHtml, baseHref) {
        const base = String(baseHref || (typeof location !== 'undefined' ? (location.origin + location.pathname.replace(/[^/]*$/, '') + 'games/') : 'http://localhost/games/'));
        const csp = "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://unpkg.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'none'; object-src 'none'; frame-src 'none';";
        const inject = `\n<base href="${base}">\n<meta http-equiv="Content-Security-Policy" content="${csp}">\n`;
        const src = String(rawHtml || '');
        if (/<head[^>]*>/i.test(src)) {
            return src.replace(/<head[^>]*>/i, (m) => m + inject);
        }
        return `<!DOCTYPE html><html><head>${inject}</head><body>${src}</body></html>`;
    }

    /** Generate a cohesive 16-bit cyberpunk starter game pre-loaded with Nova + chosen backdrop + MOTION_MAP. */
    function generateThematicStarter(opts) {
        const o = opts || {};
        const title = String(o.title || 'Neon Pulse Dash').replace(/[<>"]/g, '');
        const backdrop = String(o.backdrop || 'assets/sprites/rooftop/city_mid.png');
        const accent = String(o.accent || '#00e5ff');
        const mappings = (Array.isArray(o.mappings) && o.mappings.length)
            ? o.mappings
            : [
                { event: 'jump',  type: 'tap',  code: 'Space',     keyCode: 32, key: ' ',         state: 'isJumping' },
                { event: 'squat', type: 'hold', code: 'ArrowDown', keyCode: 40, key: 'ArrowDown', state: 'isSquatting' }
            ];

        const mapLines = mappings.map((m) => {
            const spec = CANONICAL_MOTIONS.find((c) => c.event === m.event) || CANONICAL_MOTIONS[0];
            const t = m.type || spec.defaultType;
            const code = m.code || spec.defaultKey;
            const kc = Number(m.keyCode) || spec.keyCode;
            const key = m.key !== undefined ? m.key : spec.key;
            if (t === 'hold') {
                return `    ${spec.event}: { type: 'hold', code: '${code}', keyCode: ${kc}, key: '${key}', state: '${spec.state}' }`;
            }
            return `    ${spec.event}: { type: 'tap', code: '${code}', keyCode: ${kc}, key: '${key}' }`;
        }).join(',\n');

        return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title} — FIT-ARCADE Community Stage</title>
<script>
  window.MOTION_MAP = {
${mapLines}
  };
</script>
<script src="../js/motion-bridge.js"></script>
<script src="../js/hero-sprites.js"></script>
<style>
  html, body { margin: 0; height: 100%; background: #070b14; display: flex; align-items: center; justify-content: center; overflow: hidden; }
  canvas { width: 100%; max-width: 960px; aspect-ratio: 4 / 3; image-rendering: pixelated; border: 2px solid #22304d; }
</style>
</head>
<body>
<canvas id="c" width="640" height="480"></canvas>
<script>
(function () {
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  const bg = new Image();
  bg.src = '../${backdrop}';
  const GROUND = 395;
  const player = { x: 110, y: GROUND, vy: 0, ducking: false, action: 'run', timer: 0 };
  let obstacles = [], score = 0, over = false, paused = false, spawnIn = 1.2, last = performance.now();

  addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      if (over) return restart();
      if (player.y >= GROUND) { player.vy = -520; player.action = 'jump'; }
    }
    if (e.code === 'ArrowDown') { player.ducking = true; player.action = 'squat'; }
  });
  addEventListener('keyup', (e) => {
    if (e.code === 'ArrowDown') { player.ducking = false; player.action = 'run'; }
  });

  if (window.MotionBridge) window.MotionBridge.onPause((p) => { paused = !!p; last = performance.now(); });

  function restart() { obstacles = []; score = 0; over = false; spawnIn = 1.2; player.y = GROUND; player.vy = 0; player.action = 'run'; }
  function spawn() {
    const high = Math.random() < 0.45;
    obstacles.push({ x: 660, w: 28, h: high ? 34 : 44, y: high ? GROUND - 88 : GROUND - 44, high });
  }

  function step(dt) {
    const speed = 250 * (window.MOTION_DIFFICULTY || 1);
    player.timer += dt;
    player.vy += 1350 * dt;
    player.y = Math.min(GROUND, player.y + player.vy * dt);
    if (player.y >= GROUND) { player.vy = 0; if (!player.ducking) player.action = 'run'; }
    spawnIn -= dt;
    if (spawnIn <= 0) { spawn(); spawnIn = 1.15 + Math.random() * 0.8; }
    const ph = player.ducking ? 46 : 82;
    const top = player.y - ph;
    for (const o of obstacles) {
      o.x -= speed * dt;
      if (o.x < player.x + 28 && o.x + o.w > player.x - 16 && o.y < player.y && o.y + o.h > top) {
        over = true;
        if (window.MotionBridge) window.MotionBridge.reportGameOver(Math.floor(score));
        return;
      }
    }
    obstacles = obstacles.filter((o) => o.x > -40);
    score += dt * 15;
  }

  function draw() {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#070b14'; ctx.fillRect(0, 0, 640, 480);
    if (bg.complete && bg.naturalWidth > 0) {
      ctx.globalAlpha = 0.65;
      ctx.drawImage(bg, 0, 0, 640, 480);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#0f172a'; ctx.fillRect(0, GROUND, 640, 85);
    ctx.fillStyle = '${accent}'; ctx.fillRect(0, GROUND, 640, 3);

    // Render thematic 16-bit Nova hero (falls back to neon silhouette while loading)
    if (window.HeroSprites && typeof HeroSprites.drawCanvas === 'function') {
      HeroSprites.drawCanvas(ctx, player.action, player.timer, player.x, player.y, { scale: 1.0, sheetUrl: '../assets/sprites/hero/nova_master_sheet.png' });
    } else {
      const ph = player.ducking ? 46 : 82;
      ctx.fillStyle = '${accent}'; ctx.fillRect(player.x - 16, player.y - ph, 34, ph);
    }

    for (const o of obstacles) {
      ctx.fillStyle = o.high ? '#ff2a6d' : '#ffb800';
      ctx.fillRect(o.x, o.y, o.w, o.h);
    }
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 16px monospace';
    ctx.fillText('${title.toUpperCase()}   SCORE ' + Math.floor(score), 16, 28);
    if (over) {
      ctx.fillStyle = 'rgba(7,11,20,0.78)'; ctx.fillRect(140, 180, 360, 90);
      ctx.fillStyle = '#ffb800'; ctx.font = 'bold 20px monospace';
      ctx.fillText('GAME OVER — JUMP / SPACE', 178, 232);
    }
  }

  let rep = 0;
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!paused && !over) {
      step(dt);
      rep += dt;
      if (rep > 0.25 && window.MotionBridge) { window.MotionBridge.reportScore(Math.floor(score)); rep = 0; }
    }
    draw();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`;
    }

    // ---- Local storage helpers (zero-server fallback & offline cache) ----
    function _ls(storage) {
        return storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    }

    function loadLocalGames(storage) {
        const ls = _ls(storage);
        if (!ls) return [];
        try {
            const arr = JSON.parse(ls.getItem(LOCAL_GAMES_KEY) || '[]');
            return Array.isArray(arr) ? arr : [];
        } catch (_) { return []; }
    }

    function saveLocalGames(list, storage) {
        const ls = _ls(storage);
        try { if (ls) ls.setItem(LOCAL_GAMES_KEY, JSON.stringify(list || [])); } catch (_) {}
    }

    function loadLocalStats(storage) {
        const ls = _ls(storage);
        if (!ls) return {};
        try { return JSON.parse(ls.getItem(LOCAL_STATS_KEY) || '{}') || {}; } catch (_) { return {}; }
    }

    function saveLocalStats(map, storage) {
        const ls = _ls(storage);
        try { if (ls) ls.setItem(LOCAL_STATS_KEY, JSON.stringify(map || {})); } catch (_) {}
    }

    function loadLocalRatings(storage) {
        const ls = _ls(storage);
        if (!ls) return [];
        try {
            const arr = JSON.parse(ls.getItem(LOCAL_RATINGS_KEY) || '[]');
            return Array.isArray(arr) ? arr : [];
        } catch (_) { return []; }
    }

    function saveLocalRatings(list, storage) {
        const ls = _ls(storage);
        try { if (ls) ls.setItem(LOCAL_RATINGS_KEY, JSON.stringify(list || [])); } catch (_) {}
    }

    function _sheetsConfigured(storage) {
        return typeof SheetsBackend !== 'undefined' && SheetsBackend.isConfigured(_ls(storage));
    }

    async function _sheetsGet(params, storage) {
        const ls = _ls(storage);
        const cfg = SheetsBackend.loadConfig(ls);
        const qs = new URLSearchParams(params);
        if (cfg.token) qs.set('token', cfg.token);
        const fetchFn = SheetsBackend._fetchImpl || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
        if (!fetchFn) throw new Error('fetch unavailable');
        const res = await fetchFn(`${cfg.endpointUrl}?${qs.toString()}`, { method: 'GET' });
        const data = await res.json();
        if (!data || data.ok === false) throw new Error((data && data.error) || 'Sheets request failed');
        return data;
    }

    // ---- Public Creator Studio API ----

    async function submitGame(entry, storage) {
        const ls = _ls(storage);
        const audit = auditSubmissionHtml(entry && entry.codeHtml);
        if (!audit.ok) return { ok: false, errors: audit.errors, error: audit.errors[0] };

        const authorUsername = String((entry && entry.authorUsername) || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);
        const title = String((entry && entry.title) || '').trim().slice(0, 48);
        if (authorUsername.length < 3) return { ok: false, error: 'Sign in with a developer account first.' };
        if (title.length < 2) return { ok: false, error: 'Enter a game title (at least 2 characters).' };

        const now = new Date().toISOString();
        const gameId = (entry && entry.gameId) || ('CG-' + Math.random().toString(36).slice(2, 10).toUpperCase());
        const controls = Array.isArray(entry.controls) && entry.controls.length
            ? entry.controls
            : audit.mapKeys.map((k) => {
                const m = CANONICAL_MOTIONS.find((c) => c.event === k) || { label: k, defaultKey: 'SPACE' };
                return { action: m.label, short: m.label.split(' ')[0], move: m.label, key: m.defaultKey.toUpperCase() };
            });

        const rec = {
            gameId,
            authorUsername,
            authorName: String(entry.authorName || authorUsername).trim().slice(0, 40),
            authorUrl: /^https:\/\/[^\s"'<>]+$/i.test(String(entry.authorUrl || '').trim()) ? String(entry.authorUrl).trim() : '',
            title,
            desc: String(entry.desc || 'Community-contributed FIT-ARCADE exergame.').trim().slice(0, 220),
            target: String(entry.target || 'Community Exergame').trim().slice(0, 40),
            banner: String(entry.banner || 'assets/sprites/rooftop/city_mid.png'),
            accent: String(entry.accent || '#a855f7'),
            primaryMove: audit.mapKeys[0] || 'jump',
            controls,
            status: 'pending',
            reviewNotes: '',
            plays: 0,
            ratingSum: 0,
            ratingCount: 0,
            avgRating: 0,
            submittedAt: now,
            updatedAt: now,
            codeHtml: String(entry.codeHtml)
        };

        if (_sheetsConfigured(ls)) {
            try {
                const r = await SheetsBackend._postPayload(Object.assign({}, rec, {
                    action: 'submit_game',
                    controlsJson: JSON.stringify(controls)
                }), ls);
                if (r.data && r.data.result && r.data.result.gameId) rec.gameId = r.data.result.gameId;
                return { ok: true, game: rec, mode: 'sheets' };
            } catch (err) {
                return { ok: false, error: err && err.message ? err.message : 'Sheets submission failed.' };
            }
        }

        const list = loadLocalGames(ls);
        const idx = list.findIndex((g) => g.gameId === rec.gameId && g.authorUsername === rec.authorUsername);
        if (idx >= 0) {
            rec.plays = list[idx].plays || 0;
            rec.ratingSum = list[idx].ratingSum || 0;
            rec.ratingCount = list[idx].ratingCount || 0;
            rec.avgRating = list[idx].avgRating || 0;
            rec.submittedAt = list[idx].submittedAt || now;
            list[idx] = rec;
        } else {
            list.unshift(rec);
        }
        saveLocalGames(list, ls);
        return { ok: true, game: rec, mode: 'local' };
    }

    async function reviewGame(gameId, status, reviewNotes, adminToken, storage) {
        const ls = _ls(storage);
        if (!['approved', 'changes_requested', 'rejected', 'pending'].includes(status)) {
            return { ok: false, error: 'Invalid status.' };
        }
        if (_sheetsConfigured(ls)) {
            try {
                const r = await SheetsBackend._postPayload({
                    action: 'review_game',
                    gameId,
                    status,
                    reviewNotes: String(reviewNotes || '').slice(0, 300),
                    adminToken: String(adminToken || '')
                }, ls);
                return { ok: true, result: r.data && r.data.result, mode: 'sheets' };
            } catch (err) {
                return { ok: false, error: err && err.message ? err.message : 'Review update failed.' };
            }
        }

        const list = loadLocalGames(ls);
        const item = list.find((g) => g.gameId === gameId);
        if (!item) return { ok: false, error: `Submission ${gameId} not found.` };
        item.status = status;
        item.reviewNotes = String(reviewNotes || '').slice(0, 300);
        item.updatedAt = new Date().toISOString();
        saveLocalGames(list, ls);
        return { ok: true, game: item, mode: 'local' };
    }

    async function getApprovedGames(storage) {
        const ls = _ls(storage);
        if (_sheetsConfigured(ls)) {
            try {
                const d = await _sheetsGet({ action: 'community_games' }, ls);
                return Array.isArray(d.games) ? d.games : [];
            } catch (_) { /* fall back to local cache */ }
        }
        return loadLocalGames(ls).filter((g) => g.status === 'approved');
    }

    async function getMySubmissions(username, storage) {
        const ls = _ls(storage);
        const u = String(username || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
        if (!u) return [];
        if (_sheetsConfigured(ls)) {
            try {
                const d = await _sheetsGet({ action: 'my_submissions', username: u }, ls);
                return Array.isArray(d.games) ? d.games : [];
            } catch (_) {}
        }
        return loadLocalGames(ls).filter((g) => g.authorUsername === u);
    }

    async function getAdminQueue(adminToken, storage) {
        const ls = _ls(storage);
        if (_sheetsConfigured(ls)) {
            const d = await _sheetsGet({ action: 'admin_queue', adminToken: String(adminToken || '') }, ls);
            return Array.isArray(d.games) ? d.games : [];
        }
        return loadLocalGames(ls);
    }

    async function recordPlay(gameKey, storage) {
        const ls = _ls(storage);
        if (!gameKey) return;
        const stats = loadLocalStats(ls);
        if (!stats[gameKey]) stats[gameKey] = { plays: 0, ratingSum: 0, ratingCount: 0, avgRating: 0 };
        stats[gameKey].plays += 1;
        saveLocalStats(stats, ls);

        const list = loadLocalGames(ls);
        const cg = list.find((g) => g.gameId === gameKey || `community:${g.gameId}` === gameKey);
        if (cg) {
            cg.plays = (cg.plays || 0) + 1;
            saveLocalGames(list, ls);
        }

        if (_sheetsConfigured(ls)) {
            const cleanId = String(gameKey).replace(/^community:/, '');
            SheetsBackend._postPayload({ action: 'record_play', gameId: cleanId }, ls).catch(() => {});
        }
        return stats[gameKey];
    }

    async function rateGame(gameKey, stars, comment, meta, storage) {
        const ls = _ls(storage);
        const s = Math.max(1, Math.min(5, Math.round(Number(stars) || 0)));
        if (!gameKey || s < 1 || s > 5) return { ok: false, error: 'Pick 1 to 5 stars.' };

        const stats = loadLocalStats(ls);
        if (!stats[gameKey]) stats[gameKey] = { plays: 0, ratingSum: 0, ratingCount: 0, avgRating: 0 };
        stats[gameKey].ratingSum = (stats[gameKey].ratingSum || 0) + s;
        stats[gameKey].ratingCount = (stats[gameKey].ratingCount || 0) + 1;
        stats[gameKey].avgRating = Math.round((stats[gameKey].ratingSum / stats[gameKey].ratingCount) * 10) / 10;
        saveLocalStats(stats, ls);

        const ratings = loadLocalRatings(ls);
        const inputMethod = (meta && meta.inputMethod) || 'click';
        ratings.unshift({
            timestamp: new Date().toISOString(),
            gameId: gameKey,
            stars: s,
            comment: String(comment || '').trim().slice(0, 240),
            nickname: (meta && meta.nickname) || 'PLAYER',
            inputMethod
        });
        saveLocalRatings(ratings.slice(0, 200), ls);

        const list = loadLocalGames(ls);
        const cg = list.find((g) => g.gameId === gameKey || `community:${g.gameId}` === gameKey);
        if (cg) {
            cg.ratingSum = (cg.ratingSum || 0) + s;
            cg.ratingCount = (cg.ratingCount || 0) + 1;
            cg.avgRating = Math.round((cg.ratingSum / cg.ratingCount) * 10) / 10;
            saveLocalGames(list, ls);
        }

        if (_sheetsConfigured(ls)) {
            const cleanId = String(gameKey).replace(/^community:/, '');
            try {
                await SheetsBackend._postPayload({
                    action: 'rate_game',
                    gameId: cleanId,
                    stars: s,
                    comment: String(comment || '').trim().slice(0, 240),
                    playerId: (meta && meta.playerId) || '',
                    nickname: (meta && meta.nickname) || 'PLAYER',
                    playMode: (meta && meta.playMode) || 'exergame',
                    inputMethod
                }, ls);
            } catch (_) {}
        }
        return { ok: true, stats: stats[gameKey], inputMethod };
    }

    async function getAllStats(storage) {
        const ls = _ls(storage);
        const merged = Object.assign({}, loadLocalStats(ls));
        if (_sheetsConfigured(ls)) {
            try {
                const d = await _sheetsGet({ action: 'game_stats' }, ls);
                if (d && d.stats) {
                    for (const [k, v] of Object.entries(d.stats)) {
                        const prev = merged[k] || { plays: 0, ratingCount: 0, avgRating: 0 };
                        merged[k] = {
                            plays: Math.max(prev.plays || 0, Number(v.plays) || 0),
                            ratingCount: Math.max(prev.ratingCount || 0, Number(v.ratingCount) || 0),
                            avgRating: (Number(v.ratingCount) || 0) >= (prev.ratingCount || 0)
                                ? (Number(v.avgRating) || 0)
                                : (prev.avgRating || 0)
                        };
                    }
                }
            } catch (_) {}
        }
        return merged;
    }

    async function getAdminOverview(adminToken, storage) {
        const ls = _ls(storage);
        if (_sheetsConfigured(ls)) {
            const d = await _sheetsGet({ action: 'admin_overview', adminToken: String(adminToken || '') }, ls);
            if (d && d.overview) return d.overview;
        }

        // Local-device overview aggregation (Developers, Study A participants, Players & Per-Game stats)
        const cGames = loadLocalGames(ls);
        const stats = loadLocalStats(ls);
        const ratings = loadLocalRatings(ls);
        let localAccounts = {};
        try { localAccounts = JSON.parse((ls && ls.getItem('fitarcade.localAccounts')) || '{}') || {}; } catch (_) {}
        let history = [];
        try { history = (typeof Store !== 'undefined' && Store.getHistory) ? Store.getHistory() : JSON.parse((ls && ls.getItem('fitarcade.history')) || '[]'); } catch (_) {}
        let bestScores = {};
        try { bestScores = (typeof Store !== 'undefined' && Store.getBestScores) ? Store.getBestScores() : JSON.parse((ls && ls.getItem('fitarcade.bestScores')) || '{}'); } catch (_) {}
        let progress = {};
        try { progress = (typeof Store !== 'undefined' && Store.getProgress) ? Store.getProgress() : JSON.parse((ls && ls.getItem('fitarcade.progress')) || '{}'); } catch (_) {}

        const devSubs = {};
        for (const g of cGames) {
            const u = g.authorUsername || '';
            if (!devSubs[u]) devSubs[u] = { submitted: 0, approved: 0, plays: 0 };
            devSubs[u].submitted += 1;
            if (g.status === 'approved') devSubs[u].approved += 1;
            devSubs[u].plays += g.plays || 0;
        }

        const hrRows = (history || []).filter((h) => Number(h.avgHR) > 0);
        const localAvgHR = hrRows.length ? Math.round(hrRows.reduce((a, h) => a + Number(h.avgHR), 0) / hrRows.length) : 0;
        const localPeakHR = (history || []).reduce((m, h) => Math.max(m, Number(h.peakHR) || 0), 0);
        const localReps = (history || []).reduce((a, h) => a + (Number(h.reps) || 0), 0);
        const localKcal = Math.round((history || []).reduce((a, h) => a + (Number(h.kcal) || 0), 0));

        const peopleMap = {};
        for (const acc of Object.values(localAccounts)) {
            const u = acc.username || '';
            const ds = devSubs[u] || { submitted: 0, approved: 0, plays: 0 };
            const roles = [];
            if (ds.submitted > 0) roles.push('developer');
            if (/^PUB-/i.test(String(acc.participantId || '').trim())) roles.push('open_research');
            else if (acc.participantId) roles.push('study_a');
            if (!roles.length) roles.push('player');
            peopleMap[u] = {
                playerId: acc.playerId || u,
                username: u,
                nickname: acc.nickname || u,
                participantId: acc.participantId || '',
                consentAcceptedAt: acc.consentAcceptedAt || '',
                roles,
                xp: Number(progress.xp) || 0,
                level: Number(progress.level) || 1,
                streak: Number(progress.streak) || 0,
                sessions: (history || []).length,
                reps: localReps,
                kcal: localKcal,
                avgHR: localAvgHR,
                peakHR: localPeakHR,
                gamesSubmitted: ds.submitted,
                gamesApproved: ds.approved,
                developerPlays: ds.plays,
                updatedAt: acc.createdAt || ''
            };
        }
        // Include any developer who submitted without a localAccounts entry
        for (const [u, ds] of Object.entries(devSubs)) {
            if (!u || peopleMap[u]) continue;
            peopleMap[u] = {
                playerId: u, username: u, nickname: u, participantId: '',
                roles: ['developer'], xp: 0, level: 1, streak: 0,
                sessions: 0, reps: 0, kcal: 0, avgHR: 0, peakHR: 0,
                gamesSubmitted: ds.submitted, gamesApproved: ds.approved, developerPlays: ds.plays, updatedAt: ''
            };
        }
        const people = Object.values(peopleMap);

        // Per-game table (official GamesRegistry + community games)
        const gameMap = {};
        const regGames = (typeof GamesRegistry !== 'undefined' && Array.isArray(GamesRegistry.GAMES)) ? GamesRegistry.GAMES : [];
        for (const rg of regGames) {
            const st = stats[rg.file] || { plays: 0, ratingCount: 0, avgRating: 0 };
            gameMap[rg.file] = {
                gameId: rg.file,
                title: rg.title,
                author: rg.author ? rg.author.name : 'FIT-ARCADE Official',
                community: !!rg.community,
                status: 'official',
                plays: st.plays || 0,
                ratingCount: st.ratingCount || 0,
                avgRating: st.avgRating || 0,
                handsFreeRatings: 0,
                topScore: Number(bestScores[rg.file]) || 0
            };
        }
        for (const cg of cGames) {
            const key = `community:${cg.gameId}`;
            const st = stats[key] || stats[cg.gameId] || {};
            gameMap[key] = {
                gameId: cg.gameId,
                title: cg.title,
                author: `@${cg.authorUsername}`,
                community: true,
                status: cg.status,
                plays: Math.max(cg.plays || 0, st.plays || 0),
                ratingCount: Math.max(cg.ratingCount || 0, st.ratingCount || 0),
                avgRating: (cg.ratingCount || 0) >= (st.ratingCount || 0) ? (cg.avgRating || 0) : (st.avgRating || 0),
                handsFreeRatings: 0,
                topScore: Number(bestScores[key]) || 0
            };
        }

        let totalRatings = 0;
        let totalStars = 0;
        let totalHandsFree = 0;
        for (const r of ratings) {
            const st = Number(r.stars) || 0;
            if (st < 1) continue;
            totalRatings++;
            totalStars += st;
            const hf = (r.inputMethod === 'clap' || r.inputMethod === 'gesture');
            if (hf) totalHandsFree++;
            const target = gameMap[r.gameId] || gameMap[`community:${r.gameId}`];
            if (target && hf) target.handsFreeRatings += 1;
        }

        const games = Object.values(gameMap);
        return {
            summary: {
                totalUsers: people.length,
                developers: people.filter((p) => p.roles.includes('developer')).length,
                studyAParticipants: people.filter((p) => p.roles.includes('study_a')).length,
                openResearchParticipants: people.filter((p) => p.roles.includes('open_research')).length,
                totalSessions: (history || []).length,
                totalReps: localReps,
                totalRatings,
                overallAvgRating: totalRatings > 0 ? Math.round((totalStars / totalRatings) * 10) / 10 : 0,
                handsFreeRatingPct: totalRatings > 0 ? Math.round((totalHandsFree / totalRatings) * 100) : 0
            },
            people,
            games,
            communityGames: cGames
        };
    }

    function adminPeopleToCSV(people) {
        const cols = ['username', 'nickname', 'participantId', 'consentAcceptedAt', 'roles', 'sessions', 'reps', 'kcal', 'avgHR', 'peakHR', 'level', 'xp', 'streak', 'gamesSubmitted', 'gamesApproved', 'developerPlays'];
        const rows = [cols.join(',')];
        for (const p of (people || [])) {
            rows.push(cols.map((c) => {
                const raw = c === 'roles' ? (p.roles || []).join(';') : (p[c] != null ? p[c] : '');
                const s = String(raw).replace(/"/g, '""');
                return s.includes(',') ? `"${s}"` : s;
            }).join(','));
        }
        return rows.join('\n');
    }

    function adminGamesToCSV(games) {
        const cols = ['gameId', 'title', 'author', 'community', 'status', 'plays', 'avgRating', 'ratingCount', 'handsFreeRatings', 'topScore'];
        const rows = [cols.join(',')];
        for (const g of (games || [])) {
            rows.push(cols.map((c) => {
                const s = String(g[c] != null ? g[c] : '').replace(/"/g, '""');
                return s.includes(',') ? `"${s}"` : s;
            }).join(','));
        }
        return rows.join('\n');
    }

    function buildRegistrySnippet(g) {
        const slug = String(g.title || 'community-game').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'community-game';
        return JSON.stringify({
            file: `games/${slug}.html`,
            title: String(g.title || '').toUpperCase(),
            ar: 1.3333,
            target: g.target || 'Community Exergame',
            banner: g.banner || 'assets/sprites/rooftop/city_mid.png',
            accent: g.accent || '#a855f7',
            desc: g.desc || '',
            primaryMove: g.primaryMove || 'jump',
            muscleGroup: 'Legs & Parkour',
            controls: g.controls || [],
            community: true,
            author: { name: g.authorName || g.authorUsername, handle: g.authorUsername, url: g.authorUrl || '' }
        }, null, 2);
    }

    const CreatorStudio = {
        CANONICAL_MOTIONS,
        SPRITE_KIT,
        MAX_SHEETS_HTML_CHARS,
        extractMotionMapKeys,
        auditSubmissionHtml,
        prepareSandboxedHtml,
        generateThematicStarter,
        submitGame,
        reviewGame,
        getApprovedGames,
        getMySubmissions,
        getAdminQueue,
        getAdminOverview,
        adminPeopleToCSV,
        adminGamesToCSV,
        recordPlay,
        rateGame,
        getAllStats,
        loadLocalStats,
        buildRegistrySnippet
    };

    root.CreatorStudio = CreatorStudio;
    if (typeof module !== 'undefined' && module.exports) module.exports = CreatorStudio;
})(typeof window !== 'undefined' ? window : globalThis);
