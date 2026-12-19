/**
 * MoveDemo — looping pose coach that demonstrates the EXPECTED move next to the
 * game viewport. Uses FIT-ARCADE's canonical pixel-art HeroRig (Nova) so the
 * coach matches the in-game character across all 20 detected exercises.
 */
const MoveDemo = (function () {
    let canvas = null, ctx = null, raf = null, active = false;
    let move = 'idle', t = 0, last = 0;

    function drawBackground(W, H) {
        // Subtle cyberpunk grid + neon floor pedestal
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)';
        ctx.lineWidth = 1;
        for (let x = 24; x < W; x += 24) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
        }
        for (let y = 24; y < H; y += 24) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
        }
        // Floor glow ellipse
        const cy = Math.round(H * 0.80);
        const grad = ctx.createRadialGradient(W / 2, cy, 8, W / 2, cy, W * 0.38);
        grad.addColorStop(0, move === 'idle' ? 'rgba(0, 240, 255, 0.25)' : 'rgba(255, 0, 127, 0.32)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(W / 2, cy, W * 0.40, 22, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    function draw() {
        if (!ctx) return;
        const W = canvas.width, H = canvas.height;
        ctx.clearRect(0, 0, W, H);
        drawBackground(W, H);

        if (typeof HeroSprites !== 'undefined') {
            const size = Math.min(W, H) * 0.90;
            const dx = Math.round((W - size) / 2);
            const dy = Math.round((H - size) / 2 - 6);
            HeroSprites.drawToCanvas(ctx, move, t, dx, dy, size);
        }
    }

    function loop(ts) {
        if (!active) return;
        const dt = last ? (ts - last) / 1000 : 0;
        last = ts;
        t = (t + dt / 1.05) % 1;
        draw();
        raf = requestAnimationFrame(loop);
    }

    return {
        init(cv) { canvas = cv; ctx = cv.getContext('2d'); },
        show(m) { if (m && m !== move) { move = m; t = 0; } },
        start() { if (active) return; active = true; last = 0; raf = requestAnimationFrame(loop); },
        stop() {
            active = false;
            if (raf) { cancelAnimationFrame(raf); raf = null; }
            if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
    };
})();
