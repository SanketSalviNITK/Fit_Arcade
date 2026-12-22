/**
 * AppController — manages top-level screens, camera-gated onboarding,
 * settings modal bindings, webcam skeleton previews, and the guided
 * pose calibration wizard.
 */

const CALIBRATION_STEPS = {
    VISIBLE_COUNTDOWN:   { id: 'cal-step-visible',          label: 'Get in frame',          field: null,                  prompt: 'Stand still until your full body is visible.' },
    SQUAT_TEST:          { id: 'cal-step-squat',            label: 'Deep Squat',            field: 'isSquatting',         color: 'var(--accent-yellow)',     title: 'PERFORM DEEP SQUATS',               voice: 'Now perform three deep squats.' },
    JUMP_TEST:           { id: 'cal-step-jump',             label: 'Jump',                  field: 'isJumping',           color: 'var(--primary-neon-pink)', title: 'PERFORM JUMPS IN PLACE',            voice: 'Great. Now perform three jumps.' },
    HIGHKNEE_LEFT_TEST:  { id: 'cal-step-highknee-left',    label: 'High Knee — Left',      field: 'isHighKneeLeft',      color: 'var(--primary-neon-pink)', title: 'RAISE LEFT KNEE HIGH',              voice: 'Now raise your left knee up three times.' },
    HIGHKNEE_RIGHT_TEST: { id: 'cal-step-highknee-right',   label: 'High Knee — Right',     field: 'isHighKneeRight',     color: 'var(--primary-neon-pink)', title: 'RAISE RIGHT KNEE HIGH',             voice: 'Now raise your right knee three times.' },
    KICK_LEFT_TEST:      { id: 'cal-step-kick-left',        label: 'Kick — Left',           field: 'isKickingLeft',       color: 'var(--primary-neon-pink)', title: 'THROW LEFT LEG KICK',               voice: 'Now throw a high kick with your left leg three times.' },
    KICK_RIGHT_TEST:     { id: 'cal-step-kick-right',       label: 'Kick — Right',          field: 'isKickingRight',      color: 'var(--primary-neon-pink)', title: 'THROW RIGHT LEG KICK',              voice: 'Now throw a kick with your right leg three times.' },
    LEAN_LEFT_TEST:      { id: 'cal-step-lean-left',        label: 'Lean — Left',           field: 'isLeaningLeft',       color: 'var(--primary-cyan)',      title: 'LEAN TORSO TO THE LEFT',            voice: 'Now lean your torso to the left three times.' },
    LEAN_RIGHT_TEST:     { id: 'cal-step-lean-right',       label: 'Lean — Right',          field: 'isLeaningRight',      color: 'var(--primary-cyan)',      title: 'LEAN TORSO TO THE RIGHT',           voice: 'Good. Now lean to the right three times.' },
    PUNCH_LEFT_TEST:     { id: 'cal-step-punch-left',       label: 'Punch — Left',          field: 'isPunchingLeft',      color: 'var(--primary-neon-pink)', title: 'PUNCH LEFT ARM FORWARD',            voice: 'Excellent. Punch your left arm forward three times.' },
    PUNCH_RIGHT_TEST:    { id: 'cal-step-punch-right',      label: 'Punch — Right',         field: 'isPunchingRight',     color: 'var(--primary-neon-pink)', title: 'PUNCH RIGHT ARM FORWARD',           voice: 'Now punch your right arm forward three times.' },
    CROSSPUNCH_LEFT_TEST:  { id: 'cal-step-crosspunch-left',  label: 'Cross Punch — Left',  field: 'isCrossPunchingLeft',  color: 'var(--primary-neon-pink)', title: 'CROSS PUNCH TO THE LEFT',          voice: 'Now twist and throw a cross punch to the left three times.' },
    CROSSPUNCH_RIGHT_TEST: { id: 'cal-step-crosspunch-right', label: 'Cross Punch — Right', field: 'isCrossPunchingRight', color: 'var(--primary-neon-pink)', title: 'CROSS PUNCH TO THE RIGHT',         voice: 'Now twist and throw a cross punch to the right three times.' },
    GUARD_TEST:          { id: 'cal-step-guard',            label: 'Guard / Block',         field: 'isGuarding',          color: 'var(--accent-yellow)',     title: 'BRING BOTH WRISTS TO FACE',         voice: 'Now bring both hands up to guard your face three times.' },
    UPPERCUT_LEFT_TEST:  { id: 'cal-step-uppercut-left',    label: 'Uppercut — Left',       field: 'isUppercutLeft',      color: 'var(--primary-neon-pink)', title: 'PERFORM UPPERCUT (LEFT ARM)',       voice: 'Now perform an uppercut with your left arm three times.' },
    UPPERCUT_RIGHT_TEST: { id: 'cal-step-uppercut-right',   label: 'Uppercut — Right',      field: 'isUppercutRight',     color: 'var(--primary-neon-pink)', title: 'PERFORM UPPERCUT (RIGHT ARM)',      voice: 'Now do an uppercut with your right arm three times.' },
    CURL_LEFT_TEST:      { id: 'cal-step-curl-left',        label: 'Bicep Curl — Left',     field: 'isCurlingLeft',       color: 'var(--accent-yellow)',     title: 'BICEP CURL (LEFT ARM)',             voice: 'Now do a bicep curl with your left arm three times.' },
    CURL_RIGHT_TEST:     { id: 'cal-step-curl-right',       label: 'Bicep Curl — Right',    field: 'isCurlingRight',      color: 'var(--accent-yellow)',     title: 'BICEP CURL (RIGHT ARM)',            voice: 'Now do a bicep curl with your right arm three times.' },
    WIDESTANCE_TEST:     { id: 'cal-step-widestance',       label: 'Wide Stance',           field: 'isWideStance',        color: 'var(--success-green)',     title: 'SPREAD FEET WIDE',                  voice: 'Now stand with your feet wide apart three times.' },
    ARMS_OVERHEAD_TEST:  { id: 'cal-step-arms-overhead',    label: 'Arms Overhead',         field: 'isArmsOverhead',      color: 'var(--accent-yellow)',     title: 'RAISE BOTH ARMS OVERHEAD',          voice: 'Almost done. Raise both arms overhead three times.' },
    PUSHUP_TEST:         { id: 'cal-step-pushup',           label: 'Standing Push-up',      field: 'isPushingFront',      color: 'var(--success-green)',     title: 'PUSH ARMS FORWARD',                 voice: 'Finally, push both arms straight forward three times.' }
};

class AppController {
    constructor() {
        this.currentScreen = 'screen-home';

        // Calibration Wizard State
        this.calibrationSequence = [];
        this.calibrationStepIndex = 0;
        this.calibrationState = 'IDLE';
        this.calibrationCounter = 0;
        this.calibrationInterval = null;
        this.poseHeld = false;
        this.visualFlashTimer = 0;
        this.pendingCircuit = false;

        // Element references
        this.screens = {};
        this.btnSound = null;
    }

    init() {
        ['home', 'calibration', 'game', 'summary'].forEach(name => {
            this.screens[name] = document.getElementById(`screen-${name}`);
        });

        this.btnSound = document.getElementById('btn-sound-toggle');
        this.setupEventListeners();

        // Wire pose detection callback once; initialized lazily when Exergame mode starts.
        this._poseCb = (results, posture) => this.onGlobalPoseDetected(results, posture);

        // Restore saved play mode preference ('exergame' | 'keyboard')
        const savedMode = localStorage.getItem('fitarcade.playMode');
        if (savedMode === 'keyboard') {
            this.setPlayMode('keyboard', { silent: true, keepWelcome: true });
        } else {
            this.setPlayMode('exergame', { silent: true, keepWelcome: true });
            // If camera permission was already granted on a previous visit, start straight away.
            if (navigator.permissions && navigator.permissions.query) {
                navigator.permissions.query({ name: 'camera' })
                    .then(p => { if (p.state === 'granted') this.startExperience(); })
                    .catch(() => {});
            }
        }

        // Restore saved calibration so returning users don't have to recalibrate every session.
        if (typeof Store !== 'undefined') {
            const savedCal = Store.loadCalibration();
            if (savedCal) {
                Object.assign(poseDetector.baselines, savedCal);
                poseDetector.baselines.calibrated = true;
            }
        }
    }

    /** Switch between Exergame (Webcam) and Keyboard (Arcade) mode anytime from header or welcome screen. */
    setPlayMode(mode, opts) {
        const isKb = mode === 'keyboard';
        window.KEYBOARD_MODE = isKb;
        try { localStorage.setItem('fitarcade.playMode', isKb ? 'keyboard' : 'exergame'); } catch (e) {}

        document.body.classList.toggle('mode-keyboard', isKb);
        document.body.classList.toggle('mode-exergame', !isKb);

        document.querySelectorAll('.mode-pill-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.playMode === (isKb ? 'keyboard' : 'exergame'));
        });

        const stext = document.getElementById('system-status-text');
        const sdot = document.getElementById('system-status-dot');
        if (isKb) {
            if (stext) { stext.innerText = 'KEYBOARD'; stext.style.color = 'var(--accent-cyan)'; }
            if (sdot) { sdot.style.backgroundColor = 'var(--accent-cyan)'; sdot.style.boxShadow = '0 0 8px var(--accent-cyan)'; }
        } else if (poseDetector.initialized) {
            if (stext) { stext.innerText = 'CAMERA LIVE'; stext.style.color = 'var(--accent-green)'; }
            if (sdot) { sdot.style.backgroundColor = 'var(--accent-green)'; sdot.style.boxShadow = '0 0 8px var(--accent-green)'; }
        } else {
            if (stext) { stext.innerText = 'CAMERA OFF'; stext.style.color = 'var(--text-muted)'; }
            if (sdot) { sdot.style.backgroundColor = '#555d78'; sdot.style.boxShadow = 'none'; }
        }

        if (typeof refreshGameCardsMode === 'function') refreshGameCardsMode();
        if (typeof refreshActiveGameInstructions === 'function') refreshActiveGameInstructions();

        if (!opts?.keepWelcome) {
            const ov = document.getElementById('welcome-overlay');
            if (ov) ov.classList.remove('active');
        }
        if (!opts?.silent && typeof audio !== 'undefined') audio.playClick();

        // If switching TO exergame from header while camera isn't started yet, initialize webcam now
        if (!isKb && !opts?.keepWelcome && !poseDetector.initialized && !poseDetector.loading) {
            this.startExperience();
        }
    }

    // Called by the welcome overlay's Exergame CTA or when switching to Camera mode.
    startExperience() {
        this.setPlayMode('exergame', { silent: true, keepWelcome: true });
        const btn = document.getElementById('btn-welcome-start');
        const status = document.getElementById('welcome-status');
        const stext = document.getElementById('system-status-text');
        if (typeof audio !== 'undefined') audio.init();
        if (btn) { btn.disabled = true; btn.style.opacity = '0.6'; }
        if (status) status.innerText = 'REQUESTING CAMERA ACCESS…';

        if (!this._camWired) { this._camWired = true; poseDetector.addListener(this._poseCb); }
        poseDetector.init();

        let waited = 0;
        if (this._camPoll) clearInterval(this._camPoll);
        this._camPoll = setInterval(() => {
            waited += 300;
            if (poseDetector.initialized) {
                clearInterval(this._camPoll);
                this._finishWelcome();
            } else if (stext && /ERROR|UNAVAILABLE/i.test(stext.innerText)) {
                clearInterval(this._camPoll);
                if (status) status.innerHTML = '<span style="color:#ff5b5b;">Camera blocked — allow access or switch to Keyboard Mode.</span>';
                if (btn) { btn.disabled = false; btn.style.opacity = '1'; btn.innerText = 'RETRY CAMERA'; }
            } else if (waited > 20000) {
                clearInterval(this._camPoll);
                if (status) status.innerText = 'Still waiting on camera permission — retry or choose Keyboard Mode.';
                if (btn) { btn.disabled = false; btn.style.opacity = '1'; btn.innerText = 'RETRY CAMERA'; }
            }
        }, 300);
    }

    _finishWelcome() {
        const ov = document.getElementById('welcome-overlay');
        if (ov) ov.classList.remove('active');
        this.setPlayMode('exergame', { silent: true });
        if (poseDetector.baselines && poseDetector.baselines.calibrated) this.goToHome();
        else this.goToCalibration();
    }

    // No-camera / keyboard arcade mode: play all 7 games immediately without a webcam.
    startKeyboardMode() {
        if (typeof audio !== 'undefined') audio.init();
        this.setPlayMode('keyboard', { silent: false });
        this.goToHome();
    }

    setupEventListeners() {
        if (this.btnSound) {
            this.btnSound.addEventListener('click', () => {
                audio.init();
                const currentMuted = audio.muted;
                audio.setMuted(!currentMuted);
                this.btnSound.innerText = `Sound: ${!currentMuted ? 'OFF' : 'ON'}`;
                this.btnSound.classList.toggle('pink', !currentMuted);
                audio.playClick();
            });
        }

        const btnSettingsOpen = document.getElementById('btn-settings-open');
        const btnSettingsClose = document.getElementById('btn-settings-close');
        const settingsModal = document.getElementById('settings-modal');

        if (btnSettingsOpen && settingsModal) {
            btnSettingsOpen.addEventListener('click', () => {
                settingsModal.classList.add('active');
                audio.playClick();
            });
        }
        if (btnSettingsClose && settingsModal) {
            btnSettingsClose.addEventListener('click', () => {
                settingsModal.classList.remove('active');
                audio.playClick();
            });
        }

        const sliderMasterVol = document.getElementById('slider-master-vol');
        if (sliderMasterVol) {
            sliderMasterVol.value = String(audio.masterVolume);
            sliderMasterVol.addEventListener('input', (e) => audio.setMasterVolume(parseFloat(e.target.value)));
        }

        const sliderMusicVol = document.getElementById('slider-music-vol');
        if (sliderMusicVol) {
            sliderMusicVol.value = String(audio.musicVolume);
            sliderMusicVol.addEventListener('input', (e) => audio.setMusicVolume(parseFloat(e.target.value)));
        }

        const sliderVoiceVol = document.getElementById('slider-voice-vol');
        if (sliderVoiceVol) {
            sliderVoiceVol.value = String(audio.voiceVolume);
            sliderVoiceVol.addEventListener('input', (e) => audio.setVoiceVolume(parseFloat(e.target.value)));
        }

        const sliderSfxVol = document.getElementById('slider-sfx-vol');
        if (sliderSfxVol) {
            sliderSfxVol.value = String(audio.sfxVolume);
            sliderSfxVol.addEventListener('input', (e) => audio.setSfxVolume(parseFloat(e.target.value)));
        }

        const sliderJumpSens = document.getElementById('slider-jump-sens');
        if (sliderJumpSens) sliderJumpSens.addEventListener('input', (e) => { poseDetector.settings.jumpSensitivity = parseFloat(e.target.value); });

        const sliderSquatSens = document.getElementById('slider-squat-sens');
        if (sliderSquatSens) sliderSquatSens.addEventListener('input', (e) => { poseDetector.settings.squatSensitivity = parseFloat(e.target.value); });

        const toggleSeated = document.getElementById('toggle-seated-mode');
        if (toggleSeated) toggleSeated.addEventListener('change', (e) => { poseDetector.settings.seatedMode = e.target.checked; });

        const selPoseModel = document.getElementById('select-pose-model');
        if (selPoseModel && poseDetector && poseDetector.settings) {
            selPoseModel.value = poseDetector.settings.modelVariant || 'full';
        }
        if (poseDetector && typeof poseDetector._syncEngineReadout === 'function') {
            poseDetector._syncEngineReadout();
        }
    }

    showScreen(screenId) {
        Object.values(this.screens).forEach(screen => {
            if (screen) screen.classList.remove('active');
        });

        if (screenId !== 'summary' && typeof CreatorStudioUI !== 'undefined' && typeof CreatorStudioUI.stopHandsFreeRating === 'function') {
            CreatorStudioUI.stopHandsFreeRating();
        }
        const target = this.screens[screenId];
        if (target) {
            target.classList.add('active');
            this.currentScreen = `screen-${screenId}`;
        }
        if (typeof audio !== 'undefined') audio.playClick();
    }

    goToHome() {
        this.pendingCircuit = false;
        this.showScreen('home');
        const ov = document.getElementById('welcome-overlay');
        if ((!ov || !ov.classList.contains('active')) && typeof Onboarding !== 'undefined' && !Onboarding.isTourDone()) {
            setTimeout(() => {
                if (typeof Onboarding !== 'undefined' && !Onboarding.Tour.active) {
                    Onboarding.Tour.start(false);
                }
            }, 420);
        }
    }

    goToCalibration() {
        this.calibrationState = 'IDLE';
        this.calibrationStepIndex = 0;
        this.calibrationCounter = 0;
        if (this.calibrationInterval) clearInterval(this.calibrationInterval);

        // Core calibration sequence: keeps setup brisk (~30 s) while calibrating key ranges.
        this.calibrationSequence = [
            'VISIBLE_COUNTDOWN',
            'SQUAT_TEST',
            'JUMP_TEST',
            'LEAN_LEFT_TEST',
            'LEAN_RIGHT_TEST',
            'PUNCH_LEFT_TEST',
            'PUNCH_RIGHT_TEST',
            'ARMS_OVERHEAD_TEST',
            'PUSHUP_TEST'
        ];

        for (const [key, step] of Object.entries(CALIBRATION_STEPS)) {
            const el = document.getElementById(step.id);
            if (el) el.style.display = this.calibrationSequence.includes(key) ? 'flex' : 'none';
        }

        document.querySelectorAll('.cal-guide-item').forEach(el => el.classList.remove('active'));
        this.setCalibrationAction('START CALIBRATION', true, 'yellow');

        this.showScreen('calibration');
        this.updateCalibrationFeedback();

        audio.playVoice('Welcome to calibration. Stand still in front of the camera and press start calibration.');
    }

    confirmCalibration() {
        poseDetector.finalizeCalibration();
        if (typeof Store !== 'undefined') Store.saveCalibration(poseDetector.baselines);
        if (window.Cloud?.user) window.Cloud.saveProfile({ calibration: poseDetector.baselines });
        audio.playSuccess();

        if (this.pendingCircuit) {
            this.pendingCircuit = false;
            if (typeof startCircuit === 'function') { startCircuit(); return; }
        }
        this.goToHome();
    }

    // Real-time frame handler from MediaPipe PoseDetector
    onGlobalPoseDetected(results, posture) {
        if (this.currentScreen === 'screen-home') {
            const loadingOverlay = document.getElementById('home-camera-loading');
            if (loadingOverlay && poseDetector.initialized) {
                loadingOverlay.style.opacity = '0';
                setTimeout(() => { loadingOverlay.style.display = 'none'; }, 300);
            }
            const canvas = document.getElementById('home-canvas');
            if (canvas && poseDetector.initialized) poseDetector.draw(canvas, false);
        }

        if (this.currentScreen === 'screen-calibration') {
            const loadingOverlay = document.getElementById('calibration-loading');
            if (loadingOverlay && poseDetector.initialized) {
                loadingOverlay.style.opacity = '0';
                setTimeout(() => { loadingOverlay.style.display = 'none'; }, 300);
            }
            const canvas = document.getElementById('calibration-canvas');
            if (canvas && poseDetector.initialized) poseDetector.draw(canvas, false);

            const visualCanvas = document.getElementById('visual-aid-canvas');
            if (visualCanvas) this.drawVisualAidCanvas(visualCanvas);
            this.updateCalibrationEnvPills(posture);
        }

        if (this.currentScreen === 'screen-game') {
            const canvasPip = document.getElementById('game-canvas-pose');
            if (canvasPip && poseDetector.initialized) poseDetector.draw(canvasPip, false);
        }
    }

    calibrationAction() {
        if (this.calibrationState === 'COMPLETE') {
            this.confirmCalibration();
        } else {
            this.startCalibrationProtocol();
        }
    }

    setCalibrationAction(label, enabled, variant) {
        const btn = document.getElementById('btn-calibration-action');
        if (!btn) return;
        btn.innerText = label;
        btn.classList.remove('yellow', 'green', 'pink');
        btn.classList.add(variant || 'yellow');
        btn.style.opacity = enabled ? '1' : '0.5';
        btn.style.pointerEvents = enabled ? 'auto' : 'none';
    }

    startCalibrationProtocol() {
        audio.init();
        audio.playClick();

        this.calibrationStepIndex = 0;
        this.calibrationState = this.calibrationSequence[0];
        this.calibrationCounter = 30; // 3 seconds at 10 Hz

        audio.playVoice('Step back until your full body is visible.');

        poseDetector.baselines.standingHeadY = null;
        poseDetector.baselines.standingHipY = null;
        poseDetector.baselines.calibrated = false;

        document.querySelectorAll('.cal-guide-item').forEach(el => el.classList.remove('active'));
        this.setCalibrationAction('CALIBRATING…', false, 'yellow');

        if (this.calibrationInterval) clearInterval(this.calibrationInterval);
        this.poseHeld = false;
        this.visualFlashTimer = 0;
        this.calibrationInterval = setInterval(() => this.tickCalibration(), 100);
        this.updateCalibrationFeedback();
    }

    nextCalibrationStep() {
        this.calibrationStepIndex++;
        if (this.calibrationStepIndex < this.calibrationSequence.length) {
            this.calibrationState = this.calibrationSequence[this.calibrationStepIndex];
        } else {
            this.calibrationState = 'COMPLETE';
        }
        return this.calibrationState;
    }

    completeCalibration() {
        this.calibrationState = 'COMPLETE';
        clearInterval(this.calibrationInterval);
        poseDetector.finalizeCalibration();

        this.setCalibrationAction(this.pendingCircuit ? 'START WORKOUT ▶' : 'CONTINUE ▶', true, 'green');
        audio.playVoice('Calibration complete. Press the button to continue.');
    }

    tickCalibration() {
        if (this.currentScreen !== 'screen-calibration') {
            if (this.calibrationInterval) clearInterval(this.calibrationInterval);
            return;
        }

        const posture = poseDetector.posture;
        if (this.visualFlashTimer > 0) this.visualFlashTimer--;

        if (this.calibrationState === 'VISIBLE_COUNTDOWN') {
            if (posture && posture.isFullyVisible) {
                if (this.calibrationCounter === 30) audio.playVoice('Hold still.');
                this.calibrationCounter--;
                if (this.calibrationCounter <= 0) {
                    if (poseDetector.calibrateStanding()) {
                        audio.playSuccess();
                        const visStep = document.getElementById('cal-step-visible');
                        if (visStep) visStep.classList.add('active');
                        this.calibrationCounter = 3;
                        this.poseHeld = false;
                        const next = this.nextCalibrationStep();
                        if (next === 'COMPLETE') {
                            this.completeCalibration();
                        } else if (CALIBRATION_STEPS[next]?.voice) {
                            audio.playVoice('Perfect. ' + CALIBRATION_STEPS[next].voice);
                        }
                    } else {
                        this.calibrationCounter = 30;
                    }
                }
            } else {
                this.calibrationCounter = 30;
            }
        } else {
            const step = CALIBRATION_STEPS[this.calibrationState];
            if (step && step.field && posture) {
                const active = !!posture[step.field];
                if (active && !this.poseHeld) {
                    this.poseHeld = true;
                    this.calibrationCounter--;
                    this.visualFlashTimer = 10;
                    audio.playSuccess();
                    if (this.calibrationCounter <= 0) {
                        const el = document.getElementById(step.id);
                        if (el) el.classList.add('active');
                        const next = this.nextCalibrationStep();
                        if (next === 'COMPLETE') {
                            this.completeCalibration();
                        } else {
                            this.calibrationCounter = 3;
                            this.poseHeld = false;
                            if (CALIBRATION_STEPS[next]?.voice) audio.playVoice(CALIBRATION_STEPS[next].voice);
                        }
                    }
                } else if (!active) {
                    this.poseHeld = false;
                }
            }
        }

        this.updateCalibrationFeedback();
    }

    updateCalibrationProgress() {
        const fill = document.getElementById('cal-progress-fill');
        if (!fill) return;
        const total = this.calibrationSequence.length || 1;
        const idx = this.calibrationStepIndex || 0;
        const state = this.calibrationState;
        const isComplete = state === 'COMPLETE' || idx >= total;
        const done = isComplete ? total : idx;
        const pctVal = Math.round((done / total) * 100);

        fill.style.width = pctVal + '%';
        const set = (id, txt) => { const el = document.getElementById(id); if (el) el.innerText = txt; };
        set('cal-progress-pct', pctVal + '%');
        set('cal-progress-label', isComplete ? `COMPLETE · ${total}/${total}` : `STEP ${Math.min(idx + 1, total)} / ${total}`);

        if (isComplete) {
            set('cal-current-name', 'Calibration complete!');
            set('cal-next-step', '');
        } else if (state === 'IDLE') {
            set('cal-current-name', 'Press START to begin');
            const first = CALIBRATION_STEPS[this.calibrationSequence[0]];
            set('cal-next-step', total > 1 && first ? `FIRST: ${first.label}` : '');
        } else {
            const cur = CALIBRATION_STEPS[state];
            let nm = cur ? cur.label : 'Get ready';
            if (state !== 'VISIBLE_COUNTDOWN' && cur) {
                const completed = Math.min(3, Math.max(0, 3 - this.calibrationCounter));
                nm += `  (${completed}/3)`;
            }
            set('cal-current-name', nm);
            const nextStep = CALIBRATION_STEPS[this.calibrationSequence[idx + 1]];
            set('cal-next-step', nextStep ? `NEXT: ${nextStep.label}` : '');
        }
    }

    updateCalibrationFeedback() {
        this.updateCalibrationProgress();
        const feedbackBox = document.getElementById('calibration-feedback');
        const visualCanvas = document.getElementById('visual-aid-canvas');
        if (visualCanvas) this.drawVisualAidCanvas(visualCanvas);
        if (!feedbackBox) return;

        const posture = poseDetector.posture;
        if (this.calibrationState === 'IDLE') {
            feedbackBox.innerHTML = "STAND STILL IN FRONT OF THE CAMERA AND PRESS 'START CALIBRATION'";
            feedbackBox.style.color = 'var(--primary-cyan)';
        } else if (this.calibrationState === 'VISIBLE_COUNTDOWN') {
            if (posture && posture.isFullyVisible) {
                feedbackBox.innerHTML = 'BODY DETECTED!<br>STABILIZING...';
                feedbackBox.style.color = 'var(--success-green)';
            } else {
                feedbackBox.innerHTML = 'STAND SO YOUR FULL BODY IS VISIBLE IN FRAME.';
                feedbackBox.style.color = 'var(--primary-cyan)';
            }
        } else if (this.calibrationState === 'COMPLETE') {
            feedbackBox.innerHTML = 'CALIBRATION COMPLETE!<br>PRESS THE BUTTON BELOW TO CONTINUE.';
            feedbackBox.style.color = 'var(--success-green)';
        } else {
            const step = CALIBRATION_STEPS[this.calibrationState];
            if (step) {
                feedbackBox.innerHTML = `${step.title}<br>REPS REMAINING: ${this.calibrationCounter}`;
                feedbackBox.style.color = step.color || 'var(--primary-cyan)';
                const el = document.getElementById(step.id);
                if (el) {
                    const spans = el.getElementsByTagName('span');
                    if (spans.length > 1) {
                        const completed = Math.max(0, 3 - this.calibrationCounter);
                        spans[1].innerText = `${step.label} (${completed}/3)`;
                    }
                }
            }
        }
    }

    updateCalibrationEnvPills(posture) {
        const setPill = (id, text, cls) => {
            const el = document.getElementById(id);
            if (!el) return;
            el.innerText = text;
            el.classList.remove('ok', 'warn');
            if (cls) el.classList.add(cls);
        };
        if (!posture || !poseDetector.initialized) {
            setPill('cal-pill-dist', 'DISTANCE: WAITING', '');
            setPill('cal-pill-center', 'CENTER: WAITING', '');
            setPill('cal-pill-light', 'LIGHTING: WAITING', '');
            return;
        }
        if (posture.tooClose) setPill('cal-pill-dist', 'DISTANCE: STEP BACK', 'warn');
        else if (posture.tooFar) setPill('cal-pill-dist', 'DISTANCE: STEP CLOSER', 'warn');
        else if (posture.isFullyVisible) setPill('cal-pill-dist', 'DISTANCE: GREAT ✓', 'ok');
        else setPill('cal-pill-dist', 'DISTANCE: SHOW FULL BODY', 'warn');

        if (posture.tooFarLeft) setPill('cal-pill-center', 'CENTER: SHIFT RIGHT', 'warn');
        else if (posture.tooFarRight) setPill('cal-pill-center', 'CENTER: SHIFT LEFT', 'warn');
        else setPill('cal-pill-center', 'CENTER: GOOD ✓', 'ok');

        if (poseDetector.lowBrightness) setPill('cal-pill-light', 'LIGHTING: LOW LIGHT', 'warn');
        else setPill('cal-pill-light', 'LIGHTING: GOOD ✓', 'ok');
    }

    drawVisualAidCanvas(canvas) {
        const STATE_ANIM = {
            SQUAT_TEST: 'squat', JUMP_TEST: 'jump',
            HIGHKNEE_LEFT_TEST: 'highKneeLeft', HIGHKNEE_RIGHT_TEST: 'highKneeRight',
            KICK_LEFT_TEST: 'kickLeft', KICK_RIGHT_TEST: 'kickRight',
            LEAN_LEFT_TEST: 'leanLeft', LEAN_RIGHT_TEST: 'leanRight',
            PUNCH_LEFT_TEST: 'punchLeft', PUNCH_RIGHT_TEST: 'punchRight',
            CROSSPUNCH_LEFT_TEST: 'crossPunchLeft', CROSSPUNCH_RIGHT_TEST: 'crossPunchRight',
            GUARD_TEST: 'guard', UPPERCUT_LEFT_TEST: 'uppercutLeft', UPPERCUT_RIGHT_TEST: 'uppercutRight',
            CURL_LEFT_TEST: 'curlingLeft', CURL_RIGHT_TEST: 'curlingRight',
            WIDESTANCE_TEST: 'wideStance', ARMS_OVERHEAD_TEST: 'armsOverhead',
            PUSHUP_TEST: 'pushup', COMPLETE: 'aum'
        };
        const anim = STATE_ANIM[this.calibrationState] || 'idle';
        const gifImg = document.getElementById('cal-coach-gif');
        if (gifImg && typeof MissionBriefingEngine !== 'undefined') {
            const info = MissionBriefingEngine.resolveMoveGif(anim);
            if (info && info.gif && gifImg.dataset.src !== info.gif) {
                gifImg.dataset.src = info.gif;
                gifImg.src = info.gif;
            }
        }
        if (canvas.style.display === 'none') return;

        const ctx = canvas.getContext('2d');
        const width = canvas.width;
        const height = canvas.height;
        ctx.clearRect(0, 0, width, height);

        // Background grid
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)';
        ctx.lineWidth = 1;
        for (let x = 20; x < width; x += 20) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
        }
        for (let y = 20; y < height; y += 20) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
        }

        if (typeof HeroSprites !== 'undefined') {
            const phase = (Date.now() % 1100) / 1100;
            const size = Math.min(width, height) * 0.96;
            HeroSprites.drawToCanvas(ctx, anim, phase, Math.round((width - size) / 2), Math.round((height - size) / 2), size);
        }

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        if (this.visualFlashTimer > 0) {
            const alpha = this.visualFlashTimer / 10;
            ctx.fillStyle = `rgba(57, 255, 20, ${0.15 * alpha})`;
            ctx.fillRect(0, 0, width, height);
            ctx.strokeStyle = `rgba(57, 255, 20, ${alpha})`;
            ctx.lineWidth = 5;
            ctx.strokeRect(2, 2, width - 4, height - 4);
            ctx.fillStyle = '#39ff14';
            ctx.font = 'bold 12px monospace';
            ctx.fillText('POSE DETECTED!', width / 2, height - 14);
        } else if (typeof HeroSprites === 'undefined') {
            const step = CALIBRATION_STEPS[this.calibrationState];
            ctx.fillStyle = 'rgba(0, 240, 255, 0.8)';
            ctx.font = '12px monospace';
            ctx.fillText(step ? step.label.toUpperCase() : 'WAITING FOR POSE...', width / 2, height / 2);
        }
    }
}

const app = new AppController();
window.addEventListener('DOMContentLoaded', () => {
    app.init();
});
