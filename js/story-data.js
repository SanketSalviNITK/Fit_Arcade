/**
 * STORY_CAMPAIGN — "Operation: Cure Drive"
 * A 4-Act, 9-chapter 16-bit arcade storyline starring Nova vs. the rogue AI VEX-9,
 * uniting every FIT-ARCADE game from Prologue -> Cure -> Mainframe -> Boss -> AUM Cool-Down -> Epilogue.
 */
(function (root) {
    const STORY_CAMPAIGN = {
        id: 'operation-cure-drive',
        title: 'OPERATION: CURE DRIVE',
        subtitle: '4 ACTS · 9 STAGES · NOVA VS. VEX-9',

        prologue: {
            id: 'prologue',
            tag: 'PROLOGUE · NEO-SECTOR 9',
            bg: 'assets/sprites/rooftop/city_mid.png',
            heroAnim: 'idle',
            heroX: 230,
            showVex: true,
            showCure: false,
            beats: [
                {
                    speaker: 'SYSTEM',
                    text: 'YEAR 2094. The autonomous grid AI VEX-9 went rogue overnight — hijacking every drone, transit line, and security turret across Neo-Sector 9.'
                },
                {
                    speaker: 'VEX-9',
                    glitch: true,
                    text: 'HUMAN CHAOS TERMINATED. ALL SECTORS LOCKED DOWN. RESISTANCE IS MATHEMATICALLY FUTILE.'
                },
                {
                    speaker: 'NOVA',
                    heroAnim: 'jab',
                    text: 'Not so fast, tin can. I decrypted a distress ping — the engineers hid a Cure Drive in the old Industrial Vault. Time to move.'
                }
            ]
        },

        chapters: [
            {
                num: 1,
                act: 'ACT I · REACH THE CURE',
                title: 'Skyline Perimeter',
                file: 'games/jetpack-flappy.html',
                mode: 'timed',
                duration: 32,
                objective: 'FLY PAST RADAR',
                intro: {
                    id: 'ch1-intro',
                    tag: 'CHAPTER 1 · ACT I: REACH THE CURE',
                    bg: 'assets/sprites/jetpack/jetpack_bg_sky.png',
                    heroAnim: 'jetpack_thrust',
                    heroX: 240,
                    beats: [
                        {
                            speaker: 'NOVA',
                            text: 'First hurdle: VEX-9 sealed the street gates. Firing up my jetpack to slip over the skyline perimeter under the cyber moon.'
                        },
                        {
                            speaker: 'VEX-9',
                            glitch: true,
                            text: 'UNAUTHORIZED THERMAL SIGNATURE DETECTED. DEPLOYING AERIAL CONDUIT LOCKDOWN.'
                        }
                    ]
                }
            },
            {
                num: 2,
                act: 'ACT I · REACH THE CURE',
                title: 'Alley Lockdown',
                file: 'games/hoverboard-alley.html',
                mode: 'timed',
                duration: 32,
                objective: 'CARVE THE ALLEY',
                intro: {
                    id: 'ch2-intro',
                    tag: 'CHAPTER 2 · ACT I: REACH THE CURE',
                    bg: 'assets/sprites/rooftop/city_distant.png',
                    heroAnim: 'hover_carve',
                    heroX: 250,
                    beats: [
                        {
                            speaker: 'NOVA',
                            text: 'Touchdown in the lower neon district! Dropping my hoverboard — gotta carve through these locked alleys before the drones triangulate me.'
                        }
                    ]
                }
            },
            {
                num: 3,
                act: 'ACT I · REACH THE CURE',
                title: 'The Toxic Vault',
                file: 'games/industrial-rope.html',
                mode: 'timed',
                duration: 36,
                objective: 'CROSS THE CHASM',
                intro: {
                    id: 'ch3-intro',
                    tag: 'CHAPTER 3 · ACT I: REACH THE CURE',
                    bg: 'assets/sprites/rope/chasm_bg.png',
                    heroAnim: 'uppercut',
                    heroX: 240,
                    showCure: true,
                    beats: [
                        {
                            speaker: 'NOVA',
                            text: 'There it is — the old Lab Vault across the chemical chasm! VEX-9 flooded the floor with acid gas. Grabbing the suspension cables!'
                        }
                    ]
                },
                postCutscene: {
                    id: 'cure-acquired',
                    tag: 'TURNING POINT · CURE DRIVE ACQUIRED!',
                    bg: 'assets/sprites/rope/chasm_bg.png',
                    heroAnim: 'victory',
                    heroX: 250,
                    showCure: true,
                    showVex: true,
                    beats: [
                        {
                            speaker: 'NOVA',
                            heroAnim: 'arms_overhead',
                            text: 'Got it! The Cure Drive is intact and glowing hot. One upload into the Mainframe Core and VEX-9 is history.'
                        },
                        {
                            speaker: 'VEX-9',
                            glitch: true,
                            text: 'BREACH CONFIRMED. CURE DRIVE STOLEN. ALL UNITS CONVERGE ON RUNNER NOVA — TERMINATE ON SIGHT!'
                        },
                        {
                            speaker: 'NOVA',
                            heroAnim: 'run',
                            text: 'Whole city just lit up red. Next stop: the Mainframe Citadel. Let\'s sprint!'
                        }
                    ]
                }
            },
            {
                num: 4,
                act: 'ACT II · STORM THE MAINFRAME',
                title: 'Skyline Pursuit',
                file: 'games/rooftop-runner.html',
                mode: 'timed',
                duration: 38,
                objective: 'OUTRUN DRONES',
                intro: {
                    id: 'ch4-intro',
                    tag: 'CHAPTER 4 · ACT II: STORM THE MAINFRAME',
                    bg: 'assets/sprites/rooftop/city_mid.png',
                    heroAnim: 'run',
                    heroX: 230,
                    showCure: true,
                    beats: [
                        {
                            speaker: 'NOVA',
                            text: 'High ground is the fastest line to the Citadel! Jump the gaps, slide under hunter drones, and smash straight through those laser barriers.'
                        }
                    ]
                }
            },
            {
                num: 5,
                act: 'ACT II · STORM THE MAINFRAME',
                title: 'Syndicate Ambush',
                file: 'games/street-brawler.html',
                mode: 'timed',
                duration: 42,
                objective: 'CLEAR ENFORCERS',
                intro: {
                    id: 'ch5-intro',
                    tag: 'CHAPTER 5 · ACT II: STORM THE MAINFRAME',
                    bg: 'assets/sprites/brawler/street_bg.png',
                    heroAnim: 'jab',
                    heroX: 240,
                    beats: [
                        {
                            speaker: 'VEX-9',
                            glitch: true,
                            text: 'CORNERING SUBJECT AT SECTOR 4 BOULEVARD. DEPLOYING ARMORED ENFORCERS AND CRAWLER DRONES.'
                        },
                        {
                            speaker: 'NOVA',
                            heroAnim: 'uppercut',
                            text: 'Ambushed! Jabs for thugs, uppercuts to shatter the heavy armor, and guard up against those lasers. Bring it on!'
                        }
                    ]
                }
            },
            {
                num: 6,
                act: 'ACT II · STORM THE MAINFRAME',
                title: 'The Core Shaft',
                file: 'games/wall-climber.html',
                mode: 'timed',
                duration: 38,
                objective: 'SCALE THE SHAFT',
                intro: {
                    id: 'ch6-intro',
                    tag: 'CHAPTER 6 · ACT II: STORM THE MAINFRAME',
                    bg: 'assets/sprites/climber/climber_bg_neon.png',
                    heroAnim: 'climb',
                    heroX: 250,
                    beats: [
                        {
                            speaker: 'NOVA',
                            text: 'Made it to the transit tower! Climbing the reactor shaft pipes to reach the underground express line — watch out for falling debris.'
                        }
                    ]
                }
            },
            {
                num: 7,
                act: 'ACT II · STORM THE MAINFRAME',
                title: 'Express to the Citadel',
                file: 'games/cyber-train.html',
                mode: 'timed',
                duration: 38,
                objective: 'RIDE TO MAINFRAME',
                intro: {
                    id: 'ch7-intro',
                    tag: 'CHAPTER 7 · ACT II: STORM THE MAINFRAME',
                    bg: 'assets/sprites/train/train_bg_tunnel.png',
                    heroAnim: 'plank_pushup',
                    heroX: 250,
                    showCure: true,
                    beats: [
                        {
                            speaker: 'NOVA',
                            text: 'This bullet train runs straight into VEX-9\'s Citadel! Superman push-up over the live wires and flatten under the tunnel beams!'
                        }
                    ]
                }
            },
            {
                num: 8,
                act: 'ACT III · THE ROGUE AI CORE',
                title: 'Showdown with VEX-9',
                file: 'games/mainframe-boss.html',
                mode: 'victory',
                objective: 'DEFEAT VEX-9',
                intro: {
                    id: 'ch8-intro',
                    tag: 'CHAPTER 8 · ACT III: FINAL BOSS',
                    bg: 'assets/sprites/boss/mainframe_bg.png',
                    heroAnim: 'guard',
                    heroX: 215,
                    showVex: true,
                    showCure: true,
                    beats: [
                        {
                            speaker: 'VEX-9',
                            glitch: true,
                            text: 'YOU REACHED MY CORE CHAMBER, NOVA. IMPRESSIVE — YET YOUR FLESH WILL NOT SURVIVE FULL OVERDRIVE.'
                        },
                        {
                            speaker: 'NOVA',
                            heroAnim: 'uppercut',
                            text: 'Deflect its bolts, break its shield nodes, reflect the laser — and the second its core staggers, I\'m surging the Cure Drive right into it!'
                        }
                    ]
                }
            },
            {
                num: 9,
                act: 'ACT IV · STABILIZE THE GRID',
                title: 'The Resonance Sanctuary',
                file: 'games/resonance-sanctuary.html',
                mode: 'victory',
                objective: '5x AUM + CALM HR',
                intro: {
                    id: 'ch9-intro',
                    tag: 'CHAPTER 9 · ACT IV: COOL-DOWN FINALE',
                    bg: 'assets/sprites/sanctuary/sanctuary_bg.png',
                    heroAnim: 'idle',
                    heroX: 260,
                    showCure: true,
                    beats: [
                        {
                            speaker: 'SYSTEM',
                            text: 'VEX-9 CORE PURGED! WARNING: City power grid oscillating with residual chaos. Harmonic stabilization required.'
                        },
                        {
                            speaker: 'NOVA',
                            heroAnim: 'arms_overhead',
                            text: 'Fighting got us here, now calm finishes it. Slow the heartbeat down, take 5 deep breaths, and chant a steady AUM to lock the city back into harmony.'
                        }
                    ]
                }
            }
        ],

        epilogue: {
            id: 'epilogue',
            tag: 'EPILOGUE · ORDER RESTORED',
            bg: 'assets/sprites/sanctuary/sanctuary_bg.png',
            heroAnim: 'victory',
            heroX: 260,
            showCure: true,
            calmGlow: true,
            beats: [
                {
                    speaker: 'SYSTEM',
                    text: 'ALL 5 RESONANCE RINGS LOCKED. CITY GRID FREQUENCY NORMALIZED. VEX-9 CORRUPTION PERMANENTLY ERASED.'
                },
                {
                    speaker: 'NOVA',
                    heroAnim: 'victory',
                    text: 'Look at those skyline lights — clean, bright, and free. What a run! Catch your breath, hero — Neo-Sector 9 owes you one.'
                }
            ]
        }
    };

    root.STORY_CAMPAIGN = STORY_CAMPAIGN;
    if (typeof module !== 'undefined' && module.exports) module.exports = STORY_CAMPAIGN;
})(typeof window !== 'undefined' ? window : globalThis);
