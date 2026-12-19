"""
Generate 16-bit pixel-art speaker portraits and story props for Story Mode:
  - assets/sprites/story/portrait_nova.png  (128x128 — cropped & framed directly from Nova's canonical pixel art!)
  - assets/sprites/story/portrait_vex9.png  (128x128 — menacing crimson VEX-9 AI core portrait with scanlines)
  - assets/sprites/story/cure_drive.png     (64x64   — glowing emerald-cyan cryptographic Cure Drive prop)
"""
import math
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "assets", "sprites", "story")
os.makedirs(OUT_DIR, exist_ok=True)


def build_portrait_nova():
    """Extract Nova's canonical 16-bit upper bust from idle.png and frame cleanly at 128x128."""
    idle = Image.open(os.path.join(ROOT, "assets", "sprites", "hero", "idle.png")).convert("RGBA")
    f0 = idle.crop((0, 0, 128, 128))
    # Tight head + shoulders crop around Nova's face & fiery ponytail (approx x=28..96, y=14..82)
    bust = f0.crop((28, 14, 92, 78)).resize((112, 112), Image.Resampling.NEAREST)

    card = Image.new("RGBA", (128, 128), (12, 18, 32, 255))
    d = ImageDraw.Draw(card)
    # Subtle cyber backdrop grid + warm amber corner glow
    for y in range(0, 128, 8):
        d.line([(0, y), (127, y)], fill=(18, 28, 48, 255))
    for x in range(0, 128, 8):
        d.line([(x, 0), (x, 127)], fill=(16, 24, 42, 255))
    d.ellipse([16, 16, 112, 112], fill=(22, 34, 58, 255))

    card.alpha_composite(bust, (8, 12))

    # Crisp 16-bit portrait frame (amber accent)
    d.rectangle([0, 0, 127, 127], outline=(255, 184, 0, 255), width=4)
    d.rectangle([4, 4, 123, 123], outline=(10, 14, 24, 255), width=2)
    # Corner tech ticks
    for cx, cy in [(6, 6), (114, 6), (6, 114), (114, 114)]:
        d.rectangle([cx, cy, cx + 6, cy + 6], fill=(0, 229, 255, 255))

    card.save(os.path.join(OUT_DIR, "portrait_nova.png"))
    print("Saved portrait_nova.png")


def build_portrait_vex9():
    """Frame VEX-9's canonical 16-bit core eye as a menacing 128x128 talking portrait."""
    core = Image.open(os.path.join(ROOT, "assets", "sprites", "boss", "vex9_core_anim.png")).convert("RGBA")
    f0 = core.crop((0, 0, 192, 192))
    eye = f0.crop((32, 32, 160, 160)).resize((104, 104), Image.Resampling.NEAREST)

    card = Image.new("RGBA", (128, 128), (18, 8, 20, 255))
    d = ImageDraw.Draw(card)
    for y in range(0, 128, 4):
        d.line([(0, y), (127, y)], fill=(30, 12, 28, 255))
    card.alpha_composite(eye, (12, 12))

    # Glitch scanline accents
    d.rectangle([8, 28, 46, 30], fill=(255, 42, 109, 190))
    d.rectangle([82, 96, 118, 98], fill=(0, 229, 255, 190))

    d.rectangle([0, 0, 127, 127], outline=(255, 42, 109, 255), width=4)
    d.rectangle([4, 4, 123, 123], outline=(12, 6, 16, 255), width=2)
    for cx, cy in [(6, 6), (114, 6), (6, 114), (114, 114)]:
        d.rectangle([cx, cy, cx + 6, cy + 6], fill=(255, 42, 109, 255))

    card.save(os.path.join(OUT_DIR, "portrait_vex9.png"))
    print("Saved portrait_vex9.png")


def build_cure_drive():
    """Draw a glowing 16-bit cryptographic Cure Drive crystal module (32x32 -> 64x64)."""
    img = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Outer cyan/emerald aura
    d.ellipse([2, 2, 29, 29], fill=(0, 229, 255, 45))
    d.ellipse([5, 5, 26, 26], fill=(34, 229, 139, 75))

    # Hexagonal armored USB/crystal capsule
    hex_pts = [(16, 4), (25, 10), (25, 22), (16, 28), (7, 22), (7, 10)]
    d.polygon(hex_pts, fill=(22, 34, 54, 255), outline=(10, 12, 20, 255))
    inner_pts = [(16, 7), (22, 11), (22, 21), (16, 25), (10, 21), (10, 11)]
    d.polygon(inner_pts, fill=(0, 210, 220, 255), outline=(12, 48, 62, 255))
    core_pts = [(16, 10), (19, 13), (19, 19), (16, 22), (13, 19), (13, 13)]
    d.polygon(core_pts, fill=(140, 255, 196, 255))
    d.rectangle([15, 13, 17, 18], fill=(255, 255, 255, 255))
    # Gold connector prongs at top & bottom
    d.rectangle([13, 2, 18, 5], fill=(255, 188, 28, 255), outline=(10, 12, 20, 255))
    d.rectangle([13, 27, 18, 30], fill=(255, 188, 28, 255), outline=(10, 12, 20, 255))

    out = img.resize((64, 64), Image.Resampling.NEAREST)
    out.save(os.path.join(OUT_DIR, "cure_drive.png"))
    print("Saved cure_drive.png")


if __name__ == "__main__":
    build_portrait_nova()
    build_portrait_vex9()
    build_cure_drive()
