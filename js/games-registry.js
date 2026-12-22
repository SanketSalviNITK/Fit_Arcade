/**
 * FIT-ARCADE Single Game Registry (DOM-free).
 *
 * Adding a new game stage (official or community-contributed) requires ONLY:
 *   1. Drop your standalone HTML5 game into `games/<your-game>.html`
 *   2. Append one entry to `GAMES` below (community submissions set `community: true`
 *      and `author: { name: 'Your Name', handle: 'github-handle', url: 'https://github.com/...' }`).
 *
 * The arcade deck grid (`index.html` / `js/hub.js`), dynamic game count badges,
 * default coach move (`GAME_PRIMARY_MOVE`), chiptune soundtrack (`js/game-audio.js`),
 * custom circuit stage picker (`js/circuit.js`), and analytics muscle-group ring
 * (`js/engagement.js`) all derive automatically from this single source of truth.
 */
(function (root) {
    const GAMES = [
        {
            file: 'games/rooftop-runner.html',
            title: 'ROOFTOP RUNNER',
            ar: 2,
            target: 'Legs · Full-Body Parkour',
            banner: 'assets/sprites/rooftop/city_mid.png',
            accent: '#00e5ff',
            desc: 'Sprint across neon skyscrapers — leap gaps, slide under drones, smash glass barriers, and grab overhead boost orbs.',
            primaryMove: 'jump',
            muscleGroup: 'Legs & Parkour',
            circuit: { exercise: 'PARKOUR HIIT', target: 'Legs / Full Body', phase: 'HIIT' },
            music: { tempo: 150, root: 220.00, wave: 'square', hat: true, lead: [0, 3, 5, 7, 5, 3, 0, null, 0, 3, 5, 10, 7, 5, 3, null], bass: [0, null, 7, null] },
            controls: [
                { action: 'Jump Gaps',      short: 'Jump',  move: 'Jump',         key: 'SPACE' },
                { action: 'Slide Drones',   short: 'Slide', move: 'Squat (hold)', key: '↓ HOLD' },
                { action: 'Smash Barriers', short: 'Smash', move: 'Punch',        key: 'F / →' },
                { action: 'Overdrive Orbs', short: 'Boost', move: 'Arms Up',      key: '↑' }
            ]
        },
        {
            file: 'games/street-brawler.html',
            title: 'STREET BRAWLER',
            ar: 1.3333,
            target: 'Upper Body · Combat HIIT',
            banner: 'assets/sprites/brawler/street_bg.png',
            accent: '#ff2a6d',
            desc: '5-move arcade brawler — jab thugs, shatter armored brutes with uppercuts, kick low crawlers, and shield-block lasers.',
            primaryMove: 'punchLeft',
            muscleGroup: 'Chest & Core',
            circuit: { exercise: '5-MOVE COMBAT', target: 'Upper Body / Core', phase: 'HIIT' },
            music: { tempo: 146, root: 233.08, wave: 'square', hat: true, lead: [0, 0, 3, 0, 5, 3, 0, -2], bass: [0, 0, 0, 3] },
            controls: [
                { action: 'Jab Thugs',      short: 'Jab',      move: 'Punch L / R',    key: '← / →' },
                { action: 'Break Armor',    short: 'Uppercut', move: 'Uppercut L / R', key: 'Q / E' },
                { action: 'Smash Crawlers', short: 'Kick',     move: 'Kick L / R',     key: 'A / D' },
                { action: 'Block Lasers',   short: 'Guard',    move: 'Guard (hold)',   key: 'G HOLD' },
                { action: 'Duck Lasers',    short: 'Duck',     move: 'Squat (hold)',   key: '↓ HOLD' }
            ]
        },
        {
            file: 'games/wall-climber.html',
            title: 'NEON WALL CLIMBER',
            ar: 1.3333,
            target: 'Shoulders · Plyometrics',
            banner: 'assets/sprites/climber/climber_bg_neon.png',
            accent: '#ffb800',
            desc: 'Scale a neon megastructure shaft — climb glowing plasma holds, leap across walls, and guard against falling debris.',
            primaryMove: 'latPull',
            muscleGroup: 'Shoulders & Back',
            circuit: { exercise: 'WALL LEAPS & GUARD BLOCKS', target: 'Shoulders / Plyo', phase: 'HIIT' },
            music: { tempo: 128, root: 261.63, wave: 'triangle', hat: false, lead: [0, 2, 4, 7, 4, 7, 9, 12], bass: [0, 0, 5, 5] },
            controls: [
                { action: 'Climb Up',     short: 'Climb', move: 'Pull-Down / Arms Up', key: 'SPACE' },
                { action: 'Leap Walls',   short: 'Leap',  move: 'Lean / Cross-Punch',  key: '← / →' },
                { action: 'Block Debris', short: 'Guard', move: 'Guard (hold)',        key: 'G HOLD' }
            ]
        },
        {
            file: 'games/industrial-rope.html',
            title: 'INDUSTRIAL ROPE',
            ar: 1.3333,
            target: 'Back · Biceps & Cardio',
            banner: 'assets/sprites/rope/chasm_bg.png',
            accent: '#22e58b',
            desc: 'Haul up heavy suspension cables above toxic smog and swing across chasms to catch the next drone anchor.',
            primaryMove: 'latPull',
            muscleGroup: 'Shoulders & Back',
            circuit: { exercise: 'LAT PULLS & HIGH KNEES', target: 'Back / Biceps / Cardio', phase: 'WARM-UP' },
            music: { tempo: 138, root: 196.00, wave: 'square', hat: true, lead: [0, 3, 7, 3, 5, 3, 0, null], bass: [0, null, 3, null] },
            controls: [
                { action: 'Haul Up Rope', short: 'Climb', move: 'Lat Pull / High Knees', key: 'SPACE / ↑' },
                { action: 'Swing Across', short: 'Swing', move: 'Lean Left / Right',     key: '← / →' }
            ]
        },
        {
            file: 'games/cyber-train.html',
            title: 'CYBER-TRAIN CRAWL',
            ar: 1.3333,
            target: 'Chest · Core & Legs',
            banner: 'assets/sprites/train/train_bg_tunnel.png',
            accent: '#ff6a00',
            desc: 'Launch into a Superman Push-Up over live floor wires and flatten low under strobing tunnel girders atop a speeding metro.',
            primaryMove: 'pushup',
            muscleGroup: 'Chest & Core',
            circuit: { exercise: 'SUPERMAN THRUSTS & SQUATS', target: 'Chest / Core / Legs', phase: 'HIIT' },
            music: { tempo: 130, root: 174.61, wave: 'sawtooth', hat: true, lead: [0, 5, 0, 5, 7, 5, 3, 0], bass: [0, 0, 0, 0] },
            controls: [
                { action: 'Superman Push-Up', short: 'Superman', move: 'Superman Thrust / Arms Up', key: 'SPACE' },
                { action: 'Flatten Low',      short: 'Squat',    move: 'Squat / Wide Stance',       key: '↓ HOLD' }
            ]
        },
        {
            file: 'games/jetpack-flappy.html',
            title: 'JETPACK FLAPPY',
            ar: 1.3333,
            target: 'Shoulders · Upper Back',
            banner: 'assets/sprites/jetpack/jetpack_bg_sky.png',
            accent: '#00e5ff',
            desc: 'Pilot through neon steam conduits under the cyber moon — flap arms wide or raise overhead to thrust, punch to blast drones, squat to dive.',
            primaryMove: 'armFlap',
            muscleGroup: 'Shoulders & Back',
            circuit: { exercise: 'ARM FLAPS & BLASTS', target: 'Shoulders / Upper Back', phase: 'WARM-UP' },
            music: { tempo: 122, root: 293.66, wave: 'triangle', hat: false, lead: [0, 4, 7, 11, 7, 4, 0, null], bass: [0, 0, 5, 5] },
            controls: [
                { action: 'Jetpack Thrust', short: 'Thrust', move: 'Arm Flap / Arms Up', key: 'SPACE / ↑' },
                { action: 'Blast Drones',   short: 'Blast',  move: 'Punch Forward',      key: 'F' },
                { action: 'Fast Dive',      short: 'Dive',   move: 'Squat (hold)',       key: '↓ HOLD' }
            ]
        },
        {
            file: 'games/hoverboard-alley.html',
            title: 'HOVERBOARD ALLEY',
            ar: 1.3333,
            target: 'Obliques · Balance (3D)',
            banner: 'assets/sprites/rooftop/city_distant.png',
            accent: '#ff2a6d',
            desc: 'Carve down a real-3D 16-bit cyber alley — continuously lean left, center, or right to steer lanes and jump over barricades.',
            primaryMove: 'leanLeft',
            muscleGroup: 'Core & Obliques',
            circuit: { exercise: 'CONTINUOUS LEAN CARVES', target: 'Obliques / Balance', phase: 'WARM-UP' },
            music: { tempo: 156, root: 220.00, wave: 'sawtooth', hat: true, lead: [0, 7, 10, 7, 5, 3, 0, 3], bass: [0, 0, -2, -2] },
            controls: [
                { action: 'Steer Lanes', short: 'Steer', move: 'Lean L / Center / R', key: '← / →' },
                { action: 'Bunny Hop',   short: 'Hop',   move: 'Jump',                key: 'SPACE' }
            ]
        },
        {
            file: 'games/mainframe-boss.html',
            title: 'MAINFRAME SHOWDOWN',
            ar: 1.3333,
            target: 'Boss Finale · Full Body',
            banner: 'assets/sprites/boss/mainframe_bg.png',
            accent: '#ff2a6d',
            desc: 'Confront the rogue AI VEX-9 across 3 phases — deflect plasma bolts, shatter shield drones, reflect lasers, and surge the Cure Drive.',
            primaryMove: 'punchRight',
            muscleGroup: 'Full-Body Boss',
            circuit: { exercise: 'VEX-9 BOSS SHOWDOWN', target: 'Full-Body Boss', phase: 'HIIT' },
            music: { tempo: 162, root: 164.81, wave: 'sawtooth', hat: true, lead: [0, 0, 3, 7, 6, 3, 0, -2, 0, 7, 10, 12, 10, 7, 6, 3], bass: [0, 0, 0, 3, 0, 0, 5, 3] },
            controls: [
                { action: 'Deflect Bolts', short: 'Punch',    move: 'Punch',        key: '→ / F' },
                { action: 'Break Armor',   short: 'Uppercut', move: 'Uppercut',     key: 'E / Q' },
                { action: 'Upload Cure',   short: 'Cure',     move: 'Arms Up',      key: '↑' },
                { action: 'Reflect Laser', short: 'Guard',    move: 'Guard (hold)', key: 'G HOLD' },
                { action: 'Jump Wave',     short: 'Jump',     move: 'Jump',         key: 'SPACE' },
                { action: 'Duck Beam',     short: 'Squat',    move: 'Squat (hold)', key: '↓ HOLD' }
            ]
        },
        {
            file: 'games/resonance-sanctuary.html',
            title: 'RESONANCE SANCTUARY',
            ar: 1.3333,
            target: 'Cool-Down · rPPG & AUM',
            banner: 'assets/sprites/sanctuary/sanctuary_bg.png',
            accent: '#22e58b',
            desc: 'Calm your heart rate below threshold (rPPG) and complete 5 long harmonic AUM chants on the live power graph to stabilize the city.',
            primaryMove: 'armsOverhead',
            muscleGroup: 'Breath & Recovery',
            circuit: { exercise: 'rPPG HEART RATE & 5× AUM', target: 'Autonomic Recovery', phase: 'COOL-DOWN' },
            music: { silent: true, tempo: 60 },
            controls: [
                { action: 'Chant AUM (5x)',    short: 'AUM',   move: 'Mic: Long AUM', key: 'SPACE HOLD' },
                { action: 'Test Interference', short: 'Noise', move: 'Speak / Noise', key: 'X HOLD' }
            ]
        }
    ];

    function toMetaMap() {
        const out = {};
        for (const g of GAMES) {
            out[g.file] = {
                title: g.title,
                ar: g.ar || 1.3333,
                target: g.target || 'Full Body',
                banner: g.banner || 'assets/sprites/rooftop/city_mid.png',
                accent: g.accent || '#00e5ff',
                desc: g.desc || '',
                controls: Array.isArray(g.controls) ? g.controls : [],
                community: !!g.community,
                author: g.author && g.author.name ? g.author : null
            };
        }
        return out;
    }

    function toPrimaryMoveMap() {
        const out = {};
        for (const g of GAMES) out[g.file] = g.primaryMove || 'jump';
        return out;
    }

    function toMusicMap() {
        const out = {};
        for (const g of GAMES) {
            if (g.music) out[g.file] = g.music;
        }
        return out;
    }

    function toCircuitStages() {
        const phaseOrder = { 'WARM-UP': 0, 'HIIT': 1, 'COOL-DOWN': 2 };
        return GAMES
            .filter((g) => g.circuit)
            .map((g) => ({
                file: g.file,
                exercise: g.circuit.exercise || g.title,
                target: g.circuit.target || g.target,
                phase: g.circuit.phase || 'HIIT'
            }))
            .sort((a, b) => (phaseOrder[a.phase] ?? 1) - (phaseOrder[b.phase] ?? 1));
    }

    function toMuscleMap() {
        const out = {};
        for (const g of GAMES) {
            if (g.muscleGroup) out[g.file] = g.muscleGroup;
        }
        return out;
    }

    function findByFile(file) {
        return GAMES.find((g) => g.file === file || g.file === 'games/' + file) || null;
    }

    const GamesRegistry = {
        GAMES,
        toMetaMap,
        toPrimaryMoveMap,
        toMusicMap,
        toCircuitStages,
        toMuscleMap,
        findByFile
    };

    root.GamesRegistry = GamesRegistry;
    if (typeof module !== 'undefined' && module.exports) module.exports = GamesRegistry;
})(typeof window !== 'undefined' ? window : globalThis);
