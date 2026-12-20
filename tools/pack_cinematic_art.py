"""
Pack & optimize all 12 Arcane-style 2.5D Cinematic Cutscene key-art plates (960x540 JPG)
and 2 Arcane speaker portraits (160x160 JPG) into assets/story/cinematic/.
"""
import os
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART_DIR = r"C:\Users\sanke\.gemini\antigravity\brain\dc1239ff-5463-4ccb-9f10-362d1075ce08"
OUT_DIR = os.path.join(ROOT, "assets", "story", "cinematic")
os.makedirs(OUT_DIR, exist_ok=True)


def save_plate(img, name, size=(960, 540), quality=86):
    im = img.convert("RGB").resize(size, Image.Resampling.LANCZOS)
    # Subtle dark atmospheric vignette along the bottom 22% for razor-sharp dialogue legibility
    arr = np.array(im, dtype=np.float32)
    h, w, _ = arr.shape
    y = np.linspace(0, 1, h, dtype=np.float32)[:, None, None]
    fade = np.clip((y - 0.72) / 0.28, 0.0, 1.0)
    arr *= (1.0 - fade * 0.45)
    out = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")
    path = os.path.join(OUT_DIR, f"{name}.jpg")
    out.save(path, "JPEG", quality=quality, optimize=True)
    kb = os.path.getsize(path) / 1024
    print(f"  [OK] {name}.jpg ({kb:.0f} KB)")


def regrade_crimson_shaft(img):
    """Shift industrial green-chasm alternate render into a dramatic bio-crimson reactor shaft for Ch 6."""
    w, h = img.size
    # Dramatic vertical-focused crop
    crop = img.crop((int(w * 0.05), 0, int(w * 0.95), int(h * 0.90)))
    arr = np.array(crop.convert("RGB"), dtype=np.float32)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    # Detect green toxic gas areas (g noticeably higher than r & b) and transmute -> glowing bio-crimson/amber!
    greenness = np.clip((g - np.maximum(r, b)) / 90.0, 0.0, 1.0)
    new_r = np.clip(r + greenness * 145.0, 0, 255)
    new_g = np.clip(g * (1.0 - greenness * 0.62), 0, 255)
    new_b = np.clip(b + greenness * 35.0, 0, 255)
    out = np.stack([new_r, new_g, new_b], axis=-1)
    return Image.fromarray(out.astype(np.uint8), mode="RGB")


def regrade_street_ambush(img):
    """Shift alternate neon alley render into intense magenta/crimson boulevard combat mood for Ch 5."""
    w, h = img.size
    crop = img.crop((int(w * 0.08), int(h * 0.02), int(w * 0.96), int(h * 0.90))).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    arr = np.array(crop.convert("RGB"), dtype=np.float32)
    arr[..., 0] = np.clip(arr[..., 0] * 1.14 + 8, 0, 255)
    arr[..., 1] = np.clip(arr[..., 1] * 0.88, 0, 255)
    arr[..., 2] = np.clip(arr[..., 2] * 1.08 + 6, 0, 255)
    out = Image.fromarray(arr.astype(np.uint8), mode="RGB")
    return ImageEnhance.Contrast(out).enhance(1.12)


def regrade_sanctuary_twilight(img):
    """Cool twilight-indigo pre-stabilization variant of the Sanctuary Terrace for Ch 9 (before golden dawn Epilogue)."""
    w, h = img.size
    crop = img.crop((int(w * 0.06), int(h * 0.02), int(w * 0.94), int(h * 0.90)))
    arr = np.array(crop.convert("RGB"), dtype=np.float32)
    # Cool down the warm dawn gold into tranquil deep moonlit cyan-indigo so Epilogue feels like sunrise!
    arr[..., 0] = np.clip(arr[..., 0] * 0.78, 0, 255)
    arr[..., 1] = np.clip(arr[..., 1] * 0.96 + 4, 0, 255)
    arr[..., 2] = np.clip(arr[..., 2] * 1.16 + 10, 0, 255)
    return Image.fromarray(arr.astype(np.uint8), mode="RGB")


def main():
    direct_map = {
        "prologue":      "prologue_neo_sector_9_takeover_1797732575085.jpg",
        "ch1-intro":     "chapter_1_skyline_perimeter_jetpack_1797732689757.jpg",
        "ch2-intro":     "chapter_2_alley_lockdown_hoverboard_framed_1797732751454.jpg",
        "ch3-intro":     "chapter_3_toxic_vault_rope_v2_1797732719993.jpg",
        "cure-acquired": "nova_cure_drive_turning_point_1797732572531.jpg",
        "ch4-intro":     "chapter4_skyline_pursuit_rooftop_runner_1797732697050.jpg",
        "ch7-intro":     "chapter_7_cyber_train_crawl_1797732720574.jpg",
        "ch8-intro":     "ch8_boss_intro_vex9_painterly3d_1797732647662.jpg",
        "epilogue":      "nova_epilogue_order_restored_1797732569878.jpg",
    }

    print("Packing Arcane cinematic plates...")
    for name, fname in direct_map.items():
        img = Image.open(os.path.join(ART_DIR, fname))
        save_plate(img, name)

    # 3 distinct alternate Arcane renders / grades for Ch 5, Ch 6, and Ch 9
    ch5_src = Image.open(os.path.join(ART_DIR, "chapter_2_alley_lockdown_hoverboard_1797732698324.jpg"))
    save_plate(regrade_street_ambush(ch5_src), "ch5-intro")

    ch6_src = Image.open(os.path.join(ART_DIR, "chapter_3_toxic_vault_rope_1797732700254.jpg"))
    save_plate(regrade_crimson_shaft(ch6_src), "ch6-intro")

    ch9_src = Image.open(os.path.join(ART_DIR, "nova_epilogue_order_restored_1797732569878.jpg"))
    save_plate(regrade_sanctuary_twilight(ch9_src), "ch9-intro")

    # 2 Arcane painterly character portraits (160x160) cropped cleanly from flagship plates
    cure_img = Image.open(os.path.join(ART_DIR, "nova_cure_drive_turning_point_1797732572531.jpg")).convert("RGB")
    cw, ch = cure_img.size
    # Nova's face + fiery ponytail centered around (0.51w, 0.22h)
    nova_p = cure_img.crop((int(cw * 0.43), int(ch * 0.08), int(cw * 0.62), int(ch * 0.42))).resize((160, 160), Image.Resampling.LANCZOS)
    nova_p.save(os.path.join(OUT_DIR, "portrait_nova_arcane.jpg"), "JPEG", quality=90, optimize=True)
    print("  [OK] portrait_nova_arcane.jpg")

    pro_img = Image.open(os.path.join(ART_DIR, "prologue_neo_sector_9_takeover_1797732575085.jpg")).convert("RGB")
    pw, ph = pro_img.size
    # VEX-9's glowing crimson eye centered around (0.70w, 0.29h)
    vex_p = pro_img.crop((int(pw * 0.56), int(ph * 0.06), int(pw * 0.84), int(ph * 0.55))).resize((160, 160), Image.Resampling.LANCZOS)
    vex_p.save(os.path.join(OUT_DIR, "portrait_vex9_arcane.jpg"), "JPEG", quality=90, optimize=True)
    print("  [OK] portrait_vex9_arcane.jpg")

    total_kb = sum(os.path.getsize(os.path.join(OUT_DIR, f)) for f in os.listdir(OUT_DIR) if f.endswith(".jpg")) / 1024
    print(f"All 12 Arcane plates + 2 portraits packed ({total_kb:.0f} KB total).")


if __name__ == "__main__":
    main()
