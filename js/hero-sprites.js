/**
 * HeroSprites — unified loader & renderer for FIT-ARCADE's canonical 16-bit
 * pixel-art hero ("Nova") backed by `assets/sprites/hero/nova_master_sheet.png`
 * (26 actions, 84 transparent 128×128 frames, 4 columns × 26 rows).
 *
 * Powers:
 *   1. All Phaser 3 games (`HeroSprites.preloadPhaser` + `HeroSprites.registerPhaserAnims`)
 *   2. Hub "DO THIS MOVE" Pose Coach & Calibration visual aid (`HeroSprites.drawToCanvas`)
 *   3. All 20 MotionBus exercise names cleanly resolved to dedicated action animations.
 */
(function (root) {
    const FRAME_W = 128;
    const FRAME_H = 128;
    const COLS = 4;

    // Exact row/frame layout matching assets/sprites/hero/manifest.json
    const ACTIONS = {
        idle:            { row: 0,  frames: 4, fps: 6,  repeat: -1 },
        jab:             { row: 1,  frames: 4, fps: 15, repeat: 0  },
        uppercut:        { row: 2,  frames: 4, fps: 14, repeat: 0  },
        cross_punch:     { row: 3,  frames: 4, fps: 15, repeat: 0  },
        kick:            { row: 4,  frames: 4, fps: 14, repeat: 0  },
        guard:           { row: 5,  frames: 4, fps: 8,  repeat: -1 },
        run:             { row: 6,  frames: 4, fps: 11, repeat: -1 },
        jump:            { row: 7,  frames: 4, fps: 10, repeat: 0  },
        slide:           { row: 8,  frames: 4, fps: 10, repeat: 0  },
        squat:           { row: 9,  frames: 4, fps: 8,  repeat: 0  },
        arms_overhead:   { row: 10, frames: 4, fps: 9,  repeat: -1 },
        high_knee:       { row: 11, frames: 4, fps: 10, repeat: -1 },
        wide_stance:     { row: 12, frames: 2, fps: 6,  repeat: -1 },
        lean:            { row: 13, frames: 2, fps: 6,  repeat: -1 },
        bicep_curl:      { row: 14, frames: 2, fps: 6,  repeat: -1 },
        pushup_standing: { row: 15, frames: 2, fps: 8,  repeat: 0  },
        hurt:            { row: 16, frames: 2, fps: 8,  repeat: 0  },
        victory:         { row: 17, frames: 2, fps: 6,  repeat: -1 },
        climb:           { row: 18, frames: 4, fps: 9,  repeat: -1 },
        crawl_train:     { row: 19, frames: 4, fps: 10, repeat: -1 },
        plank_pushup:    { row: 20, frames: 2, fps: 8,  repeat: 0  },
        flatten_train:   { row: 21, frames: 2, fps: 6,  repeat: -1 },
        jetpack_thrust:  { row: 22, frames: 4, fps: 12, repeat: -1 },
        jetpack_fall:    { row: 23, frames: 4, fps: 8,  repeat: -1 },
        hover_idle:      { row: 24, frames: 2, fps: 6,  repeat: -1 },
        hover_carve:     { row: 25, frames: 2, fps: 6,  repeat: -1 }
    };

    // Map every MotionBus / Coach / Calibration action name to an exact sprite clip
    const ALIASES = {
        punch:           { action: 'jab',             flipX: false },
        punchLeft:       { action: 'jab',             flipX: true  },
        punchRight:      { action: 'jab',             flipX: false },
        crossPunch:      { action: 'cross_punch',     flipX: false },
        crossPunchLeft:  { action: 'cross_punch',     flipX: true  },
        crossPunchRight: { action: 'cross_punch',     flipX: false },
        uppercutLeft:    { action: 'uppercut',        flipX: true  },
        uppercutRight:   { action: 'uppercut',        flipX: false },
        kickLeft:        { action: 'kick',            flipX: true  },
        kickRight:       { action: 'kick',            flipX: false },
        highKnee:        { action: 'high_knee',       flipX: false },
        highKneeLeft:    { action: 'high_knee',       flipX: false },
        highKneeRight:   { action: 'high_knee',       flipX: true  },
        armsOverhead:    { action: 'arms_overhead',   flipX: false },
        pushup:          { action: 'pushup_standing', flipX: false },
        wideStance:      { action: 'wide_stance',     flipX: false },
        bicepCurl:       { action: 'bicep_curl',      flipX: false },
        curlingLeft:     { action: 'bicep_curl',      flipX: true  },
        curlingRight:    { action: 'bicep_curl',      flipX: false },
        leanLeft:        { action: 'lean',            flipX: false, fixedFrame: 0 },
        leanRight:       { action: 'lean',            flipX: false, fixedFrame: 1 },
        armFlap:         { action: 'jetpack_thrust',  flipX: false },
        latPull:         { action: 'climb',           flipX: false }
    };

    function resolve(name) {
        if (ACTIONS[name]) return { action: name, flipX: false, fixedFrame: null };
        if (ALIASES[name]) return Object.assign({ fixedFrame: null }, ALIASES[name]);
        return { action: 'idle', flipX: false, fixedFrame: null };
    }

    let _img = null;
    let _imgReady = false;

    function ensureImage(srcPath) {
        if (_img || typeof Image === 'undefined') return _img;
        _img = new Image();
        _img.onload = () => { _imgReady = true; };
        _img.src = srcPath || 'assets/sprites/hero/nova_master_sheet.png';
        return _img;
    }

    const HeroSprites = {
        FRAME_W,
        FRAME_H,
        COLS,
        ACTIONS,
        ALIASES,

        resolve,

        listActions() {
            return Object.keys(ACTIONS);
        },

        /** Frame index range in the 4-column master sheet for a given action. */
        frameRange(actionName) {
            const spec = ACTIONS[actionName];
            if (!spec) return null;
            const start = spec.row * COLS;
            return { start, end: start + spec.frames - 1, frames: spec.frames, fps: spec.fps, repeat: spec.repeat };
        },

        /** Call inside Phaser Scene.preload(). */
        preloadPhaser(scene, basePath) {
            const prefix = basePath !== undefined ? basePath : '../assets/sprites/hero/';
            scene.load.spritesheet('nova_hero', prefix + 'nova_master_sheet.png', {
                frameWidth: FRAME_W,
                frameHeight: FRAME_H
            });
        },

        /** Call inside Phaser Scene.create() to register requested animations. */
        registerPhaserAnims(scene, actionNames, opts) {
            const keyPrefix = (opts && opts.prefix) !== undefined ? opts.prefix : 'hero_';
            const names = (actionNames && actionNames.length) ? actionNames : Object.keys(ACTIONS);
            for (const name of names) {
                const range = this.frameRange(name);
                if (!range) continue;
                const key = keyPrefix + name;
                if (scene.anims.exists(key)) continue;
                scene.anims.create({
                    key,
                    frames: scene.anims.generateFrameNumbers('nova_hero', { start: range.start, end: range.end }),
                    frameRate: range.fps,
                    repeat: range.repeat
                });
            }
        },

        /** Draw a looping 16-bit Nova frame directly onto an HTML5 Canvas2D (Pose Coach & Calibration). */
        drawToCanvas(ctx, motionName, progress01, dx, dy, drawSize, srcPath) {
            const img = ensureImage(srcPath);
            if (!img || !_imgReady) return false;
            const r = resolve(motionName);
            const spec = ACTIONS[r.action];
            if (!spec) return false;

            const p = ((progress01 % 1) + 1) % 1;
            const col = r.fixedFrame !== null
                ? r.fixedFrame
                : Math.floor(p * spec.frames) % spec.frames;
            const sx = col * FRAME_W;
            const sy = spec.row * FRAME_H;

            ctx.save();
            ctx.imageSmoothingEnabled = false;
            if (r.flipX) {
                ctx.translate(dx + drawSize, dy);
                ctx.scale(-1, 1);
                ctx.drawImage(img, sx, sy, FRAME_W, FRAME_H, 0, 0, drawSize, drawSize);
            } else {
                ctx.drawImage(img, sx, sy, FRAME_W, FRAME_H, dx, dy, drawSize, drawSize);
            }
            ctx.restore();
            return true;
        }
    };

    root.HeroSprites = HeroSprites;
    if (typeof globalThis !== 'undefined') globalThis.HeroSprites = HeroSprites;
    if (typeof module !== 'undefined' && module.exports) module.exports = HeroSprites;
})(typeof window !== 'undefined' ? window : globalThis);
