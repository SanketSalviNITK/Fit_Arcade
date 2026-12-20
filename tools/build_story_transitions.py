"""
Render all 9 FIT-ARCADE Story Mode "Reality Shift" transition videos (MP4 + synthesized SFX).

Each 2.6-second 30 fps H.264 MP4 morphs a chapter's Arcane 2.5D cutscene key-art plate
into the real opening frame of that chapter's 16-bit Phaser game via:
  - 0.00s-0.88s: Kinetic Arcane camera push-in, anime speed-lines & tactical HUD lock-on
  - 0.88s-1.82s: Blazing neon cyber-scanline + mosaic pixel-block dissolution (Arcane -> 16-Bit)
  - 1.82s-2.60s: Arcade snap onto the pure 16-bit opening frame for a seamless live handoff
"""

import json
import math
import os
import subprocess
import tempfile
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
CINEMATIC_DIR = ROOT / "assets" / "story" / "cinematic"
OPENINGS_DIR = Path(
    os.environ.get(
        "OPENINGS_DIR",
        r"C:\Users\sanke\.gemini\antigravity\brain\dc1239ff-5463-4ccb-9f10-362d1075ce08\scratch\game_openings",
    )
)
OUT_DIR = ROOT / "assets" / "video" / "transitions"
OUT_DIR.mkdir(parents=True, exist_ok=True)

FPS = 30
DURATION = 2.60
NUM_FRAMES = int(round(FPS * DURATION))  # 78 frames
SAMPLE_RATE = 44100

CHAPTERS = [
    {
        "num": 1,
        "act": "ACT I · REACH THE CURE",
        "title": "SKYLINE PERIMETER",
        "game": "JETPACK FLAPPY",
        "motion": "ARMS UP / JUMP TO THRUST  ·  PUNCH TO BLAST",
        "plate": "ch1-intro.jpg",
        "opening": "ch1.png",
        "w": 800,
        "h": 600,
        "accent": (0, 229, 255),
        "pitch_mult": 1.00,
    },
    {
        "num": 2,
        "act": "ACT I · REACH THE CURE",
        "title": "ALLEY LOCKDOWN",
        "game": "HOVERBOARD ALLEY",
        "motion": "LEAN LEFT / RIGHT TO CARVE  ·  JUMP BARRICADES",
        "plate": "ch2-intro.jpg",
        "opening": "ch2.png",
        "w": 800,
        "h": 600,
        "accent": (255, 42, 109),
        "pitch_mult": 1.06,
    },
    {
        "num": 3,
        "act": "ACT I · REACH THE CURE",
        "title": "THE TOXIC VAULT",
        "game": "INDUSTRIAL ROPE",
        "motion": "HIGH KNEES / CURLS TO CLIMB  ·  LEAN TO SWING",
        "plate": "ch3-intro.jpg",
        "opening": "ch3.png",
        "w": 800,
        "h": 600,
        "accent": (34, 229, 139),
        "pitch_mult": 0.96,
    },
    {
        "num": 4,
        "act": "ACT II · STORM THE MAINFRAME",
        "title": "SKYLINE PURSUIT",
        "game": "ROOFTOP RUNNER",
        "motion": "JUMP GAPS  ·  SQUAT DRONES  ·  PUNCH BARRIERS",
        "plate": "ch4-intro.jpg",
        "opening": "ch4.png",
        "w": 800,
        "h": 400,
        "accent": (0, 229, 255),
        "pitch_mult": 1.12,
    },
    {
        "num": 5,
        "act": "ACT II · STORM THE MAINFRAME",
        "title": "BOULEVARD AMBUSH",
        "game": "STREET BRAWLER",
        "motion": "JAB · UPPERCUT · KICK · GUARD LASERS",
        "plate": "ch5-intro.jpg",
        "opening": "ch5.png",
        "w": 800,
        "h": 600,
        "accent": (255, 42, 109),
        "pitch_mult": 0.92,
    },
    {
        "num": 6,
        "act": "ACT II · STORM THE MAINFRAME",
        "title": "MAINFRAME SHAFT",
        "game": "NEON WALL CLIMBER",
        "motion": "JUMP TO CLIMB  ·  CROSS-PUNCH TO LEAP WALLS",
        "plate": "ch6-intro.jpg",
        "opening": "ch6.png",
        "w": 800,
        "h": 600,
        "accent": (255, 184, 0),
        "pitch_mult": 1.03,
    },
    {
        "num": 7,
        "act": "ACT II · STORM THE MAINFRAME",
        "title": "EXPRESS TUNNEL",
        "game": "CYBER-TRAIN CRAWL",
        "motion": "SUPERMAN PUSH-UP OVER WIRES  ·  SQUAT UNDER BEAMS",
        "plate": "ch7-intro.jpg",
        "opening": "ch7.png",
        "w": 800,
        "h": 600,
        "accent": (255, 106, 0),
        "pitch_mult": 0.98,
    },
    {
        "num": 8,
        "act": "ACT III · FINAL BOSS",
        "title": "MAINFRAME SHOWDOWN",
        "game": "VEX-9 BOSS CORE",
        "motion": "PUNCH BOLTS · UPPERCUT ARMOR · ARMS UP CURE SURGE",
        "plate": "ch8-intro.jpg",
        "opening": "ch8.png",
        "w": 800,
        "h": 600,
        "accent": (255, 42, 109),
        "pitch_mult": 0.85,
    },
    {
        "num": 9,
        "act": "ACT IV · RECOVERY FINALE",
        "title": "RESONANCE SANCTUARY",
        "game": "AUM BREATH & HEART RATE",
        "motion": "SLOW DEEP BREATHS  ·  5x STEADY HARMONIC AUM CHANT",
        "plate": "ch9-intro.jpg",
        "opening": "ch9.png",
        "w": 800,
        "h": 600,
        "accent": (34, 229, 139),
        "pitch_mult": 0.78,
    },
]


def load_font(candidates, size):
    for p in candidates:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except OSError:
                pass
    return ImageFont.load_default()


FONT_MONO_CANDIDATES = [
    r"C:\Windows\Fonts\consolab.ttf",
    r"C:\Windows\Fonts\lucon.ttf",
    r"C:\Windows\Fonts\courbd.ttf",
]
FONT_TITLE_CANDIDATES = [
    r"C:\Windows\Fonts\segoeuib.ttf",
    r"C:\Windows\Fonts\arialbd.ttf",
    r"C:\Windows\Fonts\impact.ttf",
]


def cover_fit(img: Image.Image, target_w: int, target_h: int) -> Image.Image:
    src_w, src_h = img.size
    scale = max(target_w / src_w, target_h / src_h)
    nw, nh = int(round(src_w * scale)), int(round(src_h * scale))
    resized = img.resize((nw, nh), Image.Resampling.LANCZOS)
    left = (nw - target_w) // 2
    top = (nh - target_h) // 2
    return resized.crop((left, top, left + target_w, top + target_h))


def zoom_crop(arr: np.ndarray, zoom: float, dx: float = 0.0, dy: float = 0.0, nearest: bool = False) -> np.ndarray:
    h, w = arr.shape[:2]
    if abs(zoom - 1.0) < 1e-4 and abs(dx) < 0.5 and abs(dy) < 0.5:
        return arr.copy()
    cw = max(2, int(round(w / zoom)))
    ch = max(2, int(round(h / zoom)))
    cx = w / 2.0 + dx
    cy = h / 2.0 + dy
    x0 = int(round(max(0, min(w - cw, cx - cw / 2.0))))
    y0 = int(round(max(0, min(h - ch, cy - ch / 2.0))))
    crop = Image.fromarray(arr[y0 : y0 + ch, x0 : x0 + cw])
    resample = Image.Resampling.NEAREST if nearest else Image.Resampling.BILINEAR
    return np.asarray(crop.resize((w, h), resample), dtype=np.uint8)


def pixelate_arr(arr: np.ndarray, block: int) -> np.ndarray:
    if block <= 1:
        return arr
    h, w = arr.shape[:2]
    sw = max(2, w // block)
    sh = max(2, h // block)
    im = Image.fromarray(arr)
    small = im.resize((sw, sh), Image.Resampling.BILINEAR)
    return np.asarray(small.resize((w, h), Image.Resampling.NEAREST), dtype=np.uint8)


def make_vignette(w: int, h: int) -> np.ndarray:
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx = (xx / (w - 1) - 0.5) * 2.0
    ny = (yy / (h - 1) - 0.5) * 2.0
    r = np.sqrt(nx * nx + ny * ny)
    vig = np.clip(1.0 - np.clip((r - 0.55) / 0.95, 0.0, 1.0) ** 1.7 * 0.62, 0.35, 1.0)
    return vig[:, :, None]


def synthesize_sfx_wav(wav_path: Path, pitch_mult: float = 1.0, calm: bool = False):
    n = int(SAMPLE_RATE * DURATION)
    t = np.linspace(0.0, DURATION, n, endpoint=False, dtype=np.float64)

    sig = np.zeros(n, dtype=np.float64)

    # 1. Sub-bass + analog riser (0.00 -> 1.82s)
    m1 = t < 1.85
    t1 = t[m1]
    env1 = np.sin(np.pi * np.clip(t1 / 1.85, 0.0, 1.0)) ** 0.7
    f_sub = (52.0 + 48.0 * (t1 / 1.85) ** 1.6) * pitch_mult
    ph_sub = 2.0 * np.pi * np.cumsum(f_sub) / SAMPLE_RATE
    f_rise = (140.0 + (340.0 if calm else 620.0) * (t1 / 1.85) ** 2.1) * pitch_mult
    ph_rise = 2.0 * np.pi * np.cumsum(f_rise) / SAMPLE_RATE
    sig[m1] += (0.34 * np.sin(ph_sub) + 0.16 * np.sin(ph_rise) + 0.07 * np.sin(2.0 * ph_rise)) * env1

    # 2. Tactical HUD lock-on double blip (0.20s & 0.34s)
    for bt, bf in [(0.20, 880.0 * pitch_mult), (0.34, 1174.7 * pitch_mult)]:
        mb = (t >= bt) & (t < bt + 0.09)
        tb = t[mb] - bt
        sig[mb] += 0.16 * np.sin(2.0 * np.pi * bf * tb) * np.exp(-tb * 42.0)

    # 3. Cyber-scanline 16-bit pixelization arpeggio + airy warp (0.86s -> 1.84s)
    m2 = (t >= 0.86) & (t < 1.86)
    t2 = t[m2] - 0.86
    env2 = np.sin(np.pi * np.clip(t2 / 1.00, 0.0, 1.0))
    arp_notes = np.array([261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.5]) * pitch_mult
    idx = np.clip((t2 * (11.0 if calm else 16.0)).astype(int) % len(arp_notes), 0, len(arp_notes) - 1)
    arp_f = arp_notes[idx]
    arp_ph = 2.0 * np.pi * np.cumsum(arp_f) / SAMPLE_RATE
    sq = np.sign(np.sin(arp_ph)) * (0.045 if calm else 0.075) + np.sin(arp_ph) * 0.09
    rng = np.random.default_rng(42 + int(pitch_mult * 100))
    noise = rng.normal(0.0, 1.0, size=t2.shape)
    # Softly low-pass smooth the noise for an airy laser whoosh
    kernel = np.ones(15) / 15.0
    whoosh = np.convolve(noise, kernel, mode="same") * (0.09 if calm else 0.14)
    sig[m2] += (sq + whoosh) * env2

    # 4. Crisp arcade engagement chord + sub impact at 1.82s
    m3 = t >= 1.82
    t3 = t[m3] - 1.82
    chord_freqs = [261.63, 392.00, 523.25, 659.25] if not calm else [220.0, 329.63, 440.0, 554.37]
    chord = sum(np.sin(2.0 * np.pi * f * pitch_mult * t3) for f in chord_freqs) / len(chord_freqs)
    sub_hit = np.sin(2.0 * np.pi * (92.0 * np.exp(-t3 * 5.0) + 42.0) * t3) * np.exp(-t3 * 7.0)
    sig[m3] += 0.28 * chord * np.exp(-t3 * 4.5) + 0.34 * sub_hit

    # Smooth fade-out tail so audio ends cleanly before gameplay starts
    fade_out = np.clip((DURATION - t) / 0.14, 0.0, 1.0)
    sig *= fade_out

    # Normalize safely to -3 dB peak
    peak = np.max(np.abs(sig)) or 1.0
    sig = np.clip(sig / peak * 0.72, -1.0, 1.0)

    # Slight stereo widening (micro delay on R channel)
    delay = int(0.0022 * SAMPLE_RATE)
    left = sig
    right = np.concatenate([np.zeros(delay), sig[:-delay]])
    stereo = np.column_stack([left, right])
    pcm = (stereo * 32767.0).astype(np.int16)

    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(pcm.tobytes())


def ease_in_out(x: float) -> float:
    x = max(0.0, min(1.0, x))
    return x * x * (3.0 - 2.0 * x)


def ease_out_cubic(x: float) -> float:
    x = max(0.0, min(1.0, x))
    return 1.0 - (1.0 - x) ** 3


def render_chapter_video(ch: dict) -> dict:
    w, h = ch["w"], ch["h"]
    accent = ch["accent"]
    ar_hex = "#%02x%02x%02x" % accent

    plate_path = CINEMATIC_DIR / ch["plate"]
    opening_path = OPENINGS_DIR / ch["opening"]
    out_mp4 = OUT_DIR / f"ch{ch['num']}.mp4"

    arcane_img = cover_fit(Image.open(plate_path).convert("RGB"), w, h)
    game_img = cover_fit(Image.open(opening_path).convert("RGB"), w, h)

    arcane_arr = np.asarray(arcane_img, dtype=np.uint8)
    game_arr = np.asarray(game_img, dtype=np.uint8)
    game_pix12 = pixelate_arr(game_arr, 12)
    game_pix6 = pixelate_arr(game_arr, 6)
    arcane_pix10 = pixelate_arr(arcane_arr, 10)
    vig = make_vignette(w, h)

    # Fonts scaled gently for 800x400 vs 800x600
    compact = h < 500
    f_kicker = load_font(FONT_MONO_CANDIDATES, 13 if compact else 14)
    f_title = load_font(FONT_TITLE_CANDIDATES, 32 if compact else 42)
    f_sub = load_font(FONT_MONO_CANDIDATES, 12 if compact else 14)
    f_ready = load_font(FONT_MONO_CANDIDATES, 18 if compact else 22)

    # Deterministic speed-lines & spark particles
    rng = np.random.default_rng(1000 + ch["num"] * 37)
    speed_angles = rng.uniform(0.0, 2.0 * math.pi, size=36)
    speed_r0 = rng.uniform(0.42, 0.72, size=36)
    speed_len = rng.uniform(0.24, 0.55, size=36)
    spark_xs = rng.uniform(12, w - 12, size=48)
    spark_sizes = rng.integers(4, 11, size=48)
    spark_speeds = rng.uniform(35, 110, size=48)

    with tempfile.TemporaryDirectory() as td:
        wav_path = Path(td) / f"ch{ch['num']}.wav"
        synthesize_sfx_wav(wav_path, pitch_mult=ch["pitch_mult"], calm=(ch["num"] == 9))

        cmd = [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-s",
            f"{w}x{h}",
            "-r",
            str(FPS),
            "-i",
            "-",
            "-i",
            str(wav_path),
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "21",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            "-c:a",
            "aac",
            "-b:a",
            "128k",
            "-shortest",
            str(out_mp4),
        ]

        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        assert proc.stdin is not None

        for fi in range(NUM_FRAMES):
            t = fi / FPS

            # ---- Base Layer Composition ----
            if t < 0.88:
                # Phase 1: Kinetic Arcane Push-In
                p = ease_in_out(t / 0.88)
                zoom = 1.0 + 0.22 * p
                jitter = (2.5 * p) if p > 0.65 else 0.0
                dx = math.sin(t * 48.0) * jitter
                dy = math.cos(t * 53.0) * jitter * 0.6
                frame = zoom_crop(arcane_arr, zoom, dx, dy, nearest=False)
                frame = np.clip(frame.astype(np.float32) * vig, 0, 255).astype(np.uint8)

                # Subtle chromatic split at impact peak (0.20..0.38s and 0.72..0.88s)
                if 0.20 <= t <= 0.36 or t >= 0.72:
                    shift = 5 if t >= 0.72 else 3
                    shifted = frame.copy()
                    shifted[:, shift:, 0] = frame[:, :-shift, 0]
                    shifted[:, :-shift, 2] = frame[:, shift:, 2]
                    frame = shifted

            elif t < 1.82:
                # Phase 2: Neon Cyber-Scanline Pixelation Morph (Arcane -> 16-Bit)
                m = (t - 0.88) / (1.82 - 0.88)
                ms = ease_in_out(m)
                scan_y = int(round(-40 + (h + 80) * ms))

                # Zoomed Arcane below scanline, settling 16-bit game above scanline
                arc_zoom = 1.22 + 0.06 * m
                arc_f = zoom_crop(arcane_arr, arc_zoom, nearest=False)
                arc_f = np.clip(arc_f.astype(np.float32) * vig, 0, 255).astype(np.uint8)
                arc_px = zoom_crop(arcane_pix10, arc_zoom, nearest=True)

                g_zoom = 1.08 - 0.04 * ms
                g_crisp = zoom_crop(game_arr, g_zoom, nearest=True)
                g_p12 = zoom_crop(game_pix12, g_zoom, nearest=True)
                g_p6 = zoom_crop(game_pix6, g_zoom, nearest=True)

                frame = arc_f.copy()

                # Horizontal glitch slices just below the scanline
                for sl in range(3):
                    gy = scan_y + 18 + sl * 24
                    if 0 <= gy < h - 8:
                        off = int(math.sin(fi * 3.7 + sl * 2.1) * 14)
                        if off != 0:
                            frame[gy : gy + 6] = np.roll(frame[gy : gy + 6], off, axis=1)

                # Above scanline: progressive 16-bit reveal!
                # [scan_y - 18 .. scan_y + 12]: pixelated Arcane shatter
                y_shat0 = max(0, scan_y - 18)
                y_shat1 = min(h, scan_y + 12)
                if y_shat1 > y_shat0:
                    frame[y_shat0:y_shat1] = arc_px[y_shat0:y_shat1]

                # [scan_y - 52 .. scan_y - 18]: chunky 12px 16-bit game blocks
                y_p12_0 = max(0, scan_y - 52)
                y_p12_1 = min(h, scan_y - 18)
                if y_p12_1 > y_p12_0:
                    frame[y_p12_0:y_p12_1] = g_p12[y_p12_0:y_p12_1]

                # [scan_y - 84 .. scan_y - 52]: medium 6px blocks
                y_p6_0 = max(0, scan_y - 84)
                y_p6_1 = min(h, scan_y - 52)
                if y_p6_1 > y_p6_0:
                    frame[y_p6_0:y_p6_1] = g_p6[y_p6_0:y_p6_1]

                # [0 .. scan_y - 84]: crystal-clear 16-bit Phaser opening frame!
                y_crisp1 = max(0, min(h, scan_y - 84))
                if y_crisp1 > 0:
                    frame[0:y_crisp1] = g_crisp[0:y_crisp1]

                # Neon scanwave bloom across the wavefront
                yy = np.arange(h, dtype=np.float32)[:, None]
                dist = np.abs(yy - scan_y)
                glow = np.exp(-((dist / 26.0) ** 2))[:, :, None]
                core = np.exp(-((dist / 5.5) ** 2))[:, :, None]
                acc_vec = np.array(accent, dtype=np.float32)[None, None, :]
                frame = np.clip(
                    frame.astype(np.float32) + glow * acc_vec * 0.95 + core * 235.0,
                    0,
                    255,
                ).astype(np.uint8)

            else:
                # Phase 3: Arcade Lock & Seamless Handoff onto Pure 16-Bit Opening Frame
                r = min(1.0, (t - 1.82) / (DURATION - 1.82))
                g_zoom = 1.04 - 0.04 * ease_out_cubic(min(1.0, r / 0.72))
                frame = zoom_crop(game_arr, g_zoom, nearest=True)

                # Brief crisp electric flash right at 1.82s
                if r < 0.22:
                    flash = (1.0 - r / 0.22) ** 2 * 0.48
                    acc_vec = np.array(accent, dtype=np.float32)[None, None, :]
                    frame = np.clip(
                        frame.astype(np.float32) * (1.0 - flash * 0.3) + (acc_vec * 0.55 + 115.0) * flash,
                        0,
                        255,
                    ).astype(np.uint8)

            # ---- Vector HUD / Speed-Lines / Sparks Overlay (Pillow RGBA) ----
            pil_base = Image.fromarray(frame).convert("RGBA")
            ov = Image.new("RGBA", (w, h), (0, 0, 0, 0))
            draw = ImageDraw.Draw(ov)

            # Anime / Cyber radial speed-lines during push-in & early morph
            if t < 1.25:
                sl_alpha = int(min(1.0, t / 0.45) * (1.0 if t < 0.92 else max(0.0, 1.0 - (t - 0.92) / 0.33)) * 135)
                if sl_alpha > 4:
                    cx, cy = w / 2.0, h / 2.0
                    diag = math.hypot(cx, cy)
                    for ang, r0, ln in zip(speed_angles, speed_r0, speed_len):
                        rr0 = (r0 - (t * 0.18) % 0.14) * diag
                        rr1 = rr0 + ln * diag
                        x0, y0 = cx + math.cos(ang) * rr0, cy + math.sin(ang) * rr0
                        x1, y1 = cx + math.cos(ang) * rr1, cy + math.sin(ang) * rr1
                        draw.line([(x0, y0), (x1, y1)], fill=(*accent, sl_alpha), width=2)

            # Pixel-block sparks trailing behind the scanwave
            if 0.88 <= t < 1.82:
                m = (t - 0.88) / (1.82 - 0.88)
                scan_y = -40 + (h + 80) * ease_in_out(m)
                for sx, sz, spd in zip(spark_xs, spark_sizes, spark_speeds):
                    sy = scan_y - ((t * spd * 1.4 + sx * 0.3) % 72.0)
                    if 0 <= sy < h:
                        a = int(max(0.0, 1.0 - (scan_y - sy) / 72.0) * 210)
                        s = int(sz)
                        draw.rectangle([sx, sy, sx + s, sy + s], fill=(*accent, a))

            # Phase 1-2 Tactical HUD Lock-On Card (0.12s -> 1.78s)
            if 0.12 <= t <= 1.78:
                in_a = min(1.0, (t - 0.12) / 0.18)
                out_a = 1.0 if t < 1.50 else max(0.0, 1.0 - (t - 1.50) / 0.28)
                hud_a = in_a * out_a
                if hud_a > 0.03:
                    # Centered tactical card
                    box_w = int(w * 0.80)
                    box_h = 128 if compact else 156
                    bx = (w - box_w) // 2
                    by = (h - box_h) // 2
                    # Lock-in corner bracket squeeze
                    squeeze = int((1.0 - ease_out_cubic(min(1.0, (t - 0.12) / 0.28))) * 34)

                    draw.rectangle(
                        [bx, by, bx + box_w, by + box_h],
                        fill=(8, 12, 22, int(196 * hud_a)),
                        outline=(*accent, int(95 * hud_a)),
                        width=1,
                    )
                    # Left vertical accent bar
                    draw.rectangle([bx, by, bx + 5, by + box_h], fill=(*accent, int(255 * hud_a)))

                    # Corner target brackets
                    bl = 20
                    ca = int(240 * hud_a)
                    x0, y0, x1, y1 = bx - squeeze, by - squeeze, bx + box_w + squeeze, by + box_h + squeeze
                    for (px, py, dx_s, dy_s) in [
                        (x0, y0, 1, 1),
                        (x1, y0, -1, 1),
                        (x0, y1, 1, -1),
                        (x1, y1, -1, -1),
                    ]:
                        draw.line([(px, py), (px + dx_s * bl, py)], fill=(*accent, ca), width=3)
                        draw.line([(px, py), (px, py + dy_s * bl)], fill=(*accent, ca), width=3)

                    # Top kicker line
                    kicker = f"CH 0{ch['num']} // {ch['act']}  ·  REALITY SHIFT"
                    draw.text((bx + 22, by + (14 if compact else 18)), kicker, font=f_kicker, fill=(*accent, int(245 * hud_a)))

                    # Main chapter title (with subtle chromatic ghost on slam)
                    title_y = by + (38 if compact else 48)
                    if t < 0.42:
                        draw.text((bx + 25, title_y), ch["title"], font=f_title, fill=(255, 42, 109, int(150 * hud_a)))
                        draw.text((bx + 19, title_y), ch["title"], font=f_title, fill=(0, 229, 255, int(150 * hud_a)))
                    draw.text((bx + 22, title_y), ch["title"], font=f_title, fill=(248, 250, 252, int(255 * hud_a)))

                    # Motion cue pill at bottom of tactical card
                    cue_y = by + (88 if compact else 108)
                    cue_h = 26 if compact else 30
                    draw.rectangle(
                        [bx + 20, cue_y, bx + box_w - 20, cue_y + cue_h],
                        fill=(*accent, int(36 * hud_a)),
                        outline=(*accent, int(155 * hud_a)),
                        width=1,
                    )
                    cue_txt = f"MOVE  ▸  {ch['motion']}"
                    draw.text((bx + 32, cue_y + (6 if compact else 7)), cue_txt, font=f_sub, fill=(241, 245, 249, int(250 * hud_a)))

            # Phase 3 Snappy "ENGAGING STAGE" pulse (1.88s -> 2.40s) then 100% pure 16-bit frame
            if 1.88 <= t <= 2.42:
                in_r = min(1.0, (t - 1.88) / 0.10)
                out_r = 1.0 if t < 2.22 else max(0.0, 1.0 - (t - 2.22) / 0.20)
                ra = in_r * out_r
                if ra > 0.03:
                    label = f"▸  {ch['game']}  ·  GET READY!"
                    tw = draw.textlength(label, font=f_ready)
                    pw = int(tw + 48)
                    ph = 42 if compact else 48
                    px = (w - pw) // 2
                    py = int(h * 0.44) - ph // 2
                    draw.rectangle(
                        [px, py, px + pw, py + ph],
                        fill=(8, 12, 22, int(212 * ra)),
                        outline=(*accent, int(245 * ra)),
                        width=2,
                    )
                    draw.text(
                        (px + 24, py + (10 if compact else 11)),
                        label,
                        font=f_ready,
                        fill=(248, 250, 252, int(255 * ra)),
                    )

            composited = Image.alpha_composite(pil_base, ov).convert("RGB")
            proc.stdin.write(composited.tobytes())

        proc.stdin.close()
        ret = proc.wait()
        if ret != 0:
            raise RuntimeError(f"ffmpeg failed for ch{ch['num']} with code {ret}")

    size_kb = round(out_mp4.stat().st_size / 1024, 1)
    print(f"[OK] ch{ch['num']}.mp4 ({w}x{h}, {DURATION:.2f}s, {size_kb} KB) [{ar_hex}]")
    return {
        "chapter": ch["num"],
        "file": f"assets/video/transitions/ch{ch['num']}.mp4",
        "width": w,
        "height": h,
        "duration": DURATION,
        "size_kb": size_kb,
        "title": ch["title"],
        "motion": ch["motion"],
    }


def main():
    manifest = []
    for ch in CHAPTERS:
        manifest.append(render_chapter_video(ch))
    manifest_path = OUT_DIR / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    total_kb = round(sum(m["size_kb"] for m in manifest), 1)
    print(f"Rendered {len(manifest)} transition videos ({total_kb} KB total) -> {manifest_path}")


if __name__ == "__main__":
    main()
