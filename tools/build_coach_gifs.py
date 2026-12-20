"""
Generate 14 crisp looping animated Coach Motion GIFs (`assets/coach/moves/*.gif`)
styled after FIT-ARCADE's hero Nova (red ponytail, denim vest, golden cybernetic right arm,
olive cargo trousers, combat boots) inside a neon cyberpunk holographic dojo.

Every joint trajectory is mathematically calibrated to match `js/pose-detector.js`
thresholds so players immediately learn the exact form that triggers each move.
If 2x2 painted Arcane keyframe strips are later placed in `tools/arcane_strips/<id>.png`,
this script automatically packs them into the same `.gif` slots.
"""

import json
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
PORTRAIT_PATH = ROOT / "assets" / "story" / "cinematic" / "portrait_nova_arcane.jpg"
ARCANE_STRIPS_DIR = ROOT / "tools" / "arcane_strips"
OUT_DIR = ROOT / "assets" / "coach" / "moves"
OUT_DIR.mkdir(parents=True, exist_ok=True)

SIZE = 240
FRAMES = 24
DURATION_MS = 65  # ~1.56s smooth loop (~15.4 fps)

# Nova palette (matching Arcane Nova & 16-bit Master Sheet)
BG_TOP = (9, 13, 24)
BG_BOT = (14, 20, 36)
HAIR_MAIN = (226, 86, 46)
HAIR_HI = (255, 138, 76)
SKIN = (242, 198, 168)
SKIN_SHADE = (206, 152, 122)
JACKET = (42, 82, 136)
JACKET_HI = (74, 124, 186)
TANK = (26, 32, 46)
CYBER_GOLD = (245, 188, 56)
CYBER_HI = (255, 232, 132)
PANTS = (96, 108, 72)
PANTS_SHADE = (66, 76, 48)
BOOT = (34, 40, 52)


MOVES = [
    {"id": "arm_flap",        "label": "ARM FLAP / FLY",     "accent": (0, 229, 255),   "muscle": "Shoulders · Upper Back"},
    {"id": "lat_pull",        "label": "LAT PULL-DOWN",      "accent": (34, 229, 139),  "muscle": "Lats · Upper Back · Biceps"},
    {"id": "arms_overhead",   "label": "ARMS OVERHEAD",      "accent": (0, 229, 255),   "muscle": "Shoulders · Core"},
    {"id": "squat",           "label": "SQUAT HOLD",         "accent": (255, 184, 0),   "muscle": "Quads · Glutes"},
    {"id": "jump",            "label": "PLYO JUMP",          "accent": (0, 229, 255),   "muscle": "Legs · Calves · Cardio"},
    {"id": "lean",            "label": "TORSO LEAN L / R",   "accent": (255, 42, 109),  "muscle": "Obliques · Balance"},
    {"id": "jab",             "label": "STRAIGHT JAB",       "accent": (255, 42, 109),  "muscle": "Chest · Arms · Cardio"},
    {"id": "cross_punch",     "label": "CROSS-PUNCH TWIST",  "accent": (255, 184, 0),   "muscle": "Core Rotation · Shoulders"},
    {"id": "uppercut",        "label": "UPPERCUT",           "accent": (255, 106, 0),   "muscle": "Biceps · Delts · Core"},
    {"id": "kick",            "label": "HIGH KICK",          "accent": (255, 42, 109),  "muscle": "Hip Flexors · Glutes"},
    {"id": "guard",           "label": "GUARD SHIELD",       "accent": (0, 229, 255),   "muscle": "Arms · Core Brace"},
    {"id": "superman_thrust", "label": "SUPERMAN THRUST",    "accent": (255, 106, 0),   "muscle": "Chest · Shoulders · Core"},
    {"id": "high_knee",       "label": "HIGH KNEES",         "accent": (34, 229, 139),  "muscle": "Hip Flexors · Cardio"},
    {"id": "aum_breath",      "label": "AUM HARMONIC BREATH","accent": (34, 229, 139),  "muscle": "Vagal Calm · Heart Rate"},
]


def load_bg_watermark(accent):
    base = Image.new("RGBA", (SIZE, SIZE), (*BG_TOP, 255))
    d = ImageDraw.Draw(base)
    # Subtle vertical gradient
    for y in range(SIZE):
        k = y / (SIZE - 1)
        r = int(BG_TOP[0] * (1 - k) + BG_BOT[0] * k)
        g = int(BG_TOP[1] * (1 - k) + BG_BOT[1] * k)
        b = int(BG_TOP[2] * (1 - k) + BG_BOT[2] * k)
        d.line([(0, y), (SIZE, y)], fill=(r, g, b, 255))

    # Faint moody Arcane Nova hologram watermark in top background for brand continuity
    if PORTRAIT_PATH.exists():
        p = Image.open(PORTRAIT_PATH).convert("RGBA").resize((SIZE, SIZE), Image.Resampling.LANCZOS)
        # Tint heavily into dark cyan/accent holographic silhouette
        p = p.filter(ImageFilter.GaussianBlur(radius=1.5))
        r_ch, g_ch, b_ch, _ = p.split()
        lum = p.convert("L")
        tint = Image.new("RGBA", (SIZE, SIZE), (*accent, 0))
        alpha_mask = lum.point(lambda v: int(v * 0.14))
        tint.putalpha(alpha_mask)
        base = Image.alpha_composite(base, tint)

    # Perspective holographic dojo floor ring & grid lines
    ov = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    for gx in range(20, SIZE, 28):
        od.line([(gx, 0), (gx, SIZE)], fill=(*accent, 14), width=1)
    for gy in range(20, SIZE, 28):
        od.line([(0, gy), (SIZE, gy)], fill=(*accent, 14), width=1)
    # Glowing floor ellipse under Nova's feet
    od.ellipse([44, 192, 196, 222], fill=(*accent, 22), outline=(*accent, 115), width=2)
    od.ellipse([66, 198, 174, 216], outline=(*accent, 65), width=1)
    # Crisp corner brackets
    bl = 14
    for x0, y0, dx, dy in [(8, 8, 1, 1), (SIZE - 9, 8, -1, 1), (8, SIZE - 9, 1, -1), (SIZE - 9, SIZE - 9, -1, -1)]:
        od.line([(x0, y0), (x0 + dx * bl, y0)], fill=(*accent, 145), width=2)
        od.line([(x0, y0), (x0, y0 + dy * bl)], fill=(*accent, 145), width=2)

    return Image.alpha_composite(base, ov)


def pt(x, y):
    return (float(x), float(y))


def lerp(a, b, k):
    return a + (b - a) * k


def lerp_pt(p1, p2, k):
    return (lerp(p1[0], p2[0], k), lerp(p1[1], p2[1], k))


def limb_seg(draw, p1, p2, width, fill, outline=None):
    draw.line([p1, p2], fill=fill, width=width, joint="curve")
    r = width / 2.0
    for px, py in (p1, p2):
        draw.ellipse([px - r, py - r, px + r, py + r], fill=fill)
    if outline:
        draw.line([p1, p2], fill=outline, width=max(1, width // 5))


def draw_chevron_arrow(draw, x, y, dx, dy, color, scale=8):
    ang = math.atan2(dy, dx)
    ca, sa = math.cos(ang), math.sin(ang)
    p0 = (x + ca * scale, y + sa * scale)
    p1 = (x - ca * scale * 0.6 - sa * scale * 0.75, y - sa * scale * 0.6 + ca * scale * 0.75)
    p2 = (x - ca * scale * 0.6 + sa * scale * 0.75, y - sa * scale * 0.6 - ca * scale * 0.75)
    draw.line([p1, p0, p2], fill=color, width=3)


def pose_for_move(move_id: str, phase: float):
    """
    Return exact athletic joint coordinates for Nova at cycle phase in [0, 1).
    Viewer faces Nova directly:
      - Nova's RIGHT arm (golden cybernetic!) is on viewer's LEFT (x < cx).
      - Nova's LEFT arm (denim/skin) is on viewer's RIGHT (x > cx).
    """
    # Smooth ping-pong wave 0 -> 1 -> 0 with slight hold at peak
    s = 0.5 - 0.5 * math.cos(2.0 * math.pi * phase)
    s_peak = min(1.0, s * 1.18)
    s_bi = math.sin(2.0 * math.pi * phase)  # -1 -> +1 -> -1

    cx = 120.0
    foot_y = 204.0

    # Neutral standing athletic pose
    hip_y = 132.0
    sh_y = 86.0
    head_y = 62.0
    torso_dx = 0.0
    hip_dx = 0.0
    sh_w = 22.0
    hip_w = 14.0

    # Default arm angles (radians from straight down: +outward)
    # R arm (viewer left, cyber gold), L arm (viewer right)
    r_sh = pt(cx - sh_w, sh_y)
    l_sh = pt(cx + sh_w, sh_y)
    r_el = pt(cx - sh_w - 8, sh_y + 24)
    l_el = pt(cx + sh_w + 8, sh_y + 24)
    r_wr = pt(cx - sh_w - 10, sh_y + 48)
    l_wr = pt(cx + sh_w + 10, sh_y + 48)

    r_hip = pt(cx - hip_w, hip_y)
    l_hip = pt(cx + hip_w, hip_y)
    r_kn = pt(cx - hip_w - 3, 168.0)
    l_kn = pt(cx + hip_w + 3, 168.0)
    r_an = pt(cx - hip_w - 5, foot_y)
    l_an = pt(cx + hip_w + 5, foot_y)

    head = pt(cx, head_y)
    fx = []  # motion cues / arcs / rings

    if move_id == "arm_flap":
        # Arms sweep smoothly down <-> wide T-pose (reverse fly)
        ang = lerp(0.18, math.pi / 2.0 + 0.05, s_peak)
        u_len, f_len = 26.0, 26.0
        r_el = pt(r_sh[0] - math.sin(ang) * u_len, r_sh[1] + math.cos(ang) * u_len)
        r_wr = pt(r_el[0] - math.sin(ang) * f_len, r_el[1] + math.cos(ang) * f_len)
        l_el = pt(l_sh[0] + math.sin(ang) * u_len, l_sh[1] + math.cos(ang) * u_len)
        l_wr = pt(l_el[0] + math.sin(ang) * f_len, l_el[1] + math.cos(ang) * f_len)
        fx.append(("arc_sides", s_peak))

    elif move_id == "lat_pull":
        # Overhead reach -> wide W-pull squeeze down to ribs!
        pull = s_peak
        r_el = lerp_pt(pt(cx - 28, 60), pt(cx - 56, 98), pull)
        r_wr = lerp_pt(pt(cx - 24, 34), pt(cx - 60, 68), pull)
        l_el = lerp_pt(pt(cx + 28, 60), pt(cx + 56, 98), pull)
        l_wr = lerp_pt(pt(cx + 24, 34), pt(cx + 60, 68), pull)
        fx.append(("pull_down", pull))

    elif move_id == "arms_overhead":
        ang = lerp(0.22, math.pi - 0.12, s_peak)
        u_len, f_len = 26.0, 25.0
        r_el = pt(r_sh[0] - math.sin(ang) * u_len, r_sh[1] + math.cos(ang) * u_len)
        r_wr = pt(r_el[0] - math.sin(ang - 0.1) * f_len, r_el[1] + math.cos(ang - 0.1) * f_len)
        l_el = pt(l_sh[0] + math.sin(ang) * u_len, l_sh[1] + math.cos(ang) * u_len)
        l_wr = pt(l_el[0] + math.sin(ang - 0.1) * f_len, l_el[1] + math.cos(ang - 0.1) * f_len)
        fx.append(("up_arrows", s_peak))

    elif move_id == "squat":
        drop = 34.0 * s_peak
        hip_y += drop
        sh_y += drop * 0.92
        head_y += drop * 0.88
        head = pt(cx, head_y)
        r_sh = pt(cx - sh_w, sh_y)
        l_sh = pt(cx + sh_w, sh_y)
        r_hip = pt(cx - hip_w - 4 * s_peak, hip_y)
        l_hip = pt(cx + hip_w + 4 * s_peak, hip_y)
        r_kn = pt(cx - hip_w - 18 * s_peak - 3, 168.0 + 4 * s_peak)
        l_kn = pt(cx + hip_w + 18 * s_peak + 3, 168.0 + 4 * s_peak)
        r_an = pt(cx - hip_w - 12 * s_peak - 5, foot_y)
        l_an = pt(cx + hip_w + 12 * s_peak + 5, foot_y)
        # Arms counterbalance forward slightly
        r_el = pt(r_sh[0] - 8, r_sh[1] + 18)
        r_wr = pt(r_sh[0] - 2, r_sh[1] + 24)
        l_el = pt(l_sh[0] + 8, l_sh[1] + 18)
        l_wr = pt(l_sh[0] + 2, l_sh[1] + 24)
        fx.append(("down_arrows", s_peak))

    elif move_id == "jump":
        # Crouch prep (0..0.22) -> airborne peak (0.22..0.78) -> land
        if phase < 0.22:
            c = math.sin(phase / 0.22 * math.pi)
            dy = 14.0 * c
            air = 0.0
        elif phase < 0.78:
            a = math.sin((phase - 0.22) / 0.56 * math.pi)
            dy = -34.0 * a
            air = a
        else:
            dy = 0.0
            air = 0.0
        head = pt(cx, head_y + dy)
        r_sh = pt(cx - sh_w, sh_y + dy)
        l_sh = pt(cx + sh_w, sh_y + dy)
        r_hip = pt(cx - hip_w, hip_y + dy)
        l_hip = pt(cx + hip_w, hip_y + dy)
        r_kn = pt(cx - hip_w - 6, 168.0 + dy * 1.15 - 8 * air)
        l_kn = pt(cx + hip_w + 6, 168.0 + dy * 1.15 - 8 * air)
        r_an = pt(cx - hip_w - 5, min(foot_y, foot_y + dy * 1.15))
        l_an = pt(cx + hip_w + 5, min(foot_y, foot_y + dy * 1.15))
        r_el = pt(r_sh[0] - 14 - 10 * air, r_sh[1] + 12 - 22 * air)
        r_wr = pt(r_el[0] - 8, r_el[1] - 16 * air + 14 * (1 - air))
        l_el = pt(l_sh[0] + 14 + 10 * air, l_sh[1] + 12 - 22 * air)
        l_wr = pt(l_el[0] + 8, l_el[1] - 16 * air + 14 * (1 - air))
        fx.append(("jump_arrows", air))

    elif move_id == "lean":
        # Continuous torso lean: left -> center -> right -> center
        lean = s_bi * 28.0
        head = pt(cx + lean * 1.15, head_y + abs(s_bi) * 5.0)
        r_sh = pt(cx - sh_w + lean * 0.85, sh_y + (s_bi * 5.0))
        l_sh = pt(cx + sh_w + lean * 0.85, sh_y - (s_bi * 5.0))
        r_hip = pt(cx - hip_w + lean * 0.15, hip_y)
        l_hip = pt(cx + hip_w + lean * 0.15, hip_y)
        # Surf/hoverboard balance arms out!
        r_el = pt(r_sh[0] - 24, r_sh[1] + 8 + s_bi * 6)
        r_wr = pt(r_el[0] - 20, r_el[1] + 4 + s_bi * 6)
        l_el = pt(l_sh[0] + 24, l_sh[1] + 8 - s_bi * 6)
        l_wr = pt(l_el[0] + 20, l_el[1] + 4 - s_bi * 6)
        fx.append(("lean_arrows", s_bi))

    elif move_id == "jab":
        # Alternating sharp punches left & right!
        r_ext = max(0.0, math.sin(2.0 * math.pi * phase))
        l_ext = max(0.0, -math.sin(2.0 * math.pi * phase))
        r_el = lerp_pt(pt(cx - 30, 102), pt(cx - 54, 88), r_ext)
        r_wr = lerp_pt(pt(cx - 18, 88), pt(cx - 82, 84), r_ext)
        l_el = lerp_pt(pt(cx + 30, 102), pt(cx + 54, 88), l_ext)
        l_wr = lerp_pt(pt(cx + 18, 88), pt(cx + 82, 84), l_ext)
        fx.append(("punch_burst", (r_wr if r_ext > l_ext else l_wr, max(r_ext, l_ext))))

    elif move_id == "cross_punch":
        # Torso twist + arm crossing past opposite shoulder
        r_ext = max(0.0, math.sin(2.0 * math.pi * phase))
        l_ext = max(0.0, -math.sin(2.0 * math.pi * phase))
        twist = (r_ext - l_ext) * 8.0
        r_sh = pt(cx - sh_w + twist * 0.7, sh_y)
        l_sh = pt(cx + sh_w + twist * 0.7, sh_y)
        r_el = lerp_pt(pt(cx - 28, 104), pt(cx + 8, 92), r_ext)
        r_wr = lerp_pt(pt(cx - 16, 86), pt(cx + 46, 82), r_ext)
        l_el = lerp_pt(pt(cx + 28, 104), pt(cx - 8, 92), l_ext)
        l_wr = lerp_pt(pt(cx + 16, 86), pt(cx - 46, 82), l_ext)
        fx.append(("cross_arc", (r_ext, l_ext)))

    elif move_id == "uppercut":
        # Bent-elbow explosive upward drive above head/chin
        r_ext = max(0.0, math.sin(2.0 * math.pi * phase))
        l_ext = max(0.0, -math.sin(2.0 * math.pi * phase))
        r_el = lerp_pt(pt(cx - 26, 114), pt(cx - 26, 98), r_ext)
        r_wr = lerp_pt(pt(cx - 20, 118), pt(cx - 14, 48), r_ext)
        l_el = lerp_pt(pt(cx + 26, 114), pt(cx + 26, 98), l_ext)
        l_wr = lerp_pt(pt(cx + 20, 118), pt(cx + 14, 48), l_ext)
        fx.append(("uppercut_arc", (r_ext, l_ext)))

    elif move_id == "kick":
        # Alternating high kicks (ankle lifted >40% leg height)
        r_k = max(0.0, math.sin(2.0 * math.pi * phase))
        l_k = max(0.0, -math.sin(2.0 * math.pi * phase))
        r_kn = lerp_pt(r_kn, pt(cx - 32, 134), r_k)
        r_an = lerp_pt(r_an, pt(cx - 56, 128), r_k)
        l_kn = lerp_pt(l_kn, pt(cx + 32, 134), l_k)
        l_an = lerp_pt(l_an, pt(cx + 56, 128), l_k)
        # Fighter guard arms up while kicking
        r_el = pt(cx - 28, 102)
        r_wr = pt(cx - 14, 82)
        l_el = pt(cx + 28, 102)
        l_wr = pt(cx + 14, 82)
        fx.append(("kick_burst", (r_an if r_k > l_k else l_an, max(r_k, l_k))))

    elif move_id == "guard":
        # Both wrists pulled tight in front of face with glowing hexagonal shield
        g = s_peak
        r_el = lerp_pt(pt(cx - 30, 110), pt(cx - 20, 102), g)
        r_wr = lerp_pt(pt(cx - 32, 132), pt(cx - 10, 68), g)
        l_el = lerp_pt(pt(cx + 30, 110), pt(cx + 20, 102), g)
        l_wr = lerp_pt(pt(cx + 32, 132), pt(cx + 10, 68), g)
        fx.append(("guard_shield", g))

    elif move_id == "superman_thrust":
        # Standing Superman double-arm thrust forward/upward!
        p = s_peak
        r_el = lerp_pt(pt(cx - 34, 104), pt(cx - 26, 86), p)
        r_wr = lerp_pt(pt(cx - 24, 96), pt(cx - 16, 68), p)
        l_el = lerp_pt(pt(cx + 34, 104), pt(cx + 26, 86), p)
        l_wr = lerp_pt(pt(cx + 24, 96), pt(cx + 16, 68), p)
        fx.append(("thrust_rings", p))

    elif move_id == "high_knee":
        # Alternating high knee drive up to hip height + pumping arms!
        r_k = max(0.0, math.sin(2.0 * math.pi * phase))
        l_k = max(0.0, -math.sin(2.0 * math.pi * phase))
        r_kn = lerp_pt(r_kn, pt(cx - 20, 132), r_k)
        r_an = lerp_pt(r_an, pt(cx - 18, 166), r_k)
        l_kn = lerp_pt(l_kn, pt(cx + 20, 132), l_k)
        l_an = lerp_pt(l_an, pt(cx + 18, 166), l_k)
        r_el = pt(cx - 30, 106 - l_k * 10)
        r_wr = pt(cx - 22, 92 - l_k * 18)
        l_el = pt(cx + 30, 106 - r_k * 10)
        l_wr = pt(cx + 22, 92 - r_k * 18)
        fx.append(("knee_arrows", (r_k, l_k)))

    elif move_id == "aum_breath":
        # Calm upright meditative stance with gentle expanding chest/resonance aura
        b = s
        r_el = pt(cx - 32 - 4 * b, 108)
        r_wr = pt(cx - 20 - 8 * b, 124 - 6 * b)
        l_el = pt(cx + 32 + 4 * b, 108)
        l_wr = pt(cx + 20 + 8 * b, 124 - 6 * b)
        fx.append(("aum_rings", b))

    return {
        "head": head,
        "r_sh": r_sh, "l_sh": l_sh,
        "r_el": r_el, "l_el": l_el,
        "r_wr": r_wr, "l_wr": l_wr,
        "r_hip": r_hip, "l_hip": l_hip,
        "r_kn": r_kn, "l_kn": l_kn,
        "r_an": r_an, "l_an": l_an,
        "fx": fx,
        "phase": phase,
    }


def draw_nova_frame(bg: Image.Image, pose: dict, accent: tuple) -> Image.Image:
    ov = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)

    # --- Back FX (AUM rings / glow) ---
    for kind, val in pose["fx"]:
        if kind == "aum_rings":
            cx, cy = pose["head"][0], 106
            for i in range(3):
                rad = 26 + i * 20 + val * 18
                a = int(max(20, (1.0 - i * 0.25) * (95 + val * 110)))
                d.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], outline=(*accent, a), width=2)
        elif kind == "thrust_rings":
            if val > 0.15:
                cx, cy = 120, 74
                for i in range(2):
                    rad = 18 + i * 16 + val * 22
                    a = int(val * (185 - i * 65))
                    d.ellipse([cx - rad, cy - rad * 0.65, cx + rad, cy + rad * 0.65], outline=(*accent, a), width=2)

    # --- Ponytail (behind head, flowing with motion) ---
    hx, hy = pose["head"]
    sway = math.sin(pose["phase"] * 2.0 * math.pi) * 5.0
    pony = [
        (hx + 7, hy - 8),
        (hx + 24, hy - 12 + sway * 0.5),
        (hx + 34, hy + 2 + sway),
        (hx + 22, hy + 8 + sway * 0.6),
        (hx + 10, hy - 1),
    ]
    d.polygon(pony, fill=(*HAIR_MAIN, 255))
    d.line([(hx + 10, hy - 6), (hx + 26, hy - 6 + sway * 0.5)], fill=(*HAIR_HI, 220), width=2)

    # --- Legs (olive cargo pants + dark combat boots) ---
    limb_seg(d, pose["r_hip"], pose["r_kn"], 13, (*PANTS, 255), (*PANTS_SHADE, 200))
    limb_seg(d, pose["r_kn"], pose["r_an"], 11, (*PANTS, 255), (*PANTS_SHADE, 200))
    limb_seg(d, pose["l_hip"], pose["l_kn"], 13, (*PANTS, 255), (*PANTS_SHADE, 200))
    limb_seg(d, pose["l_kn"], pose["l_an"], 11, (*PANTS, 255), (*PANTS_SHADE, 200))
    # Combat boots
    for an, side in [(pose["r_an"], -1), (pose["l_an"], 1)]:
        d.rounded_rectangle([an[0] - 8, an[1] - 4, an[0] + 8 + side * 3, an[1] + 7], radius=3, fill=(*BOOT, 255), outline=(*accent, 90), width=1)

    # --- Torso (black tank + cropped blue denim jacket lapels) ---
    torso_poly = [pose["r_sh"], pose["l_sh"], pose["l_hip"], pose["r_hip"]]
    d.polygon(torso_poly, fill=(*TANK, 255))
    # Denim jacket sides
    mid_top = lerp_pt(pose["r_sh"], pose["l_sh"], 0.5)
    mid_bot = lerp_pt(pose["r_hip"], pose["l_hip"], 0.5)
    l_lapel_top = lerp_pt(pose["r_sh"], mid_top, 0.55)
    l_lapel_bot = lerp_pt(pose["r_hip"], mid_bot, 0.45)
    r_lapel_top = lerp_pt(pose["l_sh"], mid_top, 0.55)
    r_lapel_bot = lerp_pt(pose["l_hip"], mid_bot, 0.45)
    d.polygon([pose["r_sh"], l_lapel_top, l_lapel_bot, pose["r_hip"]], fill=(*JACKET, 255))
    d.polygon([pose["l_sh"], r_lapel_top, r_lapel_bot, pose["l_hip"]], fill=(*JACKET, 255))
    # Subtle glowing gold core emblem on tank
    em = lerp_pt(mid_top, mid_bot, 0.35)
    d.ellipse([em[0] - 3, em[1] - 3, em[0] + 3, em[1] + 3], fill=(*CYBER_GOLD, 230))
    # Belt
    d.line([pose["r_hip"], pose["l_hip"]], fill=(46, 38, 30, 255), width=5)

    # --- Arms: Viewer-left = Nova's GOLDEN CYBERNETIC RIGHT ARM! Viewer-right = Denim/Skin Left Arm ---
    limb_seg(d, pose["r_sh"], pose["r_el"], 10, (*CYBER_GOLD, 255), (*CYBER_HI, 220))
    limb_seg(d, pose["r_el"], pose["r_wr"], 9, (*CYBER_GOLD, 255), (*CYBER_HI, 230))
    # Glowing cyan energy joint on cybernetic elbow & wrist
    for j in (pose["r_el"], pose["r_wr"]):
        d.ellipse([j[0] - 4, j[1] - 4, j[0] + 4, j[1] + 4], fill=(0, 229, 255, 220))

    limb_seg(d, pose["l_sh"], pose["l_el"], 10, (*JACKET, 255), (*JACKET_HI, 180))
    limb_seg(d, pose["l_el"], pose["l_wr"], 8, (*SKIN, 255), (*SKIN_SHADE, 160))
    d.ellipse([pose["l_wr"][0] - 4, pose["l_wr"][1] - 4, pose["l_wr"][0] + 4, pose["l_wr"][1] + 4], fill=(*SKIN, 255))

    # --- Head & Red Hair (with crisp expressive eyes & eyebrows) ---
    neck = lerp_pt(mid_top, pose["head"], 0.45)
    limb_seg(d, mid_top, neck, 7, (*SKIN_SHADE, 255))
    d.ellipse([hx - 12, hy - 13, hx + 12, hy + 13], fill=(*SKIN, 255))
    # Subtle cheek/chin shadow
    d.arc([hx - 11, hy - 11, hx + 11, hy + 12], start=25, end=155, fill=(*SKIN_SHADE, 180), width=2)
    # Determined eyes & brows
    for ex in (hx - 4.5, hx + 4.5):
        d.ellipse([ex - 2.0, hy - 1.5, ex + 2.0, hy + 1.5], fill=(24, 30, 44, 255))
        d.point((ex - 0.5, hy - 0.5), fill=(255, 255, 255, 255))
    d.line([(hx - 7, hy - 4), (hx - 2, hy - 3)], fill=(155, 52, 26, 255), width=2)
    d.line([(hx + 2, hy - 3), (hx + 7, hy - 4)], fill=(155, 52, 26, 255), width=2)
    # Hair bangs / crown
    d.pieslice([hx - 13, hy - 15, hx + 13, hy + 2], start=180, end=360, fill=(*HAIR_MAIN, 255))
    d.polygon([(hx - 12, hy - 6), (hx - 4, hy - 12), (hx - 8, hy - 1)], fill=(*HAIR_MAIN, 255))
    d.polygon([(hx + 12, hy - 6), (hx + 5, hy - 12), (hx + 9, hy - 1)], fill=(*HAIR_MAIN, 255))
    d.arc([hx - 12, hy - 14, hx + 12, hy + 4], start=200, end=330, fill=(*HAIR_HI, 230), width=2)

    # --- Foreground Motion Arrows & Impact FX ---
    for kind, val in pose["fx"]:
        a_hi = int(120 + 135 * min(1.0, abs(val) if isinstance(val, (int, float)) else 0.8))
        col = (*accent, a_hi)
        if kind == "arc_sides":
            d.arc([34, 48, 114, 152], start=150, end=235, fill=col, width=3)
            d.arc([126, 48, 206, 152], start=305, end=390, fill=col, width=3)
            draw_chevron_arrow(d, 48, 66, -0.5, -1.0, col)
            draw_chevron_arrow(d, 192, 66, 0.5, -1.0, col)
        elif kind == "pull_down":
            draw_chevron_arrow(d, 56, 118, 0, 1, col, 9)
            draw_chevron_arrow(d, 184, 118, 0, 1, col, 9)
            d.line([(56, 62), (56, 112)], fill=(*accent, 140), width=2)
            d.line([(184, 62), (184, 112)], fill=(*accent, 140), width=2)
        elif kind == "up_arrows":
            draw_chevron_arrow(d, 64, 42, 0, -1, col, 9)
            draw_chevron_arrow(d, 176, 42, 0, -1, col, 9)
        elif kind == "down_arrows":
            draw_chevron_arrow(d, 54, 140, 0, 1, col, 9)
            draw_chevron_arrow(d, 186, 140, 0, 1, col, 9)
        elif kind == "jump_arrows":
            draw_chevron_arrow(d, 120, 26, 0, -1, col, 10)
            draw_chevron_arrow(d, 120, 38, 0, -1, (*accent, int(a_hi * 0.65)), 8)
        elif kind == "lean_arrows":
            if val < -0.15:
                draw_chevron_arrow(d, 42, 72, -1, 0, col, 10)
            elif val > 0.15:
                draw_chevron_arrow(d, 198, 72, 1, 0, col, 10)
        elif kind == "punch_burst":
            p_wr, p_v = val
            if p_v > 0.45:
                rad = 8 + p_v * 14
                d.ellipse([p_wr[0] - rad, p_wr[1] - rad, p_wr[0] + rad, p_wr[1] + rad], outline=(*accent, int(p_v * 235)), width=3)
        elif kind == "cross_arc":
            re, le = val
            if re > 0.35:
                draw_chevron_arrow(d, 174, 82, 1, 0, (*accent, int(re * 240)), 9)
            if le > 0.35:
                draw_chevron_arrow(d, 66, 82, -1, 0, (*accent, int(le * 240)), 9)
        elif kind == "uppercut_arc":
            re, le = val
            if re > 0.35:
                draw_chevron_arrow(d, 104, 34, 0, -1, (*accent, int(re * 240)), 9)
            if le > 0.35:
                draw_chevron_arrow(d, 136, 34, 0, -1, (*accent, int(le * 240)), 9)
        elif kind == "kick_burst":
            k_an, kv = val
            if kv > 0.45:
                rad = 8 + kv * 14
                d.ellipse([k_an[0] - rad, k_an[1] - rad, k_an[0] + rad, k_an[1] + rad], outline=(*accent, int(kv * 235)), width=3)
        elif kind == "guard_shield":
            if val > 0.3:
                sa = int(val * 235)
                cx_s, cy_s, rad_s = 120, 82, 34 + val * 6
                hex_pts = [(cx_s + math.cos(math.radians(60 * k - 30)) * rad_s, cy_s + math.sin(math.radians(60 * k - 30)) * rad_s) for k in range(6)]
                d.polygon(hex_pts, outline=(*accent, sa), width=3)
                rad_in = rad_s * 0.72
                hex_in = [(cx_s + math.cos(math.radians(60 * k - 30)) * rad_in, cy_s + math.sin(math.radians(60 * k - 30)) * rad_in) for k in range(6)]
                d.polygon(hex_in, outline=(*accent, int(sa * 0.45)), width=1)
        elif kind == "knee_arrows":
            rk, lk = val
            if rk > 0.35:
                draw_chevron_arrow(d, 80, 126, 0, -1, (*accent, int(rk * 235)), 8)
            if lk > 0.35:
                draw_chevron_arrow(d, 160, 126, 0, -1, (*accent, int(lk * 235)), 8)

    return Image.alpha_composite(bg, ov).convert("RGB")


def pack_arcane_strip_to_gif(strip_path: Path, out_path: Path):
    """Hot-swap path: if a 2x2 painted Arcane keyframe grid exists, slice & pack it cleanly."""
    im = Image.open(strip_path).convert("RGB")
    w, h = im.size
    hw, hh = w // 2, h // 2
    quads = [
        im.crop((0, 0, hw, hh)),
        im.crop((hw, 0, w, hh)),
        im.crop((0, hh, hw, h)),
        im.crop((hw, hh, w, h)),
    ]
    frames = [q.resize((SIZE, SIZE), Image.Resampling.LANCZOS).convert("P", palette=Image.Palette.ADAPTIVE, colors=160) for q in quads]
    frames[0].save(out_path, save_all=True, append_images=frames[1:], duration=320, loop=0, optimize=True)


def build_move_gif(mv: dict) -> dict:
    out_path = OUT_DIR / f"{mv['id']}.gif"
    strip_path = ARCANE_STRIPS_DIR / f"{mv['id']}.png"
    if strip_path.exists():
        pack_arcane_strip_to_gif(strip_path, out_path)
        source = "arcane_keyframe_strip"
    else:
        bg = load_bg_watermark(mv["accent"])
        frames = []
        for i in range(FRAMES):
            pose = pose_for_move(mv["id"], i / FRAMES)
            rgb = draw_nova_frame(bg, pose, mv["accent"])
            frames.append(rgb.convert("P", palette=Image.Palette.ADAPTIVE, colors=128))
        frames[0].save(
            out_path,
            save_all=True,
            append_images=frames[1:],
            duration=DURATION_MS,
            loop=0,
            optimize=True,
        )
        source = "nova_hologram_rig"

    size_kb = round(out_path.stat().st_size / 1024, 1)
    print(f"[OK] {mv['id']}.gif ({size_kb} KB) [{source}]")
    return {
        "id": mv["id"],
        "label": mv["label"],
        "muscle": mv["muscle"],
        "file": f"assets/coach/moves/{mv['id']}.gif",
        "size_kb": size_kb,
        "source": source,
    }


def main():
    manifest = [build_move_gif(mv) for mv in MOVES]
    mp = OUT_DIR / "manifest.json"
    mp.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    total_kb = round(sum(m["size_kb"] for m in manifest), 1)
    print(f"Generated {len(manifest)} Nova coach motion GIFs ({total_kb} KB total) -> {mp}")


if __name__ == "__main__":
    main()
