#!/usr/bin/env python3
"""
FIT-ARCADE Hero Sprite Processor & Master Atlas Builder.

Takes reference-locked 3x4 sprite batch images (solid white background),
cleanly removes exterior & enclosed background holes via flood-fill + anti-halo
fringe cleanup (preserving tiny white eye glints), slices sprites along true
empty-whitespace valleys (never clipping fists/ponytails), normalizes every
frame to uniform 128x128 transparent RGBA cells, and outputs:
  - assets/sprites/hero/<action>.png        (individual action strips)
  - assets/sprites/hero/nova_master_sheet.png (unified complete master atlas)
  - assets/sprites/hero/manifest.json       (row/col/frame/fps metadata)
"""

from collections import deque
import json
import os
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

FRAME_SIZE = 128
PADDING_BOTTOM = 6  # boots anchor at y = 122 inside 128x128


def remove_white_bg(img_rgb: Image.Image) -> Image.Image:
    """Flood-fill white background + enclosed large white holes + JPEG halo trim."""
    arr = np.array(img_rgb.convert("RGBA"), dtype=np.uint8)
    h, w, _ = arr.shape
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)

    max_c = np.maximum(np.maximum(r, g), b)
    min_c = np.minimum(np.minimum(r, g), b)
    sat = max_c - min_c
    lum = (r + g + b) // 3

    # Candidate background pixels: very bright and neutral
    is_bg_cand = (lum >= 230) & (sat <= 26)
    visited = np.zeros((h, w), dtype=bool)
    transparent = np.zeros((h, w), dtype=bool)

    # 1. Flood-fill from all 4 image borders
    q = deque()
    for x in range(w):
        if is_bg_cand[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if is_bg_cand[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_bg_cand[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if is_bg_cand[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        transparent[cy, cx] = True
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    # 2. Catch enclosed white background holes (between legs, under arms, inside ponytail loops)
    # Only clear neutral-white pockets >= 30 px so tiny white eye glints stay intact!
    unvisited_white = np.argwhere(is_bg_cand & (~visited))
    for sy, sx in unvisited_white:
        if visited[sy, sx]:
            continue
        comp = []
        visited[sy, sx] = True
        q.append((int(sy), int(sx)))
        while q:
            cy, cx = q.popleft()
            comp.append((cy, cx))
            for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                ny, nx = cy + dy, cx + dx
                if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_cand[ny, nx]:
                    visited[ny, nx] = True
                    q.append((ny, nx))
        if len(comp) >= 30:
            for cy, cx in comp:
                transparent[cy, cx] = True

    # 3. Anti-halo fringe trim (2 passes): remove bright neutral JPEG ringing touching transparency
    for _ in range(2):
        # 4-neighbor dilation of transparent mask
        t_up = np.zeros_like(transparent); t_up[1:, :] = transparent[:-1, :]
        t_dn = np.zeros_like(transparent); t_dn[:-1, :] = transparent[1:, :]
        t_lt = np.zeros_like(transparent); t_lt[:, 1:] = transparent[:, :-1]
        t_rt = np.zeros_like(transparent); t_rt[:, :-1] = transparent[:, 1:]
        near_t = t_up | t_dn | t_lt | t_rt
        fringe = (~transparent) & near_t & (min_c >= 170) & (sat <= 32)
        if not np.any(fringe):
            break
        transparent |= fringe

    arr[transparent, 3] = 0
    return Image.fromarray(arr, "RGBA")


def find_cuts(projection: np.ndarray, num_cells: int) -> list[int]:
    """Find (num_cells + 1) cut coordinates along minimum-density valleys near uniform grid."""
    length = len(projection)
    cuts = [0]
    for i in range(1, num_cells):
        ideal = int(round(length * i / num_cells))
        radius = max(8, int(length / (num_cells * 3.2)))
        lo = max(cuts[-1] + 10, ideal - radius)
        hi = min(length - 10, ideal + radius)
        window = projection[lo:hi + 1]
        # Prefer exact zero-density midpoint; fallback to lowest-density pixel
        zeros = np.where(window == 0)[0]
        if len(zeros) > 0:
            # Pick zero closest to ideal
            best = zeros[np.argmin(np.abs((lo + zeros) - ideal))]
            cuts.append(int(lo + best))
        else:
            best = int(np.argmin(window))
            cuts.append(int(lo + best))
    cuts.append(length)
    return cuts


def slice_grid(rgba: Image.Image, rows: int, cols: int) -> list[list[Image.Image]]:
    """Slice a grid sprite sheet cleanly along empty whitespace valleys."""
    alpha = np.array(rgba)[:, :, 3] > 20
    row_proj = alpha.sum(axis=1)
    y_cuts = find_cuts(row_proj, rows)

    grid = []
    for r in range(rows):
        y0, y1 = y_cuts[r], y_cuts[r + 1]
        row_strip = rgba.crop((0, y0, rgba.width, y1))
        col_proj = alpha[y0:y1, :].sum(axis=0)
        x_cuts = find_cuts(col_proj, cols)
        row_imgs = []
        for c in range(cols):
            x0, x1 = x_cuts[c], x_cuts[c + 1]
            row_imgs.append(row_strip.crop((x0, 0, x1, y1 - y0)))
        grid.append(row_imgs)
    return grid


def clean_specks(cell: Image.Image, min_pixels: int = 12) -> Image.Image:
    """Drop tiny disconnected dust/JPEG specks outside the main character silhouette."""
    arr = np.array(cell)
    h, w, _ = arr.shape
    mask = arr[:, :, 3] > 20
    visited = np.zeros((h, w), dtype=bool)
    ys, xs = np.where(mask)
    for sy, sx in zip(ys, xs):
        if visited[sy, sx]:
            continue
        comp = []
        q = deque([(int(sy), int(sx))])
        visited[sy, sx] = True
        while q:
            cy, cx = q.popleft()
            comp.append((cy, cx))
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    if dy == 0 and dx == 0:
                        continue
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and mask[ny, nx]:
                        visited[ny, nx] = True
                        q.append((ny, nx))
        if len(comp) < min_pixels:
            for cy, cx in comp:
                arr[cy, cx, 3] = 0
    return Image.fromarray(arr, "RGBA")


def normalize_row(cells: list[Image.Image], align_mode: str = "bottom", target_h: int = 104) -> list[Image.Image]:
    """
    Scale all cells in an action row by one uniform row scale so character size
    never breathes/shrinks between frames, and pack each frame into 128x128 RGBA.
    """
    cleaned = [clean_specks(c) for c in cells]
    bboxes = [c.getbbox() for c in cleaned]
    valid = [b for b in bboxes if b is not None]
    if not valid:
        return [Image.new("RGBA", (FRAME_SIZE, FRAME_SIZE), (0, 0, 0, 0)) for _ in cells]

    max_w = max(b[2] - b[0] for b in valid)
    max_h = max(b[3] - b[1] for b in valid)
    # Keep tallest frame in the row at target_h, capped so widest frame fits inside 120px
    scale = min(target_h / max(1, max_h), 120.0 / max(1, max_w))

    # For center-aligned airborne/jump rows, preserve relative Y across cells
    min_top = min(b[1] for b in valid)
    max_bot = max(b[3] for b in valid)
    span_h = max(1, max_bot - min_top)
    if align_mode == "relative":
        scale = min(116.0 / span_h, 120.0 / max(1, max_w))

    out = []
    for img, bb in zip(cleaned, bboxes):
        canvas = Image.new("RGBA", (FRAME_SIZE, FRAME_SIZE), (0, 0, 0, 0))
        if bb is None:
            out.append(canvas)
            continue
        crop = img.crop(bb)
        nw = max(1, int(round(crop.width * scale)))
        nh = max(1, int(round(crop.height * scale)))
        # Downscale cleanly then harden alpha to preserve razor-sharp pixel-art edges
        resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)
        r_arr = np.array(resized)
        r_arr[:, :, 3] = np.where(r_arr[:, :, 3] >= 120, 255, 0)
        resized = Image.fromarray(r_arr, "RGBA")

        dx = (FRAME_SIZE - nw) // 2
        if align_mode == "center":
            dy = (FRAME_SIZE - nh) // 2
        elif align_mode == "relative":
            rel_y = int(round((bb[1] - min_top) * scale))
            top_pad = (FRAME_SIZE - int(round(span_h * scale))) // 2
            dy = max(2, min(FRAME_SIZE - nh - 2, top_pad + rel_y))
        else:
            # Grounded actions: anchor boots cleanly at baseline y = 122
            dy = FRAME_SIZE - PADDING_BOTTOM - nh
        dy = max(0, min(FRAME_SIZE - nh, dy))
        canvas.alpha_composite(resized, (dx, dy))
        out.append(canvas)
    return out


def build_all(config_path: str, out_dir: str, preview_path: str | None = None):
    with open(config_path, "r", encoding="utf-8") as f:
        cfg = json.load(f)

    os.makedirs(out_dir, exist_ok=True)
    actions_meta = {}
    master_rows = []
    max_cols = 0

    for batch in cfg["batches"]:
        src = Image.open(batch["file"])
        rgba = remove_white_bg(src)
        grid = slice_grid(rgba, batch["rows"], batch["cols"])

        for spec in batch["actions"]:
            name = spec["name"]
            r = spec["row"]
            c0, c1 = spec.get("col_start", 0), spec.get("col_end", batch["cols"])
            align = spec.get("align", "bottom")
            target_h = spec.get("target_h", 104)
            frames = normalize_row(grid[r][c0:c1], align_mode=align, target_h=target_h)

            # Save individual transparent strip PNG
            strip = Image.new("RGBA", (len(frames) * FRAME_SIZE, FRAME_SIZE), (0, 0, 0, 0))
            for i, fr in enumerate(frames):
                strip.alpha_composite(fr, (i * FRAME_SIZE, 0))
            strip_file = f"{name}.png"
            strip.save(os.path.join(out_dir, strip_file))

            row_idx = len(master_rows)
            master_rows.append((name, frames))
            max_cols = max(max_cols, len(frames))
            actions_meta[name] = {
                "file": strip_file,
                "row": row_idx,
                "frames": len(frames),
                "fps": spec.get("fps", 10),
                "repeat": spec.get("repeat", -1),
                "view": spec.get("view", "side"),
                "game": spec.get("game", "all")
            }
            print(f"  [OK] {name:<18} ({len(frames)} frames) -> {strip_file}")

    # Pack unified Master Sprite Atlas (nova_master_sheet.png)
    master_w = max_cols * FRAME_SIZE
    master_h = len(master_rows) * FRAME_SIZE
    master = Image.new("RGBA", (master_w, master_h), (0, 0, 0, 0))
    for r_idx, (_, frames) in enumerate(master_rows):
        for c_idx, fr in enumerate(frames):
            master.alpha_composite(fr, (c_idx * FRAME_SIZE, r_idx * FRAME_SIZE))
    master_path = os.path.join(out_dir, "nova_master_sheet.png")
    master.save(master_path)

    manifest = {
        "hero": "Nova",
        "frameWidth": FRAME_SIZE,
        "frameHeight": FRAME_SIZE,
        "masterSheet": "nova_master_sheet.png",
        "columns": max_cols,
        "rows": len(master_rows),
        "totalFrames": sum(len(fr) for _, fr in master_rows),
        "actions": actions_meta
    }
    manifest_path = os.path.join(out_dir, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print(f"\nBuilt master sheet: {master_path} ({master_w}x{master_h}, {manifest['totalFrames']} frames)")

    # Optional labeled dark-grid preview sheet for visual QA
    if preview_path:
        label_w = 190
        pw = label_w + master_w
        ph = master_h
        prev = Image.new("RGBA", (pw, ph), (16, 13, 28, 255))
        draw = ImageDraw.Draw(prev)
        for r_idx, (name, frames) in enumerate(master_rows):
            y0 = r_idx * FRAME_SIZE
            # Subtle alternating row tint + grid lines
            if r_idx % 2 == 1:
                draw.rectangle([0, y0, pw, y0 + FRAME_SIZE], fill=(22, 18, 38, 255))
            draw.line([(0, y0), (pw, y0)], fill=(50, 44, 82, 255), width=1)
            draw.text((12, y0 + 54), name.upper(), fill=(0, 240, 255, 255))
            for c_idx, fr in enumerate(frames):
                x0 = label_w + c_idx * FRAME_SIZE
                draw.line([(x0, y0), (x0, y0 + FRAME_SIZE)], fill=(42, 36, 68, 255), width=1)
                prev.alpha_composite(fr, (x0, y0))
        prev.convert("RGB").save(preview_path, quality=92)
        print(f"Built QA preview:   {preview_path}")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python tools/build_hero_sprites.py <config.json> <out_dir> [preview.jpg]")
        sys.exit(1)
    build_all(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None)
