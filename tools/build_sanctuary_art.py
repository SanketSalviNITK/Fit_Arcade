"""
Generate serene 16-bit pixel-art backdrop for Game #9: Resonance Sanctuary
(assets/sprites/sanctuary/sanctuary_bg.png, 800x600 from 400x300).

A tranquil twilight cyber-zen rooftop observatory overlooking the rebooting
neon metropolis under a calm crescent/full moon, with an illuminated circular
resonance dais where Nova stabilizes the city's 5 frequency rings.
"""
import math
import os
import random
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "assets", "sprites", "sanctuary")
os.makedirs(OUT_DIR, exist_ok=True)


def build_sanctuary_bg():
    W, H = 400, 300
    img = Image.new("RGBA", (W, H), (8, 12, 24, 255))
    d = ImageDraw.Draw(img)
    rng = random.Random(108)

    # 1. Calm twilight indigo -> teal horizon sky gradient
    for y in range(210):
        t = y / 210.0
        r = int(8 + 16 * (t ** 1.6))
        g = int(14 + 34 * (t ** 1.3))
        b = int(32 + 44 * math.sin(t * math.pi * 0.7))
        d.line([(0, y), (W - 1, y)], fill=(r, g, b, 255))

    # Twinkling stars in upper sky
    for _ in range(55):
        sx = rng.randint(6, W - 7)
        sy = rng.randint(6, 118)
        bright = rng.choice([(170, 220, 255, 255), (255, 232, 180, 255), (120, 170, 210, 200)])
        d.point((sx, sy), fill=bright)
        if rng.random() < 0.2:
            d.point((sx + 1, sy), fill=(110, 150, 190, 140))

    # 2. Luminous Cyber-Zen Moon centered behind the Resonance Chamber (x=200, y=68)
    mx, my = 200, 68
    for rad, col in [
        (46, (22, 48, 72, 255)),
        (36, (36, 74, 102, 255)),
        (28, (186, 230, 248, 255)),
        (24, (230, 248, 255, 255)),
    ]:
        d.ellipse([mx - rad, my - rad, mx + rad, my + rad], fill=col)
    # Subtle craters on moon
    d.ellipse([mx - 12, my - 8, mx - 3, my + 1], fill=(176, 218, 238, 255))
    d.ellipse([mx + 5, my + 4, mx + 14, my + 12], fill=(182, 222, 240, 255))

    # 3. Distant peaceful rebooting skyline silhouettes (teal/gold glowing windows)
    bldg_x = 0
    while bldg_x < W:
        bw = rng.randint(18, 36)
        # Keep center slightly lower so the moon and resonance rings shine cleanly!
        center_dip = int(28 * math.exp(-((bldg_x + bw / 2 - 200) / 85.0) ** 2))
        bh = rng.randint(46, 94) - center_dip
        top_y = 192 - bh
        body = (14, 24, 42, 255) if (bldg_x // 24) % 2 == 0 else (18, 30, 50, 255)
        d.rectangle([bldg_x, top_y, bldg_x + bw - 2, 194], fill=body, outline=(8, 14, 26, 255))
        # Soft calm teal & warm gold windows
        for wy in range(top_y + 6, 186, 8):
            for wx in range(bldg_x + 4, bldg_x + bw - 6, 6):
                if rng.random() < 0.45:
                    wcol = (0, 210, 224, 255) if rng.random() < 0.55 else (255, 198, 74, 255)
                    d.rectangle([wx, wy, wx + 2, wy + 3], fill=wcol)
        bldg_x += bw - 1

    # 4. Left & right serene Torii-inspired cyber observatory pillars framing the sanctuary
    for px0 in (24, 356):
        d.rectangle([px0, 38, px0 + 18, 196], fill=(20, 28, 46, 255), outline=(8, 10, 18, 255))
        d.line([(px0 + 2, 40), (px0 + 2, 194)], fill=(54, 72, 104, 255))
        # Vertical glowing golden-cyan rune inlay
        for ry in range(52, 182, 14):
            d.rectangle([px0 + 7, ry, px0 + 10, ry + 7], fill=(0, 229, 255, 255) if (ry // 14) % 2 == 0 else (255, 188, 44, 255))
    # Sloped upper observatory crossbeam
    d.rectangle([16, 26, 384, 38], fill=(18, 24, 40, 255), outline=(8, 10, 18, 255))
    d.line([(18, 28), (382, 28)], fill=(70, 92, 128, 255))
    d.line([(20, 36), (380, 36)], fill=(0, 200, 220, 255))

    # 5. Tranquil Sanctuary Terrace Floor (y = 190..300) + Lower Power-Graph Console Bay
    d.rectangle([0, 190, W - 1, H - 1], fill=(11, 15, 26, 255))
    d.line([(0, 190), (W - 1, 190)], fill=(64, 96, 126, 255))
    d.line([(0, 191), (W - 1, 191)], fill=(0, 229, 255, 255))

    # Glowing circular meditation dais centered at (200, 194)
    d.ellipse([126, 178, 274, 204], fill=(18, 28, 46, 255), outline=(0, 229, 255, 255))
    d.ellipse([142, 183, 258, 199], fill=(24, 38, 60, 255), outline=(255, 196, 60, 255))

    # Subtle recessed acoustic telemetry console deck at bottom (y = 204..299 -> 408..598 in 800x600)
    d.rectangle([10, 204, 390, 290], fill=(9, 12, 20, 255), outline=(34, 46, 72, 255))
    for gy in range(218, 288, 18):
        d.line([(14, gy), (386, gy)], fill=(18, 26, 42, 255))
    for gx in range(34, 386, 36):
        d.line([(gx, 206), (gx, 288)], fill=(16, 22, 36, 255))

    out = img.resize((800, 600), Image.Resampling.NEAREST)
    out.save(os.path.join(OUT_DIR, "sanctuary_bg.png"))
    print("Saved sanctuary_bg.png", out.size)


if __name__ == "__main__":
    build_sanctuary_bg()
