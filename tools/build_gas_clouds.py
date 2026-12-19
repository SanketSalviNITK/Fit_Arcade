"""
Generate crisp 16-bit pixel-art seamless billowing toxic gas cloud layers
and rising bubble particles for Industrial Rope and Neon Wall Climber.

Outputs (512x128 seamless tileable RGBA PNGs, crisp 2x pixel scale):
  - assets/sprites/rope/toxic_gas_back.png
  - assets/sprites/rope/toxic_gas_front.png
  - assets/sprites/rope/toxic_bubble.png (16x16)
  - assets/sprites/climber/danger_gas_back.png
  - assets/sprites/climber/danger_gas_front.png
  - assets/sprites/climber/danger_bubble.png (16x16)
"""
import math
import os
import random
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

BAYER_2X2 = np.array([[0, 2], [3, 1]], dtype=np.float32) / 4.0 - 0.375


def make_billow_layer(w_px, h_px, puffs, palette, seed=1, wisp_count=18):
    """
    Build a horizontally seamless (periodic in X) 16-bit pixel-art billowing cloud strip.
    palette: list of 5 RGB tuples from darkest shadow -> brightest rim highlight.
    """
    rng = random.Random(seed)
    yy, xx = np.mgrid[0:h_px, 0:w_px].astype(np.float32)

    # Solid continuous lower cloud deck with organic wavy upper edge (zero flat line or gaps)
    wave = (
        np.sin(xx * 2.0 * math.pi / w_px * 3.0 + seed) * 3.5
        + np.cos(xx * 2.0 * math.pi / w_px * 5.0 + seed * 1.7) * 2.2
    )
    base_y = h_px * 0.62 + wave
    density = np.clip((yy - base_y) / (h_px * 0.14), 0.0, 1.0)
    light = np.clip(1.0 - np.abs(yy - (base_y + 4.0)) / 18.0, 0.0, 1.0) * 0.35

    # Accumulate seamless periodic circular puffs (metaball-like organic cloud lobes)
    for cx, cy, rx, ry, intensity in puffs:
        dx = np.abs(xx - cx)
        dx = np.minimum(dx, w_px - dx)  # periodic wrap in X!
        dy = yy - cy
        dist2 = (dx / rx) ** 2 + (dy / ry) ** 2
        inside = np.clip(1.0 - dist2, 0.0, 1.0)
        density = np.maximum(density, inside * intensity)

        # Rim lighting stronger on the upper crescent of each billow puff
        upper_bias = np.clip((-dy / ry) * 0.65 + 0.35, 0.0, 1.0)
        puff_light = (inside ** 0.55) * upper_bias * intensity
        light = np.maximum(light, puff_light)

    # Secondary internal turbulence puffs for rich rolling cloud folds
    for _ in range(36):
        cx = rng.uniform(0, w_px)
        cy = rng.uniform(h_px * 0.44, h_px * 0.94)
        rx = rng.uniform(12, 26)
        ry = rng.uniform(8, 16)
        dx = np.abs(xx - cx)
        dx = np.minimum(dx, w_px - dx)
        dy = yy - cy
        d2 = (dx / rx) ** 2 + (dy / ry) ** 2
        fold = np.clip(1.0 - d2, 0.0, 1.0)
        density = np.maximum(density, fold * 0.85)
        upper = np.clip((-dy / ry) * 0.78 + 0.22, 0.0, 1.0)
        light = np.maximum(light, fold * upper * 0.82)
        lower = np.clip((dy / ry) * 0.75, 0.0, 1.0)
        light = np.clip(light - fold * lower * 0.26, 0.0, 1.0)

    # Hard crisp pixel silhouette with soft-dithered outer halo
    bayer = np.tile(BAYER_2X2, (h_px // 2 + 1, w_px // 2 + 1))[:h_px, :w_px]

    # Compute crisp alpha mask
    alpha = np.zeros((h_px, w_px), dtype=np.uint8)
    core_mask = density > 0.24
    halo_mask = (density > 0.11) & (~core_mask)
    wisp_mask = (density + bayer * 0.14) > 0.18

    alpha[halo_mask & wisp_mask] = 150
    alpha[core_mask] = 242
    alpha[density > 0.45] = 255

    # Vertical depth shading: deeper/darker near bottom, glowing near upper crests
    depth_shade = np.clip(1.0 - ((yy - h_px * 0.18) / (h_px * 0.88)), 0.0, 1.0)
    shade = np.clip(light * 0.72 + depth_shade * 0.34 + bayer * 0.15, 0.0, 0.999)

    # Bright rim accent along the topmost 2px crest of the cloud silhouette only
    shifted_up = np.roll(core_mask, 2, axis=0)
    shifted_up[:2, :] = False
    rim = core_mask & (~shifted_up) & (yy < h_px * 0.76)
    shade = np.where(rim, np.maximum(shade, 0.88), shade)

    n_cols = len(palette)
    idx = np.clip((shade * n_cols).astype(np.int32), 0, n_cols - 1)
    pal_arr = np.array(palette, dtype=np.uint8)

    rgba = np.zeros((h_px, w_px, 4), dtype=np.uint8)
    rgba[..., :3] = pal_arr[idx]
    rgba[..., 3] = alpha

    # Sprinkle crisp floating pixel gas wisps & glowing spores above the billows
    for _ in range(wisp_count):
        wx = rng.randint(4, w_px - 5)
        # Find top edge at column wx
        col_hits = np.where(core_mask[:, wx])[0]
        if len(col_hits) == 0:
            continue
        top_y = int(col_hits[0])
        wy = max(2, top_y - rng.randint(4, 15))
        rad = rng.choice([1, 2])
        col = pal_arr[rng.choice([n_cols - 1, n_cols - 2])]
        for oy in range(-rad, rad + 1):
            for ox in range(-rad, rad + 1):
                if ox * ox + oy * oy <= rad * rad:
                    px = (wx + ox) % w_px
                    py = max(0, min(h_px - 1, wy + oy))
                    rgba[py, px, :3] = col
                    rgba[py, px, 3] = 210 if (ox == 0 and oy == 0) else 120

    img = Image.fromarray(rgba, mode="RGBA")
    # Crisp 2x pixel-art upscale (256x64 -> 512x128)
    return img.resize((w_px * 2, h_px * 2), Image.Resampling.NEAREST)


def make_bubble_sprite(rim_rgb, fill_rgb, spec_rgb):
    """Create a crisp 16x16 pixel-art glowing toxic bubble sprite."""
    size = 8
    rgba = np.zeros((size, size, 4), dtype=np.uint8)
    cx = cy = 3.5
    for y in range(size):
        for x in range(size):
            d = math.hypot(x - cx, y - cy)
            if d <= 2.3:
                rgba[y, x, :3] = fill_rgb
                rgba[y, x, 3] = 175
            elif d <= 3.35:
                rgba[y, x, :3] = rim_rgb
                rgba[y, x, 3] = 245
    # Specular pixel glint at top-left
    rgba[2, 2, :3] = spec_rgb
    rgba[2, 2, 3] = 255
    rgba[2, 3, :3] = spec_rgb
    rgba[2, 3, 3] = 200
    img = Image.fromarray(rgba, mode="RGBA")
    return img.resize((16, 16), Image.Resampling.NEAREST)


def build_puffs(w_px, h_px, count, y_min, y_max, r_min, r_max, seed):
    rng = random.Random(seed)
    puffs = []
    step = w_px / count
    for i in range(count):
        cx = (i + rng.uniform(0.15, 0.85)) * step
        cy = rng.uniform(h_px * y_min, h_px * y_max)
        rx = rng.uniform(r_min, r_max)
        ry = rx * rng.uniform(0.62, 0.82)
        puffs.append((cx, cy, rx, ry, rng.uniform(0.85, 1.05)))
    return puffs


def main():
    w, h = 256, 64

    # 1. Industrial Rope — Radioactive Acid-Green Toxic Gas
    green_back_pal = [
        (7, 22, 18),
        (14, 48, 34),
        (24, 86, 50),
        (46, 138, 64),
        (92, 196, 78),
    ]
    green_front_pal = [
        (9, 32, 22),
        (20, 74, 40),
        (44, 140, 52),
        (106, 214, 58),
        (194, 255, 102),
    ]

    rope_back = make_billow_layer(
        w, h,
        build_puffs(w, h, 10, 0.34, 0.56, 18, 32, seed=101),
        green_back_pal, seed=102, wisp_count=22,
    )
    rope_front = make_billow_layer(
        w, h,
        build_puffs(w, h, 12, 0.46, 0.68, 15, 28, seed=103),
        green_front_pal, seed=104, wisp_count=18,
    )
    rope_bubble = make_bubble_sprite(
        rim_rgb=(152, 255, 76),
        fill_rgb=(36, 132, 54),
        spec_rgb=(235, 255, 190),
    )

    rope_dir = os.path.join(ROOT, "assets", "sprites", "rope")
    rope_back.save(os.path.join(rope_dir, "toxic_gas_back.png"))
    rope_front.save(os.path.join(rope_dir, "toxic_gas_front.png"))
    rope_bubble.save(os.path.join(rope_dir, "toxic_bubble.png"))

    # 2. Neon Wall Climber — Venomous Bio-Crimson / Sulfurous Hazard Gas
    crimson_back_pal = [
        (26, 8, 22),
        (64, 14, 38),
        (118, 22, 54),
        (178, 36, 68),
        (235, 74, 92),
    ]
    crimson_front_pal = [
        (36, 8, 20),
        (92, 16, 36),
        (168, 28, 52),
        (235, 62, 68),
        (255, 148, 84),
    ]

    climber_back = make_billow_layer(
        w, h,
        build_puffs(w, h, 10, 0.34, 0.56, 18, 32, seed=201),
        crimson_back_pal, seed=202, wisp_count=22,
    )
    climber_front = make_billow_layer(
        w, h,
        build_puffs(w, h, 12, 0.46, 0.68, 15, 28, seed=203),
        crimson_front_pal, seed=204, wisp_count=18,
    )
    climber_bubble = make_bubble_sprite(
        rim_rgb=(255, 108, 78),
        fill_rgb=(156, 22, 48),
        spec_rgb=(255, 228, 168),
    )

    climber_dir = os.path.join(ROOT, "assets", "sprites", "climber")
    climber_back.save(os.path.join(climber_dir, "danger_gas_back.png"))
    climber_front.save(os.path.join(climber_dir, "danger_gas_front.png"))
    climber_bubble.save(os.path.join(climber_dir, "danger_bubble.png"))

    print("Generated billowing toxic gas layers + bubble particles for both games.")


if __name__ == "__main__":
    main()
