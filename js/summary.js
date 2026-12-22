/**
 * Summary & Progression — persists completed workouts, tracks XP/levels/streaks,
 * updates the home progress panel, populates the post-workout summary screen,
 * and renders the downloadable/shareable PNG workout card.
 */

function recordWorkout(stats) {
    if (typeof Store === 'undefined' || !stats) return null;
    const avgHR = stats.hrCount ? Math.round(stats.hrSum / stats.hrCount) : 0;
    const kcal = estimateKcal(stats.reps, stats.elapsed, window.USER_WEIGHT_KG);
    const xpEarned = Math.round(stats.reps * 2 + kcal * 3 + (stats.games || 0) * 15);

    const prog = Store.getProgress();
    const oldLevel = levelInfo(prog.xp).level;

    const d = new Date();
    const today = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    const yd = new Date(Date.now() - 86400000);
    const yesterday = yd.getFullYear() + '-' + (yd.getMonth() + 1) + '-' + yd.getDate();
    if (prog.lastWorkoutDate === today) { /* already counted today, keep streak */ }
    else if (prog.lastWorkoutDate === yesterday) prog.streak = (prog.streak || 0) + 1;
    else prog.streak = 1;
    prog.lastWorkoutDate = today;

    prog.xp += xpEarned;
    prog.totalWorkouts = (prog.totalWorkouts || 0) + 1;
    prog.totalReps = (prog.totalReps || 0) + stats.reps;
    prog.totalCalories = (prog.totalCalories || 0) + kcal;
    prog.level = levelInfo(prog.xp).level;
    Store.saveProgress(prog);

    Store.addWorkout({
        date: today, program: stats.program, reps: stats.reps, kcal,
        elapsed: stats.elapsed, avgHR, peakHR: stats.hrPeak || 0, games: stats.games || 0, xp: xpEarned
    });

    // Cloud mirror (opt-in; no-op when signed out): session workout + progress.
    if (window.Cloud?.user) window.Cloud.recordSession(prog, {
        program: stats.program, reps: stats.reps, score: stats.score || 0, elapsed: stats.elapsed,
        kcal, avgHR, peakHR: stats.hrPeak || 0, games: stats.games || 0, xp: xpEarned
    });

    // Google Sheets Backend sync (workouts + profile + high scores + optional research telemetry)
    if (typeof SheetsBackend !== 'undefined' && SheetsBackend.isConfigured()) {
        const mode = (typeof StoryMode !== 'undefined' && StoryMode.active) ? 'story'
            : ((typeof circuitActive !== 'undefined' && circuitActive) ? 'circuit' : 'single');
        SheetsBackend.logWorkout(stats, {
            mode,
            calories: kcal,
            gameFile: (typeof _activeGameFile !== 'undefined' && _activeGameFile) || stats.program,
            meanEffort: (typeof effortEstimator !== 'undefined' && effortEstimator.effort) || 0,
            hrConfidence: (typeof rppgEstimator !== 'undefined' && rppgEstimator.confidence) || 0
        }).then(() => {
            if (typeof renderSheetsStatus === 'function') renderSheetsStatus();
        }).catch(() => {});
    }

    // Daily Challenge & Achievement Badge evaluation
    if (typeof Engagement !== 'undefined') {
        const dailyRes = Engagement.updateDailyProgress({
            reps: stats.reps || 0,
            kcal,
            score: stats.score || 0,
            sessions: 1
        });
        if (dailyRes.justCompleted) {
            prog.xp += dailyRes.challenge.xp;
            prog.level = levelInfo(prog.xp).level;
            Store.saveProgress(prog);
            Engagement.showToast('DAILY CHALLENGE COMPLETE!', `${dailyRes.challenge.title} (+${dailyRes.challenge.xp} XP)`, '🎯');
        }
        const story = (typeof StoryEngine !== 'undefined' && StoryEngine.loadProgress) ? StoryEngine.loadProgress() : {};
        const achRes = Engagement.evaluateAchievements({
            progress: prog,
            bestScores: Store.getBestScores ? Store.getBestScores() : {},
            story
        });
        if (achRes.newlyUnlocked.length > 0) {
            prog.xp += achRes.newlyUnlocked.length * 50;
            prog.level = levelInfo(prog.xp).level;
            Store.saveProgress(prog);
            achRes.newlyUnlocked.forEach((b) => {
                Engagement.showToast(`BADGE UNLOCKED: ${b.name}`, `${b.desc} (+50 XP)`, b.icon);
            });
        }
        if (typeof renderEngagementHub === 'function') renderEngagementHub();
    }

    return { xpEarned, leveledUp: prog.level > oldLevel, oldLevel, newLevel: prog.level, progress: prog };
}

function renderProgress() {
    if (typeof Store === 'undefined') return;
    const prog = Store.getProgress();
    const info = levelInfo(prog.xp);
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
    set('prog-level', info.level);
    set('prog-workouts', prog.totalWorkouts || 0);
    set('prog-reps', Number(prog.totalReps || 0).toLocaleString());
    set('prog-cal', Number(prog.totalCalories || 0).toLocaleString());
    set('prog-xp-text', info.into + ' / ' + info.need + ' XP');
    const fill = document.getElementById('prog-xp-fill');
    if (fill) fill.style.width = Math.round(info.pct * 100) + '%';
    const streakEl = document.getElementById('prog-streak');
    if (streakEl) {
        streakEl.innerText = (prog.streak > 0) ? (prog.streak + ' DAY STREAK') : 'NO STREAK YET';
        streakEl.classList.toggle('active', prog.streak > 0);
    }

    const histEl = document.getElementById('prog-history');
    if (histEl) {
        const hist = Store.getHistory().slice(0, 3);
        histEl.innerHTML = hist.length
            ? hist.map(h => '<div class="prog-hist-row"><span>' + h.date + '</span><span>' + h.reps + ' reps &middot; ' + h.kcal + ' kcal &middot; +' + h.xp + ' XP</span></div>').join('')
            : '<div class="prog-hist-empty">Complete a workout to start your streak.</div>';
    }
}

function populateSummary(stats, prog) {
    if (!stats) stats = { reps: 0, score: 0, elapsed: 0, hrSum: 0, hrCount: 0, hrPeak: 0, games: 0, program: WORKOUT_PROGRAM.name };
    if (typeof CreatorStudioUI !== 'undefined' && typeof CreatorStudioUI.setupSummaryRating === 'function') {
        CreatorStudioUI.setupSummaryRating(window.__lastPlayedGameKey || '', window.__lastPlayedGameTitle || stats.program);
    }

    const avgHR = stats.hrCount ? Math.round(stats.hrSum / stats.hrCount) : 0;
    const kcal = estimateKcal(stats.reps, stats.elapsed, window.USER_WEIGHT_KG);
    const mins = Math.floor(stats.elapsed / 60), secs = stats.elapsed % 60;
    const timeStr = String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');

    const set = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
    set('summary-score', Number(stats.score).toLocaleString());
    set('summary-reps', stats.reps);
    set('summary-time', timeStr);
    set('summary-calories', kcal + ' kcal');
    set('summary-avghr', avgHR ? avgHR + ' bpm' : '-- bpm');
    set('summary-peakhr', stats.hrPeak ? stats.hrPeak + ' bpm' : '-- bpm');
    set('summary-subtitle', stats.program);

    const headline = document.getElementById('summary-headline');
    if (headline) {
        if (stats.reps > 120) { headline.innerText = 'WORKOUT HERO!'; headline.style.color = 'var(--success-green)'; }
        else { headline.innerText = 'WORKOUT COMPLETE!'; headline.style.color = 'var(--accent-yellow)'; }
    }

    const xpEl = document.getElementById('summary-xp');
    if (xpEl) {
        xpEl.innerHTML = prog
            ? '+' + prog.xpEarned + ' XP' + (prog.leveledUp ? '  ·  <span style="color:var(--success-green)">LEVEL UP &rarr; ' + prog.newLevel + '!</span>' : '')
            : '';
    }

    renderShareCard(Object.assign({}, stats, { avgHR, kcal, timeStr }));
}

function renderShareCard(s) {
    const canvas = document.getElementById('share-card');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const cx = W / 2;
    const pixel = (px) => px + 'px "Press Start 2P", monospace';

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b0718'); bg.addColorStop(1, '#050208');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(0,240,255,0.07)'; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 36) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 36) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    ctx.strokeStyle = '#00f0ff'; ctx.lineWidth = 4;
    ctx.shadowColor = '#00f0ff'; ctx.shadowBlur = 18;
    ctx.strokeRect(14, 14, W - 28, H - 28);
    ctx.shadowBlur = 0;

    ctx.textAlign = 'center';
    ctx.font = pixel(30);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ff007f'; ctx.fillText('FIT-ARCADE', cx + 3, 77);   // hard magenta offset
    ctx.fillStyle = '#00f0ff'; ctx.shadowColor = '#00f0ff'; ctx.shadowBlur = 16;
    ctx.fillText('FIT-ARCADE', cx, 74);                                    // electric cyan face + glow
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#8b85a3'; ctx.font = pixel(11);
    ctx.fillText('MOTION WORKOUT COMPLETE', cx, 102);

    ctx.fillStyle = '#ffea00'; ctx.shadowColor = '#ffea00'; ctx.shadowBlur = 10;
    ctx.font = pixel(15); ctx.fillText(s.program, cx, 146);
    ctx.shadowBlur = 0;

    const stats = [
        ['TIME', s.timeStr, '#00f0ff'],
        ['REPS', String(s.reps), '#39ff14'],
        ['CALORIES', s.kcal + ' kcal', '#ffea00'],
        ['GAMES', String(s.games), '#00f0ff'],
        ['AVG HEART', (s.avgHR || '--') + ' bpm', '#ff007f'],
        ['PEAK HEART', (s.hrPeak || '--') + ' bpm', '#ff3b3b']
    ];
    const colX = [W * 0.28, W * 0.72];
    const rowY = 220, rowH = 96;
    stats.forEach((st, i) => {
        const c = colX[i % 2];
        const y = rowY + Math.floor(i / 2) * rowH;
        ctx.fillStyle = '#8b85a3'; ctx.font = pixel(11); ctx.fillText(st[0], c, y);
        ctx.fillStyle = st[2]; ctx.shadowColor = st[2]; ctx.shadowBlur = 8;
        ctx.font = pixel(23); ctx.fillText(st[1], c, y + 36);
        ctx.shadowBlur = 0;
    });

    const dateStr = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    ctx.fillStyle = '#8b85a3'; ctx.font = pixel(10);
    ctx.fillText(dateStr, cx, H - 58);
    ctx.fillStyle = '#00f0ff'; ctx.font = pixel(11);
    ctx.fillText('CAMERA-CONTROLLED · NO WEARABLES', cx, H - 34);
}

function downloadShareCard() {
    const canvas = document.getElementById('share-card');
    if (!canvas) return;
    canvas.toBlob((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = 'fit-arcade-workout.png';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
}

function shareShareCard() {
    const canvas = document.getElementById('share-card');
    if (!canvas) return;
    canvas.toBlob(async (blob) => {
        const file = new File([blob], 'fit-arcade-workout.png', { type: 'image/png' });
        const shareData = {
            files: [file],
            title: 'My FIT-ARCADE Workout',
            text: 'Just crushed a motion-controlled workout on FIT-ARCADE!'
        };
        try {
            if (navigator.canShare && navigator.canShare(shareData)) { await navigator.share(shareData); return; }
        } catch (e) { /* fall through */ }
        downloadShareCard();
    }, 'image/png');
}
