"""
Generate crisp 16-bit pixel-art assets for Game #8: Mainframe Boss Fight (VEX-9).

Outputs (crisp 2x nearest-neighbor pixel art):
  - assets/sprites/boss/mainframe_bg.png      (800x600 from 400x300)
  - assets/sprites/boss/vex9_core_anim.png    (768x192 — 4 frames of 192x192 from 96x96)
  - assets/sprites/boss/vex9_node_anim.png    (256x64  — 4 frames of 64x64 from 32x32)
  - assets/sprites/boss/energy_bolt_anim.png  (256x64  — 4 frames of 64x64 from 32x32)
"""
import math
import os
import random
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "assets", "sprites", "boss")
os.makedirs(OUT_DIR, exist_ok=True)


def build_mainframe_bg():
    """Draw a dramatic 400x300 16-bit cyberpunk Mainframe Core Chamber -> 800x600."""
    W, H = 400, 300
    img = Image.new("RGBA", (W, H), (8, 9, 18, 255))
    draw = ImageDraw.Draw(img)

    # Deep vertical chamber gradient
    for y in range(H):
        t = y / H
        r = int(10 + 18 * math.sin(t * math.pi) * 0.6)
        g = int(11 + 12 * (1 - t))
        b = int(24 + 28 * (1 - abs(t - 0.45)))
        draw.line([(0, y), (W - 1, y)], fill=(r, g, b, 255))

    # Subtle perspective chamber ribs & mainframe server monoliths in background
    rng = random.Random(42)
    pillars = [
        (16, 62, (16, 20, 36, 255), (0, 210, 255, 255)),
        (76, 114, (14, 17, 32, 255), (255, 42, 109, 255)),
        (134, 178, (18, 22, 40, 255), (0, 210, 255, 255)),
        (220, 266, (18, 20, 38, 255), (255, 42, 109, 255)),
        (286, 330, (14, 17, 32, 255), (255, 168, 0, 255)),
        (344, 388, (16, 20, 36, 255), (255, 42, 109, 255)),
    ]
    for x0, x1, body_col, led_col in pillars:
        draw.rectangle([x0, 22, x1, 242], fill=body_col, outline=(8, 10, 18, 255))
        draw.line([(x0 + 1, 23), (x0 + 1, 241)], fill=(36, 44, 70, 255))
        draw.line([(x1 - 1, 23), (x1 - 1, 241)], fill=(10, 12, 22, 255))
        # Server rack bays + glowing LEDs
        for by in range(32, 232, 14):
            draw.rectangle([x0 + 4, by, x1 - 4, by + 9], fill=(10, 12, 24, 255), outline=(28, 34, 56, 255))
            for lx in range(x0 + 7, x1 - 7, 5):
                if rng.random() < 0.62:
                    c = led_col if rng.random() < 0.72 else (240, 250, 255, 255)
                    draw.rectangle([lx, by + 3, lx + 2, by + 5], fill=c)

    # Central Mainframe Core Housing Ring behind VEX-9 (centered near x=317, y=156)
    cx, cy = 317, 156
    for rad, col in [
        (82, (28, 14, 36, 255)),
        (76, (16, 10, 26, 255)),
        (68, (54, 18, 46, 255)),
        (64, (14, 10, 24, 255)),
    ]:
        draw.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], outline=col, width=3)
    # Glowing conduit spokes feeding into VEX-9's core bay
    for ang_deg in range(0, 360, 30):
        ang = math.radians(ang_deg)
        x_a = cx + int(math.cos(ang) * 66)
        y_a = cy + int(math.sin(ang) * 66)
        x_b = cx + int(math.cos(ang) * 96)
        y_b = cy + int(math.sin(ang) * 96)
        draw.line([(x_a, y_a), (x_b, y_b)], fill=(96, 24, 58, 255), width=2)
        draw.point((x_a, y_a), fill=(255, 86, 130, 255))

    # Overhead heavy data cables & steel ceiling girder
    draw.rectangle([0, 0, W - 1, 22], fill=(16, 19, 32, 255))
    draw.line([(0, 22), (W - 1, 22)], fill=(54, 66, 98, 255))
    draw.line([(0, 23), (W - 1, 23)], fill=(6, 7, 14, 255))
    for gx in range(12, W, 38):
        draw.rectangle([gx, 4, gx + 20, 17], fill=(24, 30, 48, 255), outline=(9, 11, 18, 255))
        draw.line([(gx + 2, 19), (gx + 18, 19)], fill=(0, 229, 255, 255) if (gx // 38) % 2 == 0 else (255, 42, 109, 255))

    # Hanging curved data conduits
    for sx, ex, sag, col in [
        (30, 150, 28, (22, 32, 54, 255)),
        (110, 260, 36, (30, 22, 48, 255)),
        (200, 370, 26, (40, 20, 44, 255)),
    ]:
        pts = []
        for s in range(25):
            t = s / 24
            px = sx + (ex - sx) * t
            py = 22 + math.sin(t * math.pi) * sag
            pts.append((px, py))
        draw.line(pts, fill=col, width=3)

    # Armored Cyber Catwalk Deck (Nova stands at y=486 in 800x600 -> y=243 in 400x300!)
    deck_y = 243
    draw.rectangle([0, deck_y, W - 1, H - 1], fill=(16, 20, 34, 255))
    # Bright metallic floor rail edge
    draw.line([(0, deck_y), (W - 1, deck_y)], fill=(8, 10, 16, 255))
    draw.line([(0, deck_y + 1), (W - 1, deck_y + 1)], fill=(120, 142, 186, 255))
    draw.line([(0, deck_y + 2), (W - 1, deck_y + 2)], fill=(54, 68, 104, 255))
    # Glowing cyan data rail embedded in catwalk
    draw.rectangle([0, deck_y + 5, W - 1, deck_y + 7], fill=(0, 188, 224, 255))
    draw.line([(0, deck_y + 6), (W - 1, deck_y + 6)], fill=(140, 248, 255, 255))

    # Catwalk grate panels & hazard chevrons below
    draw.rectangle([0, deck_y + 10, W - 1, deck_y + 16], fill=(24, 28, 44, 255))
    for hx in range(0, W, 16):
        draw.polygon([(hx, deck_y + 10), (hx + 7, deck_y + 10), (hx + 3, deck_y + 16), (hx - 4, deck_y + 16)], fill=(210, 142, 18, 255))
    draw.line([(0, deck_y + 17), (W - 1, deck_y + 17)], fill=(8, 10, 16, 255))

    # Deep under-deck abyss with structural trusses
    draw.rectangle([0, deck_y + 18, W - 1, H - 1], fill=(10, 12, 22, 255))
    for tx in range(0, W + 40, 44):
        draw.line([(tx, deck_y + 18), (tx - 24, H - 1)], fill=(24, 30, 50, 255), width=3)
        draw.line([(tx - 24, deck_y + 18), (tx, H - 1)], fill=(18, 22, 38, 255), width=2)
    # Subtle glowing under-floor server glow
    for gx in range(20, W, 64):
        draw.rectangle([gx, deck_y + 26, gx + 28, deck_y + 30], fill=(0, 96, 134, 255))

    out = img.resize((800, 600), Image.Resampling.NEAREST)
    out.save(os.path.join(OUT_DIR, "mainframe_bg.png"))
    print("Saved mainframe_bg.png", out.size)


def build_vex9_core():
    """Draw 4-frame animated 16-bit Rogue AI Core (96x96 -> 192x192 per frame, 768x192 strip)."""
    F = 96
    strip = Image.new("RGBA", (F * 4, F), (0, 0, 0, 0))

    OUTLINE     = (10, 8, 18, 255)
    ARMOR_DK    = (30, 34, 54, 255)
    ARMOR_MD    = (54, 62, 92, 255)
    ARMOR_LT    = (98, 112, 152, 255)
    ARMOR_SPEC  = (156, 174, 214, 255)
    GOLD_TRIM   = (255, 184, 32, 255)
    EYE_DEEP    = (110, 12, 38, 255)
    EYE_MID     = (224, 28, 72, 255)
    EYE_BRIGHT  = (255, 92, 108, 255)
    EYE_CORE    = (255, 232, 188, 255)
    ARC_CYAN    = (0, 235, 255, 255)

    for fi in range(4):
        frame = Image.new("RGBA", (F, F), (0, 0, 0, 0))
        d = ImageDraw.Draw(frame)
        cx, cy = 48, 48
        pulse = math.sin(fi * math.pi / 2.0)

        # Outer floating segmented energy halo ring (rotates across 4 frames!)
        for seg in range(8):
            a0 = seg * 45 + fi * 11
            a1 = a0 + 26
            r_out = 43
            pts_arc = []
            for a in range(a0, a1 + 1, 3):
                rad = math.radians(a)
                pts_arc.append((cx + math.cos(rad) * r_out, cy + math.sin(rad) * r_out))
            col = EYE_BRIGHT if seg % 2 == 0 else ARC_CYAN
            d.line(pts_arc, fill=col, width=2)

        # 4 heavy armored wing/claw fins protruding diagonally
        fin_shift = int(round(pulse * 2))
        for dx, dy in [(-1, -1), (1, -1), (-1, 1), (1, 1)]:
            fx = cx + dx * (26 + fin_shift)
            fy = cy + dy * (24 + fin_shift)
            poly = [
                (cx + dx * 16, cy + dy * 14),
                (fx + dx * 11, fy + dy * 4),
                (fx + dx * 6,  fy + dy * 12),
                (cx + dx * 12, cy + dy * 22),
            ]
            d.polygon(poly, fill=ARMOR_MD, outline=OUTLINE)
            d.line([poly[0], poly[1]], fill=ARMOR_LT)
            # Glowing red vent inside fin
            d.rectangle([fx - 2, fy - 2, fx + 2, fy + 2], fill=EYE_MID)

        # Main armored octagonal chassis
        oct_pts = []
        for i in range(8):
            ang = math.radians(i * 45 + 22.5)
            r = 30
            oct_pts.append((cx + math.cos(ang) * r, cy + math.sin(ang) * r))
        d.polygon(oct_pts, fill=ARMOR_DK, outline=OUTLINE)

        oct_in = []
        for i in range(8):
            ang = math.radians(i * 45 + 22.5)
            r = 25
            oct_in.append((cx + math.cos(ang) * r, cy + math.sin(ang) * r))
        d.polygon(oct_in, fill=ARMOR_MD, outline=OUTLINE)
        # Metallic top highlight & gold corner rivets
        d.line([oct_in[5], oct_in[6]], fill=ARMOR_SPEC, width=2)
        for px, py in oct_in:
            d.rectangle([px - 1, py - 1, px + 1, py + 1], fill=GOLD_TRIM)

        # Dark recessed ocular lens socket
        d.ellipse([cx - 19, cy - 19, cx + 19, cy + 19], fill=(12, 8, 22, 255), outline=OUTLINE)
        d.ellipse([cx - 16, cy - 16, cx + 16, cy + 16], fill=EYE_DEEP, outline=OUTLINE)

        # Pulsing Rogue AI Crimson Iris + Aperture Ring
        iris_r = 12 + int(round(pulse * 1.5))
        d.ellipse([cx - iris_r, cy - iris_r, cx + iris_r, cy + iris_r], fill=EYE_MID)
        inner_r = 7 + (1 if fi in (1, 2) else 0)
        d.ellipse([cx - inner_r, cy - inner_r, cx + inner_r, cy + inner_r], fill=EYE_BRIGHT)
        # Vertical cybernetic slit pupil (menacing HAL/Shodan look!)
        slit_w = 2 if fi != 2 else 3
        d.rectangle([cx - slit_w, cy - 8, cx + slit_w, cy + 8], fill=(18, 4, 14, 255))
        d.rectangle([cx - 1, cy - 5, cx + 1, cy + 5], fill=EYE_CORE)
        # Crisp specular glint on lens glass
        d.rectangle([cx - 8, cy - 9, cx - 5, cy - 6], fill=(255, 245, 245, 240))
        d.point((cx - 4, cy - 10), fill=(255, 220, 220, 200))

        # Top antenna sensor crown + lower data cable emitter
        d.rectangle([cx - 5, 10, cx + 5, 18], fill=ARMOR_LT, outline=OUTLINE)
        d.rectangle([cx - 2, 12, cx + 2, 15], fill=EYE_BRIGHT if fi % 2 == 0 else GOLD_TRIM)
        d.rectangle([cx - 7, 77, cx + 7, 84], fill=ARMOR_DK, outline=OUTLINE)
        d.line([(cx - 4, 80), (cx + 4, 80)], fill=ARC_CYAN)

        strip.paste(frame, (fi * F, 0))

    out = strip.resize((F * 4 * 2, F * 2), Image.Resampling.NEAREST)
    out.save(os.path.join(OUT_DIR, "vex9_core_anim.png"))
    print("Saved vex9_core_anim.png", out.size)


def build_vex9_node():
    """Draw 4-frame rotating armored shield drone node (32x32 -> 64x64 per frame, 256x64 strip)."""
    F = 32
    strip = Image.new("RGBA", (F * 4, F), (0, 0, 0, 0))
    OUTLINE = (10, 8, 18, 255)

    for fi in range(4):
        frame = Image.new("RGBA", (F, F), (0, 0, 0, 0))
        d = ImageDraw.Draw(frame)
        cx, cy = 16, 16
        # Rotating gold armor shield prongs
        for i in range(4):
            ang = math.radians(i * 90 + fi * 22.5)
            px = cx + int(round(math.cos(ang) * 12))
            py = cy + int(round(math.sin(ang) * 12))
            d.rectangle([px - 3, py - 3, px + 3, py + 3], fill=(255, 188, 28, 255), outline=OUTLINE)
            d.point((px, py), fill=(255, 245, 190, 255))
        # Armored core sphere
        d.ellipse([cx - 9, cy - 9, cx + 9, cy + 9], fill=(46, 54, 82, 255), outline=OUTLINE)
        d.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], fill=(224, 34, 82, 255), outline=OUTLINE)
        d.rectangle([cx - 2, cy - 2, cx + 2, cy + 2], fill=(255, 210, 120, 255) if fi % 2 == 0 else (255, 110, 120, 255))
        strip.paste(frame, (fi * F, 0))

    out = strip.resize((F * 4 * 2, F * 2), Image.Resampling.NEAREST)
    out.save(os.path.join(OUT_DIR, "vex9_node_anim.png"))
    print("Saved vex9_node_anim.png", out.size)


def build_energy_bolt():
    """Draw 4-frame pulsing plasma energy bolt orb (32x32 -> 64x64 per frame, 256x64 strip)."""
    F = 32
    strip = Image.new("RGBA", (F * 4, F), (0, 0, 0, 0))
    for fi in range(4):
        frame = Image.new("RGBA", (F, F), (0, 0, 0, 0))
        d = ImageDraw.Draw(frame)
        cx, cy = 16, 16
        # Spinning outer plasma sparks
        for i in range(4):
            ang = math.radians(i * 90 + fi * 22.5)
            px = cx + int(round(math.cos(ang) * 11))
            py = cy + int(round(math.sin(ang) * 11))
            d.rectangle([px - 2, py - 2, px + 2, py + 2], fill=(255, 48, 138, 230))
        r_out = 10 if fi % 2 == 0 else 9
        d.ellipse([cx - r_out, cy - r_out, cx + r_out, cy + r_out], fill=(255, 42, 120, 235), outline=(92, 12, 48, 255))
        d.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], fill=(0, 235, 255, 255))
        d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=(255, 255, 255, 255))
        strip.paste(frame, (fi * F, 0))

    out = strip.resize((F * 4 * 2, F * 2), Image.Resampling.NEAREST)
    out.save(os.path.join(OUT_DIR, "energy_bolt_anim.png"))
    print("Saved energy_bolt_anim.png", out.size)


if __name__ == "__main__":
    build_mainframe_bg()
    build_vex9_core()
    build_vex9_node()
    build_energy_bolt()
