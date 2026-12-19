#!/usr/bin/env python3
"""
FIT-ARCADE World, Background, Enemy & Obstacle Asset Pipeline.

Cleans white/green chroma-key backgrounds offline (eliminating slow runtime
JS pixel loops), harmonizes palettes to the unified 16-bit cyberpunk aesthetic
matching Nova, and generates crisp 4-frame animated spritesheets for all 6
2D games' obstacles, enemies, and props.
"""

from collections import deque
import math
import os
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter


# ---------------------------------------------------------------------------
# Shared Pixel Utilities
# ---------------------------------------------------------------------------
def flood_remove_white(img: Image.Image, lum_thresh: int = 232, sat_thresh: int = 26, fringe_passes: int = 2) -> Image.Image:
    """Flood-fill remove exterior white background + JPEG fringe cleanup."""
    arr = np.array(img.convert("RGBA"), dtype=np.uint8)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0].astype(np.int16), arr[:, :, 1].astype(np.int16), arr[:, :, 2].astype(np.int16)
    sat = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    lum = (r + g + b) // 3
    cand = (lum >= lum_thresh) & (sat <= sat_thresh)

    visited = np.zeros((h, w), dtype=bool)
    trans = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if cand[0, x]: visited[0, x] = True; q.append((0, x))
        if cand[h - 1, x]: visited[h - 1, x] = True; q.append((h - 1, x))
    for y in range(h):
        if cand[y, 0] and not visited[y, 0]: visited[y, 0] = True; q.append((y, 0))
        if cand[y, w - 1] and not visited[y, w - 1]: visited[y, w - 1] = True; q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        trans[cy, cx] = True
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    min_c = np.minimum(np.minimum(r, g), b)
    for _ in range(fringe_passes):
        t_up = np.zeros_like(trans); t_up[1:, :] = trans[:-1, :]
        t_dn = np.zeros_like(trans); t_dn[:-1, :] = trans[1:, :]
        t_lt = np.zeros_like(trans); t_lt[:, 1:] = trans[:, :-1]
        t_rt = np.zeros_like(trans); t_rt[:, :-1] = trans[:, 1:]
        near_t = t_up | t_dn | t_lt | t_rt
        fringe = (~trans) & near_t & (min_c >= 175) & (sat <= 34)
        if not np.any(fringe):
            break
        trans |= fringe

    arr[trans, 3] = 0
    return Image.fromarray(arr, "RGBA")


def flood_remove_sky(img: Image.Image, dist_thresh: int = 58) -> Image.Image:
    """Flood-fill remove top sky region from a city skyline PNG."""
    arr = np.array(img.convert("RGBA"), dtype=np.uint8)
    h, w, _ = arr.shape
    # Median of top 12 rows as sky reference
    top_rgb = arr[:12, :, :3].reshape(-1, 3)
    sky = np.median(top_rgb, axis=0).astype(np.int16)
    rgb = arr[:, :, :3].astype(np.int16)
    dist = np.abs(rgb[:, :, 0] - sky[0]) + np.abs(rgb[:, :, 1] - sky[1]) + np.abs(rgb[:, :, 2] - sky[2])
    cand = dist < dist_thresh

    visited = np.zeros((h, w), dtype=bool)
    trans = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if cand[0, x]: visited[0, x] = True; q.append((0, x))
    while q:
        cy, cx = q.popleft()
        trans[cy, cx] = True
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    arr[trans, 3] = 0
    # Soft 1px anti-alias on sky boundary
    t_up = np.zeros_like(trans); t_up[1:, :] = trans[:-1, :]
    t_dn = np.zeros_like(trans); t_dn[:-1, :] = trans[1:, :]
    t_lt = np.zeros_like(trans); t_lt[:, 1:] = trans[:, :-1]
    t_rt = np.zeros_like(trans); t_rt[:, :-1] = trans[:, 1:]
    edge = (~trans) & (t_up | t_dn | t_lt | t_rt) & (dist < dist_thresh + 28)
    arr[edge, 3] = 120
    return Image.fromarray(arr, "RGBA")


def crisp_resize(img: Image.Image, size: tuple[int, int]) -> Image.Image:
    """Resize preserving crisp 16-bit pixel-art alpha silhouette."""
    res = img.resize(size, Image.Resampling.LANCZOS)
    arr = np.array(res)
    arr[:, :, 3] = np.where(arr[:, :, 3] >= 115, 255, 0)
    return Image.fromarray(arr, "RGBA")


def pack_strip(frames: list[Image.Image], path: str):
    w, h = frames[0].size
    strip = Image.new("RGBA", (w * len(frames), h), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        strip.alpha_composite(f, (i * w, 0))
    strip.save(path)
    return strip


def apply_1px_outline(img: Image.Image, color=(12, 8, 22, 255)) -> Image.Image:
    arr = np.array(img.convert("RGBA"))
    op = arr[:, :, 3] >= 200
    up = np.zeros_like(op); up[1:, :] = op[:-1, :]
    dn = np.zeros_like(op); dn[:-1, :] = op[1:, :]
    lt = np.zeros_like(op); lt[:, 1:] = op[:, :-1]
    rt = np.zeros_like(op); rt[:, :-1] = op[:, 1:]
    border = (~op) & (up | dn | lt | rt)
    arr[border] = color
    return Image.fromarray(arr, "RGBA")


# ---------------------------------------------------------------------------
# 1. ROOFTOP RUNNER
# ---------------------------------------------------------------------------
def build_rooftop():
    d = "assets/sprites/rooftop"
    results = []

    # 1a. Rooftop ledge (crop cleanly from rooftop_tile.png: y=332..810, strip bottom city peeks)
    rt = Image.open(f"{d}/rooftop_tile.png").convert("RGBA")
    ledge = rt.crop((0, 332, rt.width, 815))
    # Fade bottom jagged sky region (below y=410 in cropped coords) cleanly to dark girder shadow
    arr = np.array(ledge)
    # Any bluish-cyan neon sky pixels in bottom 110px of the cropped slab become transparent
    sub = arr[375:, :, :]
    r, g, b = sub[:, :, 0].astype(int), sub[:, :, 1].astype(int), sub[:, :, 2].astype(int)
    sky_peek = (b > r + 14) & (b > 55) & (g > 45)
    # Also flood from bottom edge for bluish/teal city backdrop under cables
    h_l, w_l, _ = arr.shape
    vis = np.zeros((h_l, w_l), dtype=bool)
    trans = np.zeros((h_l, w_l), dtype=bool)
    q = deque()
    for x in range(w_l):
        vis[h_l - 1, x] = True
        q.append((h_l - 1, x))
    while q:
        cy, cx = q.popleft()
        if cy < 365:
            continue
        pr, pg, pb = int(arr[cy, cx, 0]), int(arr[cy, cx, 1]), int(arr[cy, cx, 2])
        is_backdrop = (pb > pr + 8) or (cy > 450 and (pr + pg + pb) / 3 < 70) or (pr > 150 and pb < 80 and cy > 420)
        if not is_backdrop and cy < h_l - 2:
            continue
        trans[cy, cx] = True
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 365 <= ny < h_l and 0 <= nx < w_l and not vis[ny, nx]:
                vis[ny, nx] = True
                q.append((ny, nx))
    arr[trans, 3] = 0
    ledge_clean = Image.fromarray(arr, "RGBA").resize((512, 120), Image.Resampling.LANCZOS)
    ledge_clean.save(f"{d}/rooftop_ledge.png")
    results.append(("ROOFTOP: ledge", [ledge_clean]))

    # 1b. Clean transparent midground city skyline
    cm = Image.open(f"{d}/city_mid.png")
    cm_clear = flood_remove_sky(cm, dist_thresh=52)
    cm_clear.save(f"{d}/city_mid_clear.png")
    results.append(("ROOFTOP: city_mid_clear", [cm_clear]))

    # 1c. AC Unit 4-frame spinning fan animation
    ac_raw = flood_remove_white(Image.open(f"{d}/ac_unit.png"))
    bb = ac_raw.getbbox()
    ac_crop = ac_raw.crop(bb)
    # Fan grille sits on the right half: center approx (0.74*w, 0.49*h), radius ~0.21*w
    aw, ah = ac_crop.size
    fcx, fcy = int(aw * 0.742), int(ah * 0.485)
    fr = int(aw * 0.215)
    yy, xx = np.ogrid[:ah, :aw]
    fan_mask = (xx - fcx) ** 2 + (yy - fcy) ** 2 <= fr ** 2

    ac_frames = []
    base_arr = np.array(ac_crop)
    for i in range(4):
        f_img = ac_crop.copy()
        # Rotate inner circular fan region + redraw crisp grille rings over it
        fan_box = ac_crop.crop((fcx - fr, fcy - fr, fcx + fr, fcy + fr)).rotate(i * 22.5, resample=Image.Resampling.BICUBIC)
        f_arr = np.array(f_img)
        rot_arr = np.array(fan_box)
        sub_mask = ((np.arange(2 * fr)[:, None] - fr) ** 2 + (np.arange(2 * fr)[None, :] - fr) ** 2) <= (fr - 14) ** 2
        patch = f_arr[fcy - fr:fcy + fr, fcx - fr:fcx + fr]
        # Blend rotated blades behind outer grille bars (keep very dark grille bars from base)
        dark_grille = (patch[:, :, 0] < 32) & (patch[:, :, 1] < 32) & (patch[:, :, 2] < 36)
        replace = sub_mask & (~dark_grille)
        patch[replace] = rot_arr[replace]
        f_arr[fcy - fr:fcy + fr, fcx - fr:fcx + fr] = patch
        # Blink status LEDs on control panel
        f_img = Image.fromarray(f_arr, "RGBA")
        dr = ImageDraw.Draw(f_img)
        led_x, led_y = int(aw * 0.46), int(ah * 0.74)
        led_col = (57, 255, 20, 255) if i % 2 == 0 else (255, 60, 60, 255)
        dr.ellipse([led_x - 8, led_y - 8, led_x + 8, led_y + 8], fill=led_col)
        # Fit into 96x96
        scale = min(90 / aw, 86 / ah)
        nw, nh = int(aw * scale), int(ah * scale)
        resized = crisp_resize(f_img, (nw, nh))
        cell = Image.new("RGBA", (96, 96), (0, 0, 0, 0))
        cell.alpha_composite(resized, ((96 - nw) // 2, 94 - nh))
        ac_frames.append(cell)
    pack_strip(ac_frames, f"{d}/ac_unit_anim.png")
    results.append(("ROOFTOP: ac_unit_anim", ac_frames))

    # 1d. Cyber Drone 4-frame pulsing eye + flickering thrusters + hover bob
    dr_raw = flood_remove_white(Image.open(f"{d}/cyber_drone.png"))
    dr_crop = dr_raw.crop(dr_raw.getbbox())
    dw, dh = dr_crop.size
    drone_frames = []
    bob_offsets = [0, -3, 0, 3]
    eye_boost = [0.85, 1.15, 1.4, 1.1]
    flame_scales = [0.85, 1.12, 0.95, 1.22]
    for i in range(4):
        arr = np.array(dr_crop).copy()
        # Pulse red scanner eye (left side, strong red channel)
        r, g, b, a = arr[:, :, 0].astype(float), arr[:, :, 1].astype(float), arr[:, :, 2].astype(float), arr[:, :, 3]
        red_eye = (a > 200) & (r > 140) & (r > g * 1.8) & (r > b * 1.8)
        arr[red_eye, 0] = np.clip(r[red_eye] * eye_boost[i], 0, 255).astype(np.uint8)
        if i == 2:
            arr[red_eye, 1] = np.clip(g[red_eye] + 45, 0, 255).astype(np.uint8)
        # Flicker underside thruster flames (bottom 26% of sprite, bright orange/cyan)
        fl_y = int(dh * 0.72)
        flame_band = Image.fromarray(arr[fl_y:, :, :], "RGBA")
        fh = flame_band.height
        nfh = max(4, int(fh * flame_scales[i]))
        flame_scaled = flame_band.resize((dw, nfh), Image.Resampling.NEAREST)
        canvas_hi = Image.new("RGBA", (dw, fl_y + max(fh, nfh) + 12), (0, 0, 0, 0))
        canvas_hi.alpha_composite(Image.fromarray(arr[:fl_y, :, :], "RGBA"), (0, 0))
        canvas_hi.alpha_composite(flame_scaled, (0, fl_y))
        scale = min(118 / canvas_hi.width, 84 / canvas_hi.height)
        nw, nh = int(canvas_hi.width * scale), int(canvas_hi.height * scale)
        res = crisp_resize(canvas_hi, (nw, nh))
        cell = Image.new("RGBA", (128, 96), (0, 0, 0, 0))
        cell.alpha_composite(res, ((128 - nw) // 2, (96 - nh) // 2 + bob_offsets[i]))
        drone_frames.append(cell)
    pack_strip(drone_frames, f"{d}/cyber_drone_anim.png")
    results.append(("ROOFTOP: cyber_drone_anim", drone_frames))

    # 1e. Pixel-art Neon Glass Barrier 4-frame (breakable punch target)
    barrier_frames = []
    for i in range(4):
        lo = Image.new("RGBA", (32, 56), (0, 0, 0, 0))
        dr = ImageDraw.Draw(lo)
        # Industrial emitter pedestal + cap
        dr.rectangle([6, 48, 25, 54], fill=(48, 46, 66, 255))
        dr.rectangle([8, 49, 23, 51], fill=(92, 92, 120, 255))
        dr.rectangle([10, 48, 21, 49], fill=(255, 210, 40, 255))
        dr.rectangle([8, 3, 23, 7], fill=(48, 46, 66, 255))
        dr.rectangle([10, 4, 21, 5], fill=(0, 240, 255, 255))
        # Translucent magenta energy pane
        pane_a = [125, 165, 140, 185][i]
        dr.rectangle([10, 8, 21, 47], fill=(255, 0, 127, pane_a))
        dr.rectangle([10, 8, 11, 47], fill=(255, 120, 200, 240))
        dr.rectangle([20, 8, 21, 47], fill=(255, 120, 200, 240))
        # Animated jagged cyan lightning crack
        pts = [
            (15, 9),
            (12 + ((i * 3) % 6), 18),
            (19 - ((i * 2) % 6), 28),
            (13 + ((i * 5) % 5), 38),
            (16, 46)
        ]
        dr.line(pts, fill=(0, 240, 255, 255), width=1)
        dr.point(pts[1 + (i % 3)], fill=(255, 255, 255, 255))
        lo = apply_1px_outline(lo)
        barrier_frames.append(lo.resize((64, 112), Image.Resampling.NEAREST))
    pack_strip(barrier_frames, f"{d}/neon_barrier_anim.png")
    results.append(("ROOFTOP: neon_barrier_anim", barrier_frames))

    # 1f. Pixel-art Spinning Cyan Boost Orb 4-frame
    orb_frames = []
    for i in range(4):
        lo = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
        dr = ImageDraw.Draw(lo)
        pulse = [0, 1, 0, -1][i]
        dr.ellipse([3 - pulse, 3 - pulse, 20 + pulse, 20 + pulse], fill=(0, 240, 255, 90))
        dr.ellipse([5, 5, 18, 18], fill=(0, 180, 230, 255))
        dr.ellipse([7, 7, 16, 16], fill=(0, 240, 255, 255))
        # Rotating inner pixel ring
        ang = i * math.pi / 4
        for k in range(4):
            a = ang + k * math.pi / 2
            px = int(round(11.5 + math.cos(a) * 5.2))
            py = int(round(11.5 + math.sin(a) * 5.2))
            dr.point((px, py), fill=(255, 234, 0, 255))
        dr.rectangle([10, 10, 13, 13], fill=(255, 255, 255, 255))
        lo = apply_1px_outline(lo)
        orb_frames.append(lo.resize((48, 48), Image.Resampling.NEAREST))
    pack_strip(orb_frames, f"{d}/boost_orb_anim.png")
    results.append(("ROOFTOP: boost_orb_anim", orb_frames))

    return results


# ---------------------------------------------------------------------------
# 2. STREET BRAWLER & SHARED HOVER DRONE
# ---------------------------------------------------------------------------
def recolor_armored_thug(src_path: str, out_path: str) -> list[Image.Image]:
    """Remap standard cyber-thug into Heavy Gold/Crimson Armored Cyber-Enforcer."""
    im = Image.open(src_path).convert("RGBA")
    arr = np.array(im).copy()
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    a = arr[:, :, 3]

    # Shift dark olive armor/jacket tones -> rich metallic gold-bronze armor
    olive = (a > 200) & (g >= r - 8) & (g >= b + 4) & (r + g + b > 70) & (r + g + b < 420)
    lum = (r + g + b) / 3.0
    arr[olive, 0] = np.clip(lum[olive] * 1.65 + 32, 0, 255).astype(np.uint8)
    arr[olive, 1] = np.clip(lum[olive] * 1.25 + 14, 0, 255).astype(np.uint8)
    arr[olive, 2] = np.clip(lum[olive] * 0.38, 0, 255).astype(np.uint8)

    # Shift red visor goggles -> glowing electric cyan/gold visor
    visor = (a > 200) & (r > 150) & (r > g * 1.6) & (r > b * 1.6)
    arr[visor, 0] = 255
    arr[visor, 1] = 234
    arr[visor, 2] = 40

    out = Image.fromarray(arr, "RGBA")
    out.save(out_path)
    return [out.crop((i * 128, 0, (i + 1) * 128, 128)) for i in range(4)]


def build_brawler_and_shared():
    results = []

    # 2a. Shared Hover Drone 4-frame animated thrusters + warning beacons
    hd = Image.open("assets/sprites/shared/hover_drone.png").convert("RGBA")
    hw, hh = hd.size
    hd_frames = []
    flame_y = 70
    scales = [0.82, 1.15, 0.94, 1.25]
    bobs = [0, -2, 0, 2]
    for i in range(4):
        arr = np.array(hd).copy()
        # Blink rooftop orange warning lights
        r, g, b, a = arr[:, :, 0].astype(int), arr[:, :, 1].astype(int), arr[:, :, 2].astype(int), arr[:, :, 3]
        beacon = (a > 200) & (np.arange(hh)[:, None] < 24) & (r > 160) & (g > 60) & (b < 90)
        if i % 2 == 0:
            arr[beacon, 0] = 255; arr[beacon, 1] = 220; arr[beacon, 2] = 90
        else:
            arr[beacon, 0] = 140; arr[beacon, 1] = 40; arr[beacon, 2] = 20
        top_part = Image.fromarray(arr[:flame_y, :, :], "RGBA")
        bot_part = Image.fromarray(arr[flame_y:, :, :], "RGBA")
        nbh = max(8, int(bot_part.height * scales[i]))
        bot_scaled = bot_part.resize((hw, nbh), Image.Resampling.NEAREST)
        cell = Image.new("RGBA", (hw, 118), (0, 0, 0, 0))
        cell.alpha_composite(top_part, (0, 3 + bobs[i]))
        cell.alpha_composite(bot_scaled, (0, 3 + flame_y + bobs[i]))
        hd_frames.append(cell)
    pack_strip(hd_frames, "assets/sprites/shared/hover_drone_anim.png")
    results.append(("SHARED: hover_drone_anim", hd_frames))

    # 2b. Armored Brute Run & Punch sheets (16-bit palette-remapped)
    arm_run = recolor_armored_thug("assets/sprites/brawler/thug_run_sheet.png", "assets/sprites/brawler/armored_run_sheet.png")
    recolor_armored_thug("assets/sprites/brawler/thug_punch_sheet.png", "assets/sprites/brawler/armored_punch_sheet.png")
    results.append(("BRAWLER: armored_run", arm_run))

    # 2c. 16-bit Armored Spider-Crawler Drone (kitbashed from shaded cyber_drone chassis + animated mechanical legs!)
    cd_base = flood_remove_white(Image.open("assets/sprites/rooftop/cyber_drone.png"))
    cd_crop = cd_base.crop(cd_base.getbbox())
    # Take the heavily-armored front gunmetal hull (top 68% without thrusters) -> crisp metallic carapace
    hull_raw = cd_crop.crop((0, 0, int(cd_crop.width * 0.72), int(cd_crop.height * 0.68)))
    hull = crisp_resize(hull_raw, (68, 42))
    # Tint its red eye toward bright neon magenta so it visually signals "KICK!"
    h_arr = np.array(hull).copy()
    hr, hg, hb, ha = h_arr[:, :, 0].astype(int), h_arr[:, :, 1].astype(int), h_arr[:, :, 2].astype(int), h_arr[:, :, 3]
    eye_m = (ha > 200) & (hr > 130) & (hr > hg * 1.6) & (hr > hb * 1.6)
    h_arr[eye_m, 0] = 255
    h_arr[eye_m, 1] = np.clip(hg[eye_m] + 20, 0, 110)
    h_arr[eye_m, 2] = 165
    hull_base = Image.fromarray(h_arr, "RGBA")

    crawler_frames = []
    for i in range(4):
        cell = Image.new("RGBA", (96, 64), (0, 0, 0, 0))
        bob = [0, -2, 0, 2][i]
        # Draw 4 shaded articulated mechanical spider legs behind/under hull
        leg_layer = Image.new("RGBA", (48, 32), (0, 0, 0, 0))
        ldr = ImageDraw.Draw(leg_layer)
        leg_sets = [
            [(10, 20, 3, 29), (18, 22, 12, 30), (30, 22, 35, 29), (38, 20, 44, 28)],
            [(10, 20, 5, 27), (18, 22, 15, 28), (30, 22, 32, 30), (38, 20, 42, 29)],
            [(10, 20, 2, 29), (18, 22, 11, 28), (30, 22, 36, 28), (38, 20, 45, 30)],
            [(10, 20, 6, 28), (18, 22, 14, 30), (30, 22, 33, 27), (38, 20, 41, 28)]
        ][i]
        for x0, y0, x1, y1 in leg_sets:
            mx, my = (x0 + x1) // 2, min(y0, y1) - 4
            ldr.line([(x0, y0 + bob // 2), (mx, my + bob // 2), (x1, y1)], fill=(76, 82, 102, 255), width=2)
            ldr.point((mx, my + bob // 2), fill=(150, 160, 185, 255))
            ldr.point((x1, y1), fill=(255, 0, 127, 255))
        leg_layer = apply_1px_outline(leg_layer).resize((96, 64), Image.Resampling.NEAREST)
        cell.alpha_composite(leg_layer, (0, 0))

        # Pulse magenta eye brightness on hull
        hf = hull_base.copy()
        if i == 2:
            fa = np.array(hf)
            fa[eye_m, 1] = 170
            fa[eye_m, 2] = 230
            hf = Image.fromarray(fa, "RGBA")
        cell.alpha_composite(hf, (14, 8 + bob))
        crawler_frames.append(cell)
    pack_strip(crawler_frames, "assets/sprites/brawler/crawler_drone_anim.png")
    results.append(("BRAWLER: crawler_drone_anim", crawler_frames))

    return results


# ---------------------------------------------------------------------------
# 3. WALL CLIMBER & INDUSTRIAL ROPE
# ---------------------------------------------------------------------------
def make_soft_smog(src_path: str, out_path: str, tint_rgb=None) -> Image.Image:
    im = Image.open(src_path).convert("RGBA").resize((512, 128), Image.Resampling.LANCZOS)
    arr = np.array(im).copy()
    if tint_rgb is not None:
        arr[:, :, 0] = np.clip(arr[:, :, 0].astype(float) * tint_rgb[0], 0, 255).astype(np.uint8)
        arr[:, :, 1] = np.clip(arr[:, :, 1].astype(float) * tint_rgb[1], 0, 255).astype(np.uint8)
        arr[:, :, 2] = np.clip(arr[:, :, 2].astype(float) * tint_rgb[2], 0, 255).astype(np.uint8)
    # Smooth vertical alpha ramp on top 44px so there's never a hard seam
    ramp = np.clip(np.arange(128) / 44.0, 0.0, 1.0)
    arr[:, :, 3] = (arr[:, :, 3].astype(float) * ramp[:, None]).astype(np.uint8)
    out = Image.fromarray(arr, "RGBA")
    out.save(out_path)
    return out


def build_climber_and_rope():
    results = []

    # 3a. Handhold 4-frame pulsing plasma core + rising sparks
    hh_raw = flood_remove_white(Image.open("assets/sprites/climber/handhold.png"))
    hh_crop = hh_raw.crop(hh_raw.getbbox())
    hw, hh = hh_crop.size
    hh_frames = []
    glow = [0.85, 1.15, 1.45, 1.1]
    for i in range(4):
        arr = np.array(hh_crop).copy()
        r, g, b, a = arr[:, :, 0].astype(float), arr[:, :, 1].astype(float), arr[:, :, 2].astype(float), arr[:, :, 3]
        core = (a > 200) & (r > 180) & (g > 90) & (b < 140)
        arr[core, 0] = np.clip(r[core] * glow[i], 0, 255).astype(np.uint8)
        arr[core, 1] = np.clip(g[core] * glow[i], 0, 255).astype(np.uint8)
        if i == 2:
            arr[core, 2] = np.clip(b[core] + 60, 0, 255).astype(np.uint8)
        img = Image.fromarray(arr, "RGBA")
        scale = min(118 / hw, 52 / hh)
        nw, nh = int(hw * scale), int(hh * scale)
        res = crisp_resize(img, (nw, nh))
        cell = Image.new("RGBA", (128, 64), (0, 0, 0, 0))
        cell.alpha_composite(res, ((128 - nw) // 2, (64 - nh) // 2 + 4))
        # Animated pixel sparks floating off the plasma core
        dr = ImageDraw.Draw(cell)
        for s in range(3):
            sx = 70 + ((s * 11 + i * 5) % 24)
            sy = 16 - ((i * 3 + s * 4) % 12)
            dr.rectangle([sx, sy, sx + 1, sy + 1], fill=(255, 220, 60, 255))
        hh_frames.append(cell)
    pack_strip(hh_frames, "assets/sprites/climber/handhold_anim.png")
    results.append(("CLIMBER: handhold_anim", hh_frames))

    # 3b. Soft alpha danger smog (Climber crimson + Rope toxic green)
    ds = make_soft_smog("assets/sprites/climber/danger_smog.png", "assets/sprites/climber/danger_smog_soft.png")
    rs = make_soft_smog("assets/sprites/rope/smog.png", "assets/sprites/rope/smog_soft.png", tint_rgb=(0.7, 1.35, 0.7))
    results.append(("CLIMBER: danger_smog_soft", [ds]))
    results.append(("ROPE: smog_soft", [rs]))

    # 3c. Neon-harmonized climber chasm background (cool cyberpunk teal/magenta contrast)
    cbg = Image.open("assets/sprites/climber/climber_bg.png").convert("RGB")
    arr = np.array(cbg, dtype=float)
    arr[:, :, 0] *= 0.88
    arr[:, :, 1] *= 0.94
    arr[:, :, 2] = np.clip(arr[:, :, 2] * 1.22 + 12, 0, 255)
    cbg_neon = ImageEnhance.Contrast(Image.fromarray(arr.astype(np.uint8))).enhance(1.15)
    cbg_neon.save("assets/sprites/climber/climber_bg_neon.png")
    results.append(("CLIMBER: bg_neon", [cbg_neon.convert("RGBA")]))

    # 3d. 4-frame tumbling textured rusted-steel girder debris (cropped from rooftop_ledge + sparks!)
    ledge_tex = Image.open("assets/sprites/rooftop/rooftop_ledge.png").convert("RGBA")
    chunk_raw = ledge_tex.crop((96, 2, 180, 62))
    chunk = crisp_resize(chunk_raw, (46, 34))
    chunk = apply_1px_outline(chunk, color=(12, 8, 22, 255))
    deb_frames = []
    for i in range(4):
        rot = chunk.rotate(i * 45, expand=True, resample=Image.Resampling.NEAREST)
        cell = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
        cell.alpha_composite(rot, ((64 - rot.width) // 2, (64 - rot.height) // 2))
        dr = ImageDraw.Draw(cell)
        # Crackling amber/cyan impact sparks
        sparks = [((12 + i * 11) % 52, 8 + i * 4), ((48 - i * 9) % 54, 48 - i * 5)]
        for sx, sy in sparks:
            dr.rectangle([sx, sy, sx + 2, sy + 2], fill=(255, 220, 40, 255))
            dr.rectangle([sx + 3, sy - 2, sx + 4, sy - 1], fill=(0, 240, 255, 255))
        deb_frames.append(cell)
    pack_strip(deb_frames, "assets/sprites/climber/falling_debris_anim.png")
    results.append(("CLIMBER: debris_anim", deb_frames))

    return results


# ---------------------------------------------------------------------------
# 4. CYBER-TRAIN
# ---------------------------------------------------------------------------
def build_train():
    d = "assets/sprites/train"
    results = []

    # 4a. Strip green chroma-key halos from train_wire.png & build 4-frame crackling plasma arc
    tw = Image.open(f"{d}/train_wire.png").convert("RGBA")
    arr = np.array(tw).copy()
    r, g, b, a = arr[:, :, 0].astype(int), arr[:, :, 1].astype(int), arr[:, :, 2].astype(int), arr[:, :, 3]
    # Remove sickly olive-green chroma fringe pixels around the red plasma beam
    green_halo = (a > 0) & (g > b + 28) & (g > r * 0.72) & (r < 190)
    arr[green_halo, 3] = 0
    tw_clean = Image.fromarray(arr, "RGBA")
    tw_clean = tw_clean.crop(tw_clean.getbbox())

    wire_frames = []
    for i in range(4):
        f = tw_clean.copy()
        # Horizontally flip beam upper section on alternating frames + pulse brightness for crackling lightning
        f_arr = np.array(f)
        split_y = int(f.height * 0.74)
        if i % 2 == 1:
            f_arr[:split_y] = f_arr[:split_y, ::-1, :]
        boost = [1.0, 1.25, 0.9, 1.35][i]
        beam_px = f_arr[:split_y, :, 3] > 180
        f_arr[:split_y, :, 0][beam_px] = np.clip(f_arr[:split_y, :, 0][beam_px] * boost, 0, 255).astype(np.uint8)
        if i == 3:
            f_arr[:split_y, :, 1][beam_px] = np.clip(f_arr[:split_y, :, 1][beam_px] + 40, 0, 255).astype(np.uint8)
        f_img = crisp_resize(Image.fromarray(f_arr, "RGBA"), (80, 160))
        wire_frames.append(f_img)
    pack_strip(wire_frames, f"{d}/train_wire_anim.png")
    results.append(("TRAIN: wire_anim", wire_frames))

    # 4b. Train Beam 4-frame with blinking red/amber hazard strobes
    tb = Image.open(f"{d}/train_beam.png").convert("RGBA")
    tb = tb.crop(tb.getbbox())
    tb_res = crisp_resize(tb, (72, 180))
    beam_frames = []
    for i in range(4):
        cell = Image.new("RGBA", (80, 184), (0, 0, 0, 0))
        cell.alpha_composite(tb_res, (4, 0))
        dr = ImageDraw.Draw(cell)
        col_l = (255, 40, 40, 255) if i in (0, 1) else (120, 20, 20, 255)
        col_r = (255, 220, 40, 255) if i in (2, 3) else (120, 90, 20, 255)
        dr.ellipse([18, 156, 30, 168], fill=col_l)
        dr.ellipse([50, 156, 62, 168], fill=col_r)
        if i in (0, 1):
            dr.ellipse([21, 159, 27, 165], fill=(255, 255, 255, 255))
        else:
            dr.ellipse([53, 159, 59, 165], fill=(255, 255, 255, 255))
        beam_frames.append(cell)
    pack_strip(beam_frames, f"{d}/train_beam_anim.png")
    results.append(("TRAIN: beam_anim", beam_frames))

    # 4c. Crisp 64x64 4-frame rotating golden sigil energy orb (cleans corner artifacts & shrinks 690KB -> ~12KB!)
    to = Image.open(f"{d}/train_orb.png").convert("RGBA")
    tw_o, th_o = to.size
    yy, xx = np.ogrid[:th_o, :tw_o]
    circ = (xx - tw_o / 2) ** 2 + (yy - th_o / 2) ** 2 <= (min(tw_o, th_o) * 0.46) ** 2
    o_arr = np.array(to).copy()
    o_arr[~circ, 3] = 0
    orb_base = Image.fromarray(o_arr, "RGBA")
    orb_frames = []
    for i in range(4):
        rot = orb_base.rotate(i * 22.5, resample=Image.Resampling.BICUBIC)
        scale_px = [54, 58, 54, 50][i]
        small = crisp_resize(rot, (scale_px, scale_px))
        cell = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
        cell.alpha_composite(small, ((64 - scale_px) // 2, (64 - scale_px) // 2))
        orb_frames.append(cell)
    pack_strip(orb_frames, f"{d}/train_orb_anim.png")
    results.append(("TRAIN: orb_anim", orb_frames))

    return results


# ---------------------------------------------------------------------------
# 5. JETPACK FLAPPY
# ---------------------------------------------------------------------------
def build_jetpack():
    d = "assets/sprites/jetpack"
    results = []

    # 5a. Clean transparent sky above jetpack_bg_city so starry sky & cyber moon shine through
    jc = Image.open(f"{d}/jetpack_bg_city.png")
    jc_clear = flood_remove_sky(jc, dist_thresh=78)
    # Softly dissolve residual upper cloud streaks in top 24% so moon/stars shine brightly
    jc_arr = np.array(jc_clear).copy()
    sky_fade = np.clip((np.arange(jc_arr.shape[0]) - 110) / 140.0, 0.0, 1.0)
    jc_arr[:, :, 3] = (jc_arr[:, :, 3].astype(float) * sky_fade[:, None]).astype(np.uint8)
    jc_clear = Image.fromarray(jc_arr, "RGBA")
    jc_clear.save(f"{d}/jetpack_bg_city_clear.png")
    results.append(("JETPACK: bg_city_clear", [jc_clear]))

    # 5b. 4-frame animated cyberpunk steam/neon pipe
    jp = Image.open(f"{d}/jetpack_pipe.png").convert("RGBA")
    jp_res = crisp_resize(jp, (96, 256))
    pipe_frames = []
    for i in range(4):
        arr = np.array(jp_res).copy()
        r, g, b, a = arr[:, :, 0].astype(float), arr[:, :, 1].astype(float), arr[:, :, 2].astype(float), arr[:, :, 3]
        # Shift smoke puffs at top (y < 26) gently upward & sideways
        smoke_h = 26
        smoke = arr[:smoke_h].copy()
        arr[:smoke_h] = np.roll(smoke, shift=(-i * 2, (i - 1) * 2), axis=(0, 1))
        # Pulse cyan/magenta neon strip & green reactor pipes
        neon = (a > 200) & ((b > 170) | ((g > 150) & (r < 90)))
        boost = [0.85, 1.15, 1.35, 1.05][i]
        arr[neon, 0] = np.clip(arr[neon, 0] * boost, 0, 255).astype(np.uint8)
        arr[neon, 1] = np.clip(arr[neon, 1] * boost, 0, 255).astype(np.uint8)
        arr[neon, 2] = np.clip(arr[neon, 2] * boost, 0, 255).astype(np.uint8)
        # Pulse fiery orange vent at top (y: 22..40)
        vent = (a > 200) & (np.arange(256)[:, None] >= 20) & (np.arange(256)[:, None] <= 42) & (r > 180) & (g > 70)
        v_boost = [0.9, 1.25, 1.0, 1.35][i]
        arr[vent, 0] = np.clip(arr[vent, 0] * v_boost, 0, 255).astype(np.uint8)
        arr[vent, 1] = np.clip(arr[vent, 1] * v_boost, 0, 255).astype(np.uint8)
        pipe_frames.append(Image.fromarray(arr, "RGBA"))
    pack_strip(pipe_frames, f"{d}/jetpack_pipe_anim.png")
    results.append(("JETPACK: pipe_anim", pipe_frames))

    return results


def render_qa_preview(all_rows, out_path):
    label_w = 230
    cell_w, cell_h = 136, 136
    cols = 4
    W = label_w + cols * cell_w
    H = len(all_rows) * cell_h
    canvas = Image.new("RGBA", (W, H), (16, 13, 28, 255))
    draw = ImageDraw.Draw(canvas)
    for r_idx, (label, frames) in enumerate(all_rows):
        y0 = r_idx * cell_h
        if r_idx % 2 == 1:
            draw.rectangle([0, y0, W, y0 + cell_h], fill=(22, 18, 38, 255))
        draw.line([(0, y0), (W, y0)], fill=(48, 42, 76, 255), width=1)
        draw.text((12, y0 + 58), label, fill=(0, 240, 255, 255))
        for c_idx, fr in enumerate(frames[:cols]):
            x0 = label_w + c_idx * cell_w
            draw.line([(x0, y0), (x0, y0 + cell_h)], fill=(40, 34, 66, 255), width=1)
            thumb = fr.copy()
            thumb.thumbnail((cell_w - 10, cell_h - 10), Image.Resampling.LANCZOS)
            canvas.alpha_composite(thumb, (x0 + (cell_w - thumb.width) // 2, y0 + (cell_h - thumb.height) // 2))
    canvas.convert("RGB").save(out_path, quality=92)
    print("Wrote QA preview:", out_path)


if __name__ == "__main__":
    rows = []
    rows.extend(build_rooftop())
    rows.extend(build_brawler_and_shared())
    rows.extend(build_climber_and_rope())
    rows.extend(build_train())
    rows.extend(build_jetpack())
    out_prev = "C:/Users/sanke/.gemini/antigravity/brain/dc1239ff-5463-4ccb-9f10-362d1075ce08/world_sprites_qa_preview.jpg"
    render_qa_preview(rows, out_prev)
    print(f"Built {len(rows)} upgraded world/enemy/prop asset sets.")
