"""
Render a polished 42-second 1280x720 30 fps H.264 Showcase Trailer MP4 for FIT-ARCADE
combining live captured Hub/Story/Briefing/Boss/Sanctuary/Analytics/Leaderboard screens
with smooth Ken Burns motion, neon lower-third callout banners, crossfades, and a
synthesized synthwave arcade soundtrack.
"""

import math
import os
import subprocess
import tempfile
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ART_DIR = Path(
    os.environ.get(
        "FIT_ARCADE_ART_DIR",
        r"C:\Users\sanke\.gemini\antigravity\brain\dc1239ff-5463-4ccb-9f10-362d1075ce08",
    )
)
OUT_MP4 = ART_DIR / "fit_arcade_showcase.mp4"

W, H = 1280, 720
FPS = 30
SAMPLE_RATE = 44100
XFADE_FRAMES = 10  # 0.33s crisp crossfade between scenes

SLIDES = [
    {
        "img": ROOT / "assets/story/cinematic/prologue.jpg",
        "dur": 4.0,
        "kicker": "BROWSER-BASED EXERGAME & ARCADE DECK",
        "title": "FIT-ARCADE",
        "sub": "9 Full-Body Stages · 22 Webcam Moves · Keyboard Mode · Zero Install",
        "accent": (255, 184, 0),
        "zoom": (1.00, 1.10),
        "title_card": True,
    },
    {
        "img": ART_DIR / "eng-5-custom-picker.png",
        "dur": 4.2,
        "kicker": "GUIDED WORKOUTS & PRESETS",
        "title": "CUSTOM CIRCUITS & DAILY CHALLENGES",
        "sub": "5 Presets + 9-Stage Custom Picker · Rotating Daily XP Missions · Live Toast Popups",
        "accent": (0, 229, 255),
        "zoom": (1.00, 1.05),
    },
    {
        "img": ART_DIR / "arcane-1-prologue-vex9.png",
        "dur": 4.0,
        "kicker": "STORY CAMPAIGN · OPERATION: CURE DRIVE",
        "title": "ARCANE 2.5D VOICED CUTSCENES",
        "sub": "4 Acts · 9 Chapters · 21 Studio-Mastered Voiceovers · Live 16-Bit Retro Toggle",
        "accent": (255, 42, 109),
        "zoom": (1.02, 1.07),
    },
    {
        "img": ART_DIR / "arcane-3-cure-acquired.png",
        "dur": 3.5,
        "kicker": "DUAL-STYLE CINEMATICS",
        "title": "NOVA VS. ROGUE AI VEX-9",
        "sub": "Recover the Cure Drive · Storm the Mainframe · Restore City Resonance",
        "accent": (255, 184, 0),
        "zoom": (1.00, 1.06),
    },
    {
        "img": ART_DIR / "briefing-1-exergame-warmup.png",
        "dur": 4.2,
        "kicker": "INTERACTIVE NOVA MOTION COACH",
        "title": "14 LOOPING MOTION GIFS & LIVE WARM-UP",
        "sub": "Test Each Move on Camera to Light Cards Green · Upgraded Left-Rail Pose Coach",
        "accent": (34, 229, 139),
        "zoom": (1.00, 1.05),
    },
    {
        "img": ART_DIR / "trans-3-ch8-boss-morph.png",
        "dur": 4.2,
        "kicker": "SEAMLESS STAGE TRANSITION VIDEOS",
        "title": "ARCANE → 16-BIT REALITY SHIFT",
        "sub": "9 Preloaded MP4 Morphs Bridging Cutscenes Directly Into Live Gameplay",
        "accent": (255, 42, 109),
        "zoom": (1.00, 1.06),
    },
    {
        "img": ART_DIR / "briefing-3-live-coach-rail.png",
        "dur": 3.8,
        "kicker": "22 FULL-BODY WEBCAM MOTIONS",
        "title": "5-MOVE COMBAT, PARKOUR, CLIMB & BOSS",
        "sub": "Arm Flaps · Lat Pull-Downs · Continuous Hoverboard Lean · Superman Push-Ups",
        "accent": (0, 229, 255),
        "zoom": (1.00, 1.05),
    },
    {
        "img": ART_DIR / "scratch/game_openings/ch9.png",
        "dur": 4.2,
        "kicker": "CHAPTER 9 · RESONANCE SANCTUARY",
        "title": "WEBCAM rPPG HEART RATE & 5× AUM BREATH",
        "sub": "Live 48-Bar Acoustic FFT Power Graph · Pre-Flight Mic Check · Vagal Cool-Down",
        "accent": (34, 229, 139),
        "zoom": (1.00, 1.06),
    },
    {
        "img": ART_DIR / "eng-2-analytics-chart.png",
        "dur": 3.8,
        "kicker": "FITNESS ANALYTICS & TROPHY CASE",
        "title": "TRENDS, MUSCLE RING & 12 ACHIEVEMENTS",
        "sub": "Reps · Calories · Avg/Peak HR Charts · Full-Body Coverage Ring · CSV/JSON Export",
        "accent": (0, 229, 255),
        "zoom": (1.00, 1.05),
    },
    {
        "img": ART_DIR / "sheets-2-global-leaderboard.png",
        "dur": 3.5,
        "kicker": "ZERO-SERVER GOOGLE SHEETS BACKEND",
        "title": "GLOBAL LEADERBOARD & RESEARCH SYNC",
        "sub": "Cross-Device Profile Sync · Offline Retry Queue · Participant Telemetry Logging",
        "accent": (255, 184, 0),
        "zoom": (1.00, 1.05),
    },
    {
        "img": ROOT / "assets/story/cinematic/epilogue.jpg",
        "dur": 3.6,
        "kicker": "OPEN SOURCE · MIT LICENSE · 63 UNIT TESTS",
        "title": "PLAY FIT-ARCADE TODAY",
        "sub": "sanketsalvinitk.github.io/Fit_Arcade  ·  No Console · No Wearables · Just Move",
        "accent": (34, 229, 139),
        "zoom": (1.00, 1.08),
        "title_card": True,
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


F_MONO = [r"C:\Windows\Fonts\consolab.ttf", r"C:\Windows\Fonts\courbd.ttf"]
F_BOLD = [r"C:\Windows\Fonts\segoeuib.ttf", r"C:\Windows\Fonts\arialbd.ttf"]


def cover_fit(im: Image.Image, w: int, h: int) -> np.ndarray:
    sw, sh = im.size
    sc = max(w / sw, h / sh)
    nw, nh = int(round(sw * sc)), int(round(sh * sc))
    r = im.resize((nw, nh), Image.Resampling.LANCZOS)
    x0, y0 = (nw - w) // 2, (nh - h) // 2
    return np.asarray(r.crop((x0, y0, x0 + w, y0 + h)), dtype=np.uint8)


def zoom_frame(arr: np.ndarray, z: float) -> np.ndarray:
    if abs(z - 1.0) < 1e-4:
        return arr.copy()
    h, w = arr.shape[:2]
    cw, ch = int(round(w / z)), int(round(h / z))
    x0, y0 = (w - cw) // 2, (h - ch) // 2
    return np.asarray(Image.fromarray(arr[y0 : y0 + ch, x0 : x0 + cw]).resize((w, h), Image.Resampling.BILINEAR), dtype=np.uint8)


def synthesize_soundtrack(wav_path: Path, total_sec: float):
    n = int(SAMPLE_RATE * total_sec)
    t = np.linspace(0.0, total_sec, n, endpoint=False, dtype=np.float64)
    bpm = 116.0
    beat = 60.0 / bpm
    step = beat / 2.0  # eighth notes

    # Driving retrowave bassline (Am - F - C - G)
    chords = [
        (110.0, [220.0, 261.63, 329.63, 440.0]),   # Am
        (87.31, [174.61, 220.0, 261.63, 349.23]),  # F
        (130.81, [261.63, 329.63, 392.0, 523.25]), # C
        (98.0, [196.0, 246.94, 293.66, 392.0]),    # G
    ]
    bar_sec = beat * 4.0
    sig_l = np.zeros(n, dtype=np.float64)
    sig_r = np.zeros(n, dtype=np.float64)

    step_idx = (t / step).astype(int)
    bar_idx = ((t / bar_sec).astype(int)) % 4
    step_phase = (t % step) / step

    # Warm analog pad + pulsing bass
    for bi in range(4):
        mask = bar_idx == bi
        tb = t[mask]
        root, notes = chords[bi]
        # Octave-pumping synth bass
        sp = step_phase[mask]
        bass_env = np.exp(-sp * 5.0) * 0.24
        bass = (np.sin(2 * np.pi * root * tb) + 0.35 * np.sin(4 * np.pi * root * tb)) * bass_env
        # Lush stereo pad
        pad_l = sum(np.sin(2 * np.pi * f * tb) for f in notes[:3]) * 0.055
        pad_r = sum(np.sin(2 * np.pi * (f * 1.003) * tb) for f in notes[:3]) * 0.055
        # Shimmering arpeggio
        arp_i = step_idx[mask] % len(notes)
        arp_f = np.array([notes[i] * 2.0 for i in arp_i])
        arp_env = np.exp(-sp * 7.5) * 0.065
        arp = np.sin(2 * np.pi * arp_f * tb) * arp_env

        sig_l[mask] += bass + pad_l + arp * 0.8
        sig_r[mask] += bass + pad_r + arp * 1.15

    # Crisp soft kick on beats 0, 1, 2, 3
    beat_phase = t % beat
    kick = np.sin(2 * np.pi * (115.0 * np.exp(-beat_phase * 28.0) + 42.0) * beat_phase) * np.exp(-beat_phase * 14.0) * 0.28
    sig_l += kick
    sig_r += kick

    # Fade in/out smoothly
    fade_in = np.clip(t / 1.2, 0.0, 1.0)
    fade_out = np.clip((total_sec - t) / 1.8, 0.0, 1.0)
    env = fade_in * fade_out
    sig_l *= env
    sig_r *= env

    peak = max(np.max(np.abs(sig_l)), np.max(np.abs(sig_r)), 1e-6)
    stereo = np.column_stack([sig_l / peak * 0.72, sig_r / peak * 0.72])
    pcm = (np.clip(stereo, -1.0, 1.0) * 32767.0).astype(np.int16)

    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(pcm.tobytes())


def render_slide_frames(sl: dict, fonts: dict) -> list[np.ndarray]:
    base = cover_fit(Image.open(sl["img"]).convert("RGB"), W, H)
    n_frames = int(round(sl["dur"] * FPS))
    z0, z1 = sl["zoom"]
    accent = sl["accent"]
    is_tc = bool(sl.get("title_card"))

    # Render overlay RGBA ONCE per slide, then fast-blend in NumPy!
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    if is_tc:
        d.rectangle([0, 0, W, H], fill=(7, 10, 18, 138))
        box_w, box_h = 920, 210
        bx, by = (W - box_w) // 2, (H - box_h) // 2
        d.rounded_rectangle([bx, by, bx + box_w, by + box_h], radius=14, fill=(8, 12, 22, 220), outline=(*accent, 232), width=2)
        d.rectangle([bx, by + 16, bx + 6, by + box_h - 16], fill=(*accent, 255))
        d.text((bx + 36, by + 30), sl["kicker"], font=fonts["kicker"], fill=(*accent, 245))
        d.text((bx + 36, by + 64), sl["title"], font=fonts["hero"], fill=(248, 250, 252, 255))
        d.text((bx + 36, by + 148), sl["sub"], font=fonts["sub"], fill=(203, 213, 225, 245))
    else:
        bh = 104
        by = H - bh - 22
        bx, bw = 28, W - 56
        d.rounded_rectangle([bx, by, bx + bw, by + bh], radius=10, fill=(8, 12, 22, 224), outline=(*accent, 200), width=2)
        d.rectangle([bx, by + 10, bx + 6, by + bh - 10], fill=(*accent, 255))
        d.text((bx + 24, by + 12), sl["kicker"], font=fonts["kicker"], fill=(*accent, 245))
        d.text((bx + 24, by + 35), sl["title"], font=fonts["title"], fill=(248, 250, 252, 255))
        d.text((bx + 24, by + 72), sl["sub"], font=fonts["sub"], fill=(203, 213, 225, 240))

    ov_arr = np.asarray(ov, dtype=np.float32)
    ov_rgb = ov_arr[:, :, :3]
    ov_a_base = ov_arr[:, :, 3:4] / 255.0

    out = []
    for i in range(n_frames):
        p = i / max(1, n_frames - 1)
        z = z0 + (z1 - z0) * p
        fr = zoom_frame(base, z).astype(np.float32)
        a_in = min(1.0, i / 12.0)
        a_out = min(1.0, (n_frames - 1 - i) / 10.0)
        al = max(0.0, min(1.0, a_in * a_out))
        a = ov_a_base * al
        comp = fr * (1.0 - a) + ov_rgb * a
        out.append(np.clip(comp, 0, 255).astype(np.uint8))
    return out


def main():
    fonts = {
        "kicker": load_font(F_MONO, 16),
        "hero":   load_font(F_BOLD, 64),
        "title":  load_font(F_BOLD, 30),
        "sub":    load_font(F_MONO, 17),
    }

    clips = [render_slide_frames(sl, fonts) for sl in SLIDES]
    # Assemble with smooth crossfades
    timeline = list(clips[0])
    for nxt in clips[1:]:
        xf = min(XFADE_FRAMES, len(timeline), len(nxt))
        tail = timeline[-xf:]
        timeline = timeline[:-xf]
        for k in range(xf):
            a = (k + 1) / (xf + 1)
            blended = np.clip(tail[k].astype(np.float32) * (1.0 - a) + nxt[k].astype(np.float32) * a, 0, 255).astype(np.uint8)
            timeline.append(blended)
        timeline.extend(nxt[xf:])

    total_sec = len(timeline) / FPS
    print(f"Encoding {len(timeline)} frames ({total_sec:.1f}s @ {W}x{H} {FPS}fps) -> {OUT_MP4}")

    with tempfile.TemporaryDirectory() as td:
        wav_path = Path(td) / "soundtrack.wav"
        synthesize_soundtrack(wav_path, total_sec)

        cmd = [
            "ffmpeg", "-y", "-loglevel", "error",
            "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
            "-i", str(wav_path),
            "-c:v", "libx264", "-preset", "medium", "-crf", "22", "-pix_fmt", "yuv420p",
            "-movflags", "+faststart",
            "-c:a", "aac", "-b:a", "128k", "-shortest",
            str(OUT_MP4),
        ]
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        assert proc.stdin is not None
        for fr in timeline:
            proc.stdin.write(fr.tobytes())
        proc.stdin.close()
        ret = proc.wait()
        if ret != 0:
            raise RuntimeError(f"ffmpeg exited with {ret}")

    mb = OUT_MP4.stat().st_size / (1024 * 1024)
    print(f"[OK] Showcase trailer saved: {OUT_MP4} ({total_sec:.1f}s, {mb:.2f} MB)")


if __name__ == "__main__":
    main()
