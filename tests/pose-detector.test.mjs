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
