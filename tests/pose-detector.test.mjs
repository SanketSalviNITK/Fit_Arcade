import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from './helpers/load.mjs';

function makeDetector() {
    const { get } = loadScripts(['js/pose-detector.js'], {
        window: { addEventListener() {} },
        document: { getElementById: () => null }
    });
    return get('poseDetector');
}

function baseLandmarks() {
    // Standing neutral pose in normalized [0..1] MediaPipe coordinates
    const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.99 }));
    lm[0]  = { x: 0.50, y: 0.22, z: 0.00, visibility: 0.99 }; // nose
    lm[11] = { x: 0.58, y: 0.36, z: 0.00, visibility: 0.99 }; // leftShoulder
    lm[12] = { x: 0.42, y: 0.36, z: 0.00, visibility: 0.99 }; // rightShoulder (shoulderWidth = 0.16)
    lm[13] = { x: 0.60, y: 0.48, z: 0.00, visibility: 0.99 }; // leftElbow
    lm[14] = { x: 0.40, y: 0.48, z: 0.00, visibility: 0.99 }; // rightElbow
    lm[15] = { x: 0.61, y: 0.60, z: 0.00, visibility: 0.99 }; // leftWrist
    lm[16] = { x: 0.39, y: 0.60, z: 0.00, visibility: 0.99 }; // rightWrist
    lm[23] = { x: 0.56, y: 0.58, z: 0.00, visibility: 0.99 }; // leftHip
    lm[24] = { x: 0.44, y: 0.58, z: 0.00, visibility: 0.99 }; // rightHip
    lm[25] = { x: 0.56, y: 0.74, z: 0.00, visibility: 0.99 }; // leftKnee
    lm[26] = { x: 0.44, y: 0.74, z: 0.00, visibility: 0.99 }; // rightKnee
    lm[27] = { x: 0.56, y: 0.90, z: 0.00, visibility: 0.99 }; // leftAnkle
    lm[28] = { x: 0.44, y: 0.90, z: 0.00, visibility: 0.99 }; // rightAnkle
    return lm;
}

test('PoseDetector detects T-pose Arm Flap (isArmFlap) for Jetpack Flappy', () => {
    const pd = makeDetector();
    const lm = baseLandmarks();
    lm[13] = { x: 0.72, y: 0.36, z: 0, visibility: 0.99 };
    lm[15] = { x: 0.86, y: 0.36, z: 0, visibility: 0.99 };
    lm[14] = { x: 0.28, y: 0.36, z: 0, visibility: 0.99 };
    lm[16] = { x: 0.14, y: 0.36, z: 0, visibility: 0.99 };
    pd.processPosture(lm);
    assert.equal(pd.posture.isArmFlap, true);
    assert.equal(pd.posture.isLatPull, false);
});

test('PoseDetector detects W-pull Lat Pull-Down (isLatPull) without colliding with Arms Overhead or Guard', () => {
    const pd = makeDetector();
    const lm = baseLandmarks();
    // Elbows wide out at shoulder/rib height, bent < 125 deg, wrists lifted above elbows
    lm[13] = { x: 0.74, y: 0.40, z: 0, visibility: 0.99 };
    lm[15] = { x: 0.76, y: 0.27, z: 0, visibility: 0.99 };
    lm[14] = { x: 0.26, y: 0.40, z: 0, visibility: 0.99 };
    lm[16] = { x: 0.24, y: 0.27, z: 0, visibility: 0.99 };
    pd.processPosture(lm);
    assert.equal(pd.posture.isLatPull, true);
    assert.equal(pd.posture.isArmsOverhead, false);
    assert.equal(pd.posture.isGuarding, false);
    assert.equal(pd.posture.isUppercutLeft, false);
});

test('PoseDetector detects Standing Superman Chest Thrust (isPushingFront) for Cyber-Train', () => {
    const pd = makeDetector();
    const lm = baseLandmarks();
    // Both wrists thrust forward toward camera (negative Z) near chest/shoulder height
    lm[13] = { x: 0.58, y: 0.39, z: -0.10, visibility: 0.99 };
    lm[15] = { x: 0.56, y: 0.35, z: -0.22, visibility: 0.99 };
    lm[14] = { x: 0.42, y: 0.39, z: -0.10, visibility: 0.99 };
    lm[16] = { x: 0.44, y: 0.35, z: -0.22, visibility: 0.99 };
    pd.processPosture(lm);
    assert.equal(pd.posture.isPushingFront, true);
    assert.equal(pd.posture.isGuarding, false);
});

test('Combat priority: Guard suppresses Punch & Uppercut; Uppercut suppresses Punch', () => {
    const pd = makeDetector();

    // 1. Guard (both wrists near nose, even pushed forward in Z) suppresses punch & uppercut
    const guardLm = baseLandmarks();
    guardLm[15] = { x: 0.53, y: 0.24, z: -0.25, visibility: 0.99 };
    guardLm[16] = { x: 0.47, y: 0.24, z: -0.25, visibility: 0.99 };
    pd.processPosture(guardLm);
    assert.equal(pd.posture.isGuarding, true);
    assert.equal(pd.posture.isPunchingLeft, false);
    assert.equal(pd.posture.isPunchingRight, false);
    assert.equal(pd.posture.isUppercutLeft, false);
    assert.equal(pd.posture.isUppercutRight, false);

    // 2. Uppercut (elbow below shoulder, wrist driven above shoulder/nose + forward Z) suppresses jab
    const ucLm = baseLandmarks();
    ucLm[13] = { x: 0.60, y: 0.45, z: -0.05, visibility: 0.99 };
    ucLm[15] = { x: 0.58, y: 0.20, z: -0.25, visibility: 0.99 };
    pd.processPosture(ucLm);
    assert.equal(pd.posture.isUppercutLeft, true);
    assert.equal(pd.posture.isPunchingLeft, false);
});

test('selectPrimaryPose locks onto largest centered foreground player (ignores background passerby)', () => {
    const pd = makeDetector();
    // Person 0: small background bystander far to the edge
    const bg = baseLandmarks().map(p => ({ ...p, x: 0.12 + (p.x - 0.5) * 0.35, y: 0.35 + (p.y - 0.5) * 0.35 }));
    // Person 1: main foreground player centered in frame
    const fg = baseLandmarks();
    const picked = pd.selectPrimaryPose([bg, fg], [bg, fg]);
    assert.equal(picked.index, 1);
    assert.equal(picked.landmarks, fg);
});

test('PoseDetector supports Lite/Full/Heavy PoseLandmarker model URLs and persists selection', async () => {
    const store = new Map();
    const { get } = loadScripts(['js/pose-detector.js'], {
        window: { addEventListener() {} },
        document: { getElementById: () => null },
        localStorage: {
            getItem: (k) => store.has(k) ? store.get(k) : null,
            setItem: (k, v) => store.set(k, String(v))
        }
    });
    const pd = get('poseDetector');
    assert.equal(pd.settings.modelVariant, 'full');
    assert.match(pd.getModelUrl('heavy'), /pose_landmarker_heavy\.task$/);
    await pd.setModelVariant('heavy');
    assert.equal(pd.settings.modelVariant, 'heavy');
    assert.equal(store.get('fitarcade.poseModel'), 'heavy');
    assert.match(pd.getEngineLabel(), /PoseLandmarker HEAVY/);
});

test('Metric 3D worldLandmarks trigger Superman Thrust & Jab reliably even with small 2D Z', () => {
    const pd = makeDetector();
    const lm = baseLandmarks();
    // Wrists at chest height with tiny 2D z (simulating standing farther back)
    lm[15] = { x: 0.55, y: 0.36, z: -0.02, visibility: 0.99 };
    lm[16] = { x: 0.45, y: 0.36, z: -0.02, visibility: 0.99 };

    // Metric 3D worldLandmarks: both wrists 0.38 m forward of shoulders -> Superman Thrust!
    const wLm = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0 }));
    wLm[11] = { x: 0.18, y: -0.40, z: 0.00 };
    wLm[12] = { x: -0.18, y: -0.40, z: 0.00 };
    wLm[15] = { x: 0.12, y: -0.38, z: -0.38 };
    wLm[16] = { x: -0.12, y: -0.38, z: -0.38 };
    pd.processPosture(lm, wLm);
    assert.equal(pd.posture.isPushingFront, true);

    // Single left wrist 0.46 m forward -> straight left punch
    wLm[15] = { x: 0.14, y: -0.38, z: -0.46 };
    wLm[16] = { x: -0.18, y: -0.20, z: 0.00 };
    pd.processPosture(lm, wLm);
    assert.equal(pd.posture.isPunchingLeft, true);
    assert.equal(pd.posture.isPunchingRight, false);
});

test('_createPoseLandmarker tries GPU delegate first and falls back cleanly to CPU', async () => {
    const pd = makeDetector();
    const seen = [];
    const mockVision = {
        PoseLandmarker: {
            async createFromOptions(_fileset, opts) {
                seen.push(opts.baseOptions.delegate);
                if (opts.baseOptions.delegate === 'GPU') throw new Error('WebGL2 unavailable');
                return { detectForVideo() { return { landmarks: [] }; } };
            }
        }
    };
    const inst = await pd._createPoseLandmarker(mockVision, {}, 'full');
    assert.ok(inst);
    assert.deepEqual(seen, ['GPU', 'CPU']);
    assert.equal(pd.delegate, 'CPU');
});
