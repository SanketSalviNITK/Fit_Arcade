"""
Build upgraded 16-bit pixel-art assets for Cyber-Train Crawl:
  1. assets/sprites/train/train_car_seamless.png (512x168, 2x crisp pixel-art from 256x84)
     - 100% seamlessly tileable cyberpunk metro coach with an articulated accordion
       coupling bellows right at the periodic seam (x=0 / x=256), riveted armored roof
       deck with vents & hazard stripe, glowing neon passenger windows with silhouettes,
       and an automatic sliding door. Zero stitched half-windows or cut noses!
  2. assets/sprites/train/nova_superman_pushup.png (512x128, 4 frames of 128x128)
     - Reference-locked 16-bit Superman Push-Up strip composited directly from Nova's
       approved canonical sprites (plank_pushup, flatten_train, jab, arms_overhead):
         Frame 0: Explosive push-off launch from roof
         Frame 1: Mid-air Superman flying pose (both arms stretched straight forward,
                  legs stretched straight back, slight superhero arch)
         Frame 2: Mid-air Superman flying hover (wind ripple / hair & boot float)
         Frame 3: Landing brace back onto the train roof
"""
import math
import os
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def build_seamless_train():
    """Draw a 256x84 16-bit pixel-art cyber-train coach and upscale 2x nearest -> 512x168."""
    W, H = 256, 84
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    px = img.load()
    draw = ImageDraw.Draw(img)

    # Palette matched to train_bg_tunnel.png & Nova's 16-bit cyber aesthetic
    OUTLINE     = (10, 11, 18, 255)
    STEEL_DARK  = (24, 27, 42, 255)
    STEEL_MID   = (42, 47, 70, 255)
    STEEL_LIGHT = (68, 76, 108, 255)
    STEEL_SPEC  = (108, 120, 158, 255)
    BELLOWS_DK  = (14, 15, 24, 255)
    BELLOWS_MD  = (30, 32, 46, 255)
    AMBER_DK    = (176, 112, 14, 255)
    AMBER_BR    = (255, 188, 28, 255)
    PURPLE_DK   = (66, 26, 98, 255)
    PURPLE_MD   = (114, 42, 156, 255)
    CYAN_GLOW   = (0, 229, 255, 255)
    PINK_GLOW   = (255, 48, 132, 255)
    WIN_BG_DK   = (28, 16, 52, 255)
    WIN_BG_MD   = (76, 28, 108, 255)
    WIN_BG_LT   = (156, 56, 174, 255)
    WIN_CYAN    = (46, 176, 210, 255)
    SILHOUETTE  = (18, 12, 34, 255)

    # Car body spans x = 8..247; accordion coupling bellows spans x = 0..7 and x = 248..255
    # so tiling seamlessly joins two full metro coaches via a 16px articulated rubber joint!

    # 1. Articulated coupling bellows at periodic seam (x=0..8 and x=247..255)
    for x in list(range(0, 9)) + list(range(247, 256)):
        rib = (x % 3 == 0)
        col = BELLOWS_MD if rib else BELLOWS_DK
        draw.line([(x, 12), (x, H - 1)], fill=col)
    # Recessed roof walkway bridge across coupling (so Nova never walks over empty air!)
    draw.rectangle([0, 7, 255, 13], fill=STEEL_DARK)
    draw.line([(0, 7), (255, 7)], fill=OUTLINE)
    draw.line([(0, 8), (255, 8)], fill=STEEL_SPEC)
    draw.line([(0, 9), (255, 9)], fill=STEEL_LIGHT)
    # Coupling hazard bars on bellows
    for x in [2, 5, 250, 253]:
        draw.line([(x, 15), (x, H - 4)], fill=OUTLINE)

    # 2. Main Armored Coach Shell (x = 8..247)
    # Upper sloped roof crown (y = 3..14)
    draw.rectangle([10, 4, 245, 14], fill=STEEL_MID)
    draw.line([(10, 3), (245, 3)], fill=OUTLINE)
    draw.line([(10, 4), (245, 4)], fill=STEEL_SPEC)
    draw.line([(10, 5), (245, 5)], fill=STEEL_LIGHT)
    # Beveled car end corners meeting the bellows cleanly
    draw.polygon([(8, 14), (10, 4), (10, 14)], fill=STEEL_DARK)
    draw.polygon([(247, 14), (245, 4), (245, 14)], fill=STEEL_DARK)
    draw.line([(8, 14), (10, 4)], fill=OUTLINE)
    draw.line([(247, 14), (245, 4)], fill=OUTLINE)

    # Roof HVAC unit + armored vents (raised slightly at y=1..5)
    for vx0, vx1 in [(36, 86), (168, 218)]:
        draw.rectangle([vx0, 1, vx1, 6], fill=STEEL_DARK, outline=OUTLINE)
        draw.line([(vx0 + 1, 2), (vx1 - 1, 2)], fill=STEEL_LIGHT)
        for gx in range(vx0 + 5, vx1 - 4, 5):
            draw.line([(gx, 3), (gx, 5)], fill=OUTLINE)
            draw.line([(gx + 1, 3), (gx + 1, 5)], fill=STEEL_MID)

    # Cyan & amber roof clearance LEDs
    for lx, col in [(16, CYAN_GLOW), (126, AMBER_BR), (236, CYAN_GLOW)]:
        draw.rectangle([lx, 6, lx + 4, 7], fill=col)

    # Coach vertical side body (y = 14..H-1)
    draw.rectangle([8, 14, 247, H - 1], fill=STEEL_MID)
    draw.line([(8, 14), (8, H - 1)], fill=OUTLINE)
    draw.line([(247, 14), (247, H - 1)], fill=OUTLINE)
    draw.line([(9, 14), (9, H - 1)], fill=STEEL_LIGHT)
    draw.line([(246, 14), (246, H - 1)], fill=STEEL_DARK)

    # Upper roof drip rail + continuous amber/gold safety stripe
    draw.line([(8, 14), (247, 14)], fill=OUTLINE)
    draw.rectangle([9, 15, 246, 18], fill=STEEL_DARK)
    draw.line([(9, 19), (246, 19)], fill=OUTLINE)
    draw.rectangle([9, 20, 246, 22], fill=AMBER_BR)
    draw.line([(9, 22), (246, 22)], fill=AMBER_DK)
    draw.line([(9, 23), (246, 23)], fill=OUTLINE)

    # Lower purple cyber-transit livery stripe + riveted panel skirt
    draw.rectangle([9, 64, 246, 72], fill=PURPLE_MD)
    draw.line([(9, 64), (246, 64)], fill=OUTLINE)
    draw.line([(9, 65), (246, 65)], fill=(154, 68, 204, 255))
    draw.line([(9, 71), (246, 71)], fill=PURPLE_DK)
    draw.line([(9, 72), (246, 72)], fill=OUTLINE)
    draw.rectangle([9, 73, 246, H - 1], fill=STEEL_DARK)
    # Lower structural panel joints & rivets
    for px_line in [18, 66, 114, 158, 206, 238]:
        draw.line([(px_line, 65), (px_line, H - 1)], fill=OUTLINE)
        draw.point((px_line + 2, 76), fill=STEEL_LIGHT)
        draw.point((px_line + 2, 80), fill=STEEL_LIGHT)

    # 3. Glowing Neon Passenger Windows (3 large panoramic windows)
    def draw_window(x0, y0, x1, y1, tint_cyan=False, silhouettes=()):
        # Outer metallic frame
        draw.rectangle([x0 - 2, y0 - 2, x1 + 2, y1 + 2], fill=STEEL_DARK, outline=OUTLINE)
        draw.rectangle([x0 - 1, y0 - 1, x1 + 1, y1 + 1], outline=STEEL_LIGHT)
        # Interior vertical gradient
        for y in range(y0, y1 + 1):
            t = (y - y0) / max(1, (y1 - y0))
            if tint_cyan:
                col = WIN_CYAN if t < 0.25 else (WIN_BG_MD if t < 0.65 else WIN_BG_DK)
            else:
                col = WIN_BG_LT if t < 0.28 else (WIN_BG_MD if t < 0.65 else WIN_BG_DK)
            draw.line([(x0, y), (x1, y)], fill=col)
        # Overhead cabin neon light bar inside window
        bar_col = CYAN_GLOW if tint_cyan else PINK_GLOW
        draw.line([(x0 + 3, y0 + 2), (x1 - 3, y0 + 2)], fill=bar_col)
        # Interior hand-straps / vertical pole
        mid_x = (x0 + x1) // 2
        draw.line([(mid_x, y0 + 3), (mid_x, y1)], fill=(38, 20, 62, 255))
        # Passenger silhouettes
        for sx in silhouettes:
            # Head
            draw.rectangle([sx - 2, y1 - 15, sx + 2, y1 - 11], fill=SILHOUETTE)
            # Shoulders / torso
            draw.rectangle([sx - 4, y1 - 10, sx + 4, y1], fill=SILHOUETTE)
        # Crisp 16-bit diagonal glass specular sheen
        for d in range(0, 14):
            gx = x0 + 5 + d
            gy = y1 - 3 - d
            if x0 <= gx <= x1 and y0 <= gy <= y1:
                px[gx, gy] = (210, 238, 255, 190)
                if gx + 3 <= x1:
                    px[gx + 3, gy] = (175, 220, 255, 110)

    draw_window(18, 28, 66, 58, tint_cyan=False, silhouettes=(30, 52))
    draw_window(74, 28, 122, 58, tint_cyan=True,  silhouettes=(90, 110))
    draw_window(182, 28, 232, 58, tint_cyan=False, silhouettes=(198, 218))

    # 4. Sliding Automatic Cyber-Metro Door (x = 132..172)
    dx0, dx1 = 132, 172
    draw.rectangle([dx0, 24, dx1, 78], fill=STEEL_DARK, outline=OUTLINE)
    draw.rectangle([dx0 + 2, 25, dx1 - 2, 77], fill=STEEL_MID)
    # Center door seam
    dmid = (dx0 + dx1) // 2
    draw.line([(dmid, 25), (dmid, 77)], fill=OUTLINE)
    draw.line([(dmid + 1, 25), (dmid + 1, 77)], fill=STEEL_LIGHT)
    # Twin tall door windows
    draw_window(dx0 + 5, 30, dmid - 4, 56, tint_cyan=True, silhouettes=())
    draw_window(dmid + 5, 30, dx1 - 5, 56, tint_cyan=False, silhouettes=())
    # Glowing cyan door status LED bar overhead
    draw.rectangle([dx0 + 8, 26, dx1 - 8, 27], fill=CYAN_GLOW)
    # Digital coach sign above center window
    draw.rectangle([82, 15, 114, 18], fill=(12, 10, 20, 255))
    for rx in range(85, 112, 3):
        draw.point((rx, 16), fill=AMBER_BR)
        draw.point((rx + 1, 17), fill=AMBER_BR)

    # Small neon exit/route badge beside door
    draw.rectangle([237, 32, 243, 48], fill=(22, 10, 30, 255), outline=OUTLINE)
    for ry in range(34, 47, 3):
        draw.line([(239, ry), (241, ry)], fill=PINK_GLOW)

    # Subtle steel panel dither/wear along roof & wall
    for y in range(10, 14):
        for x in range(12, 244, 16):
            draw.point((x, y), fill=STEEL_DARK)

    # Upscale crisp 2x nearest-neighbor -> 512x168
    out = img.resize((W * 2, H * 2), Image.Resampling.NEAREST)
    out_path = os.path.join(ROOT, "assets", "sprites", "train", "train_car_seamless.png")
    out.save(out_path)
    print("Saved seamless 16-bit cyber-train:", out_path, out.size)


def build_superman_pushup():
    """
    Build a 4-frame (512x128) 16-bit Superman Push-Up strip of Nova using her
    exact canonical pixels (zero character/palette drift):
      Frame 0: Explosive push-off launch (from plank_pushup[1])
      Frame 1: Mid-air Superman Flying (horizontal body from plank_pushup[0] with
               downward forearms cleanly removed + straight extended gold cybernetic arm
               from jab[2] + far-side extended gloved arm anchored directly at shoulder!)
      Frame 2: Mid-air Superman Hover (subtle superhero flight arch & boot lift)
      Frame 3: Landing Catch Brace (from plank_pushup[0], ready to touch down)
    """
    hero_dir = os.path.join(ROOT, "assets", "sprites", "hero")
    plank = Image.open(os.path.join(hero_dir, "plank_pushup.png")).convert("RGBA")
    jab   = Image.open(os.path.join(hero_dir, "jab.png")).convert("RGBA")

    f_plank_low  = plank.crop((0, 0, 128, 128))
    f_plank_high = plank.crop((128, 0, 256, 128))
    f_jab2       = jab.crop((256, 0, 384, 128))

    # Extract Nova's exact horizontal extended gold cybernetic arm from jab[2]
    # In jab[2], shoulder joint starts at x=62, extended fist ends at x=116, y=45..64
    jab_arr = np.array(f_jab2)
    arm_mask = np.zeros((128, 128), dtype=bool)
    for y in range(45, 65):
        for x in range(64, 120):
            r, g, b, a = [int(v) for v in jab_arr[y, x]]
            if a < 40:
                continue
            # Exclude blue jacket / black shirt underneath the shoulder (x < 74)
            if x < 74 and (b > r + 10 or (r < 38 and g < 45 and b < 60 and y > 56)):
                continue
            # Exclude orange hair pixels near top-left (y < 48 and x < 74)
            if y < 49 and x < 74 and r > 180 and g < 110:
                continue
            arm_mask[y, x] = True

    ays, axs = np.where(arm_mask)
    ay0, ay1, ax0, ax1 = int(ays.min()), int(ays.max()) + 1, int(axs.min()), int(axs.max()) + 1
    gold_arm_arr = np.zeros((ay1 - ay0, ax1 - ax0, 4), dtype=np.uint8)
    gold_arm_arr[arm_mask[ay0:ay1, ax0:ax1]] = jab_arr[ay0:ay1, ax0:ax1][arm_mask[ay0:ay1, ax0:ax1]]
    gold_arm = Image.fromarray(gold_arm_arr, mode="RGBA")

    # Build matching extended far-side gloved left arm (receded behind front gold arm)
    far_arr = gold_arm_arr.copy()
    h_a, w_a = far_arr.shape[:2]
    for y in range(h_a):
        for x in range(w_a):
            r, g, b, a = [int(v) for v in far_arr[y, x]]
            if a < 40:
                continue
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            if lum < 52:
                continue
            if x < w_a * 0.42:
                far_arr[y, x, :3] = [int(lum * 0.16), int(lum * 0.38), int(lum * 0.72)]
            elif x < w_a * 0.74:
                far_arr[y, x, :3] = [min(255, int(lum * 1.04)), int(lum * 0.70), int(lum * 0.54)]
            else:
                far_arr[y, x, :3] = [int(lum * 0.34), int(lum * 0.30), int(lum * 0.42)]
    far_arm = Image.fromarray(far_arr, mode="RGBA")

    def make_superman_frame(shift_y=0, arch_deg=-4.0, extend_dx=0):
        """Composite Nova in a crisp horizontal Superman flying pose from plank_pushup[0]."""
        b_arr = np.array(f_plank_low).copy()

        # Cleanly erase ONLY the downward-pointing forearms & hands resting on the floor
        b_arr[102:128, 74:126, 3] = 0
        b_arr[98:103, 76:98, 3] = 0

        body_clean = Image.fromarray(b_arr, mode="RGBA")
        # Shift body left by -18px so outstretched arms fit generously inside 128px width
        canvas = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
        body_placed = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
        body_placed.paste(body_clean, (-18, -14 + shift_y))

        # Layer 1 (back): Far-side gloved left arm extending forward from far shoulder
        far_rot = far_arm.rotate(7.0, resample=Image.Resampling.NEAREST, expand=True)
        canvas.alpha_composite(far_rot, (70 + extend_dx, 70 + shift_y))

        # Layer 2 (mid): Nova's horizontal body (boots, cargo pants, blue jacket, head & streaming ponytail)
        canvas = Image.alpha_composite(canvas, body_placed)

        # Fill dark shirt/jacket waist continuity cleanly right behind the shoulder socket
        d_c = ImageDraw.Draw(canvas)
        d_c.rectangle([50, 82 + shift_y, 64, 90 + shift_y], fill=(24, 34, 54, 255))
        d_c.line([(50, 91 + shift_y), (64, 91 + shift_y)], fill=(12, 14, 22, 255))

        # Layer 3 (front): Iconic outstretched gold cybernetic arm locked directly onto her near shoulder socket!
        gold_rot = gold_arm.rotate(4.0, resample=Image.Resampling.NEAREST, expand=True)
        canvas.alpha_composite(gold_rot, (57 + extend_dx, 76 + shift_y))

        # Keep ONLY the largest connected non-transparent component (removes any floating stray 2px specks!)
        c_arr = np.array(canvas)
        mask = c_arr[..., 3] > 30
        visited = np.zeros_like(mask)
        best_comp = []
        H_c, W_c = mask.shape
        for sy in range(H_c):
            for sx in range(W_c):
                if mask[sy, sx] and not visited[sy, sx]:
                    stack = [(sy, sx)]
                    visited[sy, sx] = True
                    comp = []
                    while stack:
                        cy, cx = stack.pop()
                        comp.append((cy, cx))
                        for ny, nx in ((cy-1, cx), (cy+1, cx), (cy, cx-1), (cy, cx+1)):
                            if 0 <= ny < H_c and 0 <= nx < W_c and mask[ny, nx] and not visited[ny, nx]:
                                visited[ny, nx] = True
                                stack.append((ny, nx))
                    if len(comp) > len(best_comp):
                        best_comp = comp
        keep = np.zeros_like(mask)
        for cy, cx in best_comp:
            keep[cy, cx] = True
        c_arr[~keep, 3] = 0
        canvas = Image.fromarray(c_arr, mode="RGBA")

        # Subtle heroic upward flight arch across the whole assembled pose
        if arch_deg != 0:
            canvas = canvas.rotate(arch_deg, resample=Image.Resampling.NEAREST, expand=False, center=(64, 78))

        return canvas

    frame0 = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    frame0.paste(f_plank_high, (0, -4))  # explosive push-off launch

    frame1 = make_superman_frame(shift_y=0,  arch_deg=-4.5, extend_dx=0)
    frame2 = make_superman_frame(shift_y=-2, arch_deg=-6.5, extend_dx=2)

    frame3 = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    frame3.paste(f_plank_low, (0, -2))   # landing brace back onto roof

    strip = Image.new("RGBA", (512, 128), (0, 0, 0, 0))
    strip.paste(frame0, (0, 0))
    strip.paste(frame1, (128, 0))
    strip.paste(frame2, (256, 0))
    strip.paste(frame3, (384, 0))

    out_path = os.path.join(ROOT, "assets", "sprites", "train", "nova_superman_pushup.png")
    strip.save(out_path)
    print("Saved 4-frame Superman Push-Up strip:", out_path, strip.size)


if __name__ == "__main__":
    build_seamless_train()
    build_superman_pushup()
