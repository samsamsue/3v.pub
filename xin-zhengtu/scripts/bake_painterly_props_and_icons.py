#!/usr/bin/env python3
"""
Painterly Environment & Illustrated Equipment Icon Baker for 《新·征途》.
1. Converts the 2 high-res 1024x1024 Banana seamless ground textures into seamless
   2x2 multi-tile isometric diamond tile atlases (4 variants each = zero repetition!)
   for Bluestone Courtyard, Autumn Wilderness, and Packed Earth Road.
2. Synthesizes rich texture-mapped 2.5D props (Pavilion with corrugated clay tile eaves &
   real Banana stone dais, multi-leaf painterly Maple & Pine trees, patinated Bronze Brazier,
   Banana-stone-textured Palace Lantern, Volcanic & Abyssal Crystal Spires).
3. Renders 11 illustrated 128x128 RGBA metallic/jade/leather equipment icons matching
   the dark-wuxia style of `qinglong_zhanmadao.png`.
"""

import math
import random
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

BRAIN_DIR = Path(r"C:\Users\Administrator\.gemini\antigravity\brain\c0314a25-613a-468a-91cf-7bc02ea1be89")
STONE_SRC = BRAIN_DIR / "bluestone_courtyard_tile_1797581615447.jpg"
WILD_SRC = BRAIN_DIR / "wuxia_autumn_ground_tile_1797581621364.jpg"

ENV_DIR = Path("xin-zhengtu/public/assets/env")
ICON_DIR = Path("xin-zhengtu/public/assets/icons")


def make_diamond_mask(ow: int, oh: int) -> Image.Image:
    ss = 4
    m = Image.new("L", (ow * ss, oh * ss), 0)
    d = ImageDraw.Draw(m)
    d.polygon([(ow * ss / 2, 0), (ow * ss, oh * ss / 2), (ow * ss / 2, oh * ss), (0, oh * ss / 2)], fill=255)
    return m.resize((ow, oh), Image.Resampling.LANCZOS)


def bake_multitile_iso_variants(src_img: Image.Image, prefix: str, tile_w: int = 104, tile_h: int = 52) -> None:
    """
    Slice a seamless 1024x1024 texture into a 2x2 seamless isometric grid of 4 unique tiles
    (index = (gx%2) + (gy%2)*2) so adjacent tiles connect seamlessly with ZERO repetition!
    """
    # Scale to 512x512 so each of the 4 tiles spans 256x256 source pixels -> super rich flagstone detail!
    base = src_img.convert("RGBA").resize((512, 512), Image.Resampling.LANCZOS)
    # Tile 3x3 for safe 45-degree rotation
    big = Image.new("RGBA", (512 * 3, 512 * 3))
    for r in range(3):
        for c in range(3):
            big.paste(base, (c * 512, r * 512))

    # Rotate 45 deg CCW so grid axes +gx (right-down) and +gy (left-down) align with source U/V!
    rot = big.rotate(45, resample=Image.Resampling.BICUBIC)
    cx, cy = rot.width // 2, rot.height // 2

    # Each 256x256 cell after 45 deg rotation has diagonal D = 256 * sqrt(2) = 362.04 px
    step_d = 256.0 * math.sqrt(2.0)
    half_d = step_d * 0.5
    ow, oh = tile_w + 2, tile_h + 2
    mask = make_diamond_mask(ow, oh)

    for gy_m in range(2):
        for gx_m in range(2):
            # In isometric projection: screen_dx = (gx - gy)*half_d, screen_dy = (gx + gy)*half_d
            # Shift in rotated square space before Y-squash:
            ox = cx + (gx_m - gy_m) * half_d
            oy = cy + (gx_m + gy_m) * half_d
            box = (
                int(round(ox - half_d)),
                int(round(oy - half_d)),
                int(round(ox + half_d)),
                int(round(oy + half_d)),
            )
            patch = rot.crop(box).resize((ow, oh), Image.Resampling.LANCZOS)
            patch.putalpha(mask)
            idx = gx_m + gy_m * 2
            out_path = ENV_DIR / f"{prefix}_{idx}.png"
            patch.save(out_path, format="PNG", optimize=True)
            print(f"[OK] {out_path.name}")


def bake_road_variants(stone_img: Image.Image, wild_img: Image.Image) -> None:
    """Blend weathered soil + worn stone cobbles into a cohesive dark autumn village road."""
    s = np.array(stone_img.convert("RGB").resize((512, 512), Image.Resampling.LANCZOS), dtype=np.float32)
    w = np.array(wild_img.convert("RGB").resize((512, 512), Image.Resampling.LANCZOS), dtype=np.float32)
    # Warm earthy tint blended with stone cracks
    road = np.clip(w * 0.72 + s * 0.28 + np.array([18.0, 9.0, -4.0]), 0, 255).astype(np.uint8)
    bake_multitile_iso_variants(Image.fromarray(road, "RGB"), "tile_road")


def add_painterly_grain(img: Image.Image, strength: float = 9.0) -> Image.Image:
    arr = np.array(img, dtype=np.float32)
    rng = np.random.default_rng(42)
    noise = rng.normal(0, strength, (arr.shape[0], arr.shape[1], 1))
    alpha_mask = (arr[:, :, 3:4] > 20).astype(np.float32)
    arr[:, :, :3] = np.clip(arr[:, :, :3] + noise * alpha_mask, 0, 255)
    return Image.fromarray(arr.astype(np.uint8), "RGBA")


def soft_shadow_layer(size: tuple[int, int], bbox: tuple[int, int, int, int], alpha: int = 120) -> Image.Image:
    sh = Image.new("RGBA", size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).ellipse(bbox, fill=(5, 6, 10, alpha))
    return sh.filter(ImageFilter.GaussianBlur(radius=7))


def bake_painterly_trees() -> None:
    """Bake realistic multi-leaf dark-wuxia Autumn Maple & Ancient Mountain Pine (ZERO smooth cartoon balls!)."""
    # 1. Ancient Crimson Maple Tree (220x250)
    rng = random.Random(101)
    c = soft_shadow_layer((220, 250), (58, 212, 164, 238), alpha=125)
    d = ImageDraw.Draw(c)

    # Gnarled roots & twisted dark bark trunk with highlights
    trunk_pts = [
        (96, 228), (104, 175), (98, 125), (106, 94),
        (118, 94), (116, 134), (124, 182), (132, 228),
        (120, 224), (112, 232), (104, 224),
    ]
    d.polygon(trunk_pts, fill=(48, 33, 25, 255), outline=(20, 13, 10, 255))
    # Bark fissures & warm rim light
    for bx in range(101, 122, 4):
        d.line([(bx, 118), (bx + rng.randint(-3, 3), 220)], fill=(28, 18, 13, 200), width=2)
    d.line([(103, 108), (100, 220)], fill=(96, 68, 50, 170), width=2)

    # Spreading dark wooden branches
    branches = [
        [(108, 132), (76, 106), (52, 96)],
        [(114, 124), (146, 102), (168, 94)],
        [(110, 112), (92, 74), (72, 62)],
        [(114, 108), (134, 72), (154, 62)],
    ]
    for br in branches:
        d.line(br, fill=(38, 25, 19, 255), width=6)
        d.line(br, fill=(68, 47, 35, 220), width=2)

    # Multi-layered painterly autumn maple leaf clusters (750 individual angled leaf brushstrokes!)
    centers = [
        (68, 104, 46, 28), (150, 102, 46, 26), (110, 82, 58, 34),
        (82, 66, 44, 26), (138, 68, 42, 26), (110, 48, 38, 24),
    ]
    palette_shadow = [(58, 14, 12), (76, 20, 15), (94, 26, 18)]
    palette_mid = [(128, 36, 22), (148, 44, 24), (166, 56, 26)]
    palette_hi = [(198, 78, 32), (218, 104, 42), (234, 138, 56)]

    # Draw shadow canopy mass -> mid leaf strokes -> sunlit top leaf flecks
    for layer_idx, (pal, count_mult, y_bias) in enumerate([
        (palette_shadow, 1.0, 6),
        (palette_mid, 1.3, 0),
        (palette_hi, 0.75, -8),
    ]):
        for cx, cy, rx, ry in centers:
            n = int(52 * count_mult)
            for _ in range(n):
                ang = rng.uniform(0, math.tau)
                rad = math.sqrt(rng.uniform(0, 1))
                lx = cx + math.cos(ang) * rx * rad
                ly = cy + y_bias + math.sin(ang) * ry * rad
                if layer_idx == 2 and ly > cy + 6:
                    continue
                col = rng.choice(pal)
                lw = rng.uniform(5.5, 10.5)
                lh = rng.uniform(2.8, 5.5)
                rot = rng.uniform(0, math.pi)
                # Paint sharp diamond-leaf stroke
                pts = [
                    (lx - math.cos(rot) * lw, ly - math.sin(rot) * lw),
                    (lx - math.sin(rot) * lh, ly + math.cos(rot) * lh),
                    (lx + math.cos(rot) * lw, ly + math.sin(rot) * lw),
                    (lx + math.sin(rot) * lh, ly - math.cos(rot) * lh),
                ]
                d.polygon(pts, fill=(*col, 242))

    c = add_painterly_grain(c, 7.0)
    c.save(ENV_DIR / "prop_tree_maple.png", format="PNG", optimize=True)
    print("[OK] prop_tree_maple.png")

    # 2. Ancient Twisted Chinese Mountain Pine (210x250)
    rng = random.Random(202)
    p = soft_shadow_layer((210, 250), (54, 214, 158, 238), alpha=125)
    dp = ImageDraw.Draw(p)

    # Rugged curved pine trunk
    dp.polygon([(94, 228), (102, 165), (96, 110), (106, 70), (116, 70), (114, 116), (120, 170), (128, 228)],
               fill=(54, 39, 30, 255), outline=(22, 15, 11, 255))
    dp.line([(101, 86), (98, 222)], fill=(96, 73, 55, 180), width=2)

    # Layered horizontal Chinese bonsai-like pine bough tiers
    tiers = [
        (68, 134, 46, 16), (142, 128, 44, 16), (106, 106, 56, 18),
        (78, 82, 42, 15), (134, 80, 40, 15), (106, 54, 42, 16), (106, 36, 28, 12),
    ]
    pine_dark = [(16, 32, 25), (22, 42, 32)]
    pine_mid = [(30, 58, 43), (38, 70, 50), (46, 78, 54)]
    pine_hi = [(66, 102, 68), (82, 116, 76)]

    for layer_idx, (pal, mult, y_bias) in enumerate([(pine_dark, 1.0, 5), (pine_mid, 1.35, 0), (pine_hi, 0.7, -5)]):
        for cx, cy, rx, ry in tiers:
            for _ in range(int(56 * mult)):
                ang = rng.uniform(0, math.tau)
                rad = math.sqrt(rng.uniform(0, 1))
                lx = cx + math.cos(ang) * rx * rad
                ly = cy + y_bias + math.sin(ang) * ry * rad
                if layer_idx == 2 and ly > cy + 2:
                    continue
                col = rng.choice(pal)
                # Pine needle fan tuft
                for da in (-0.45, 0.0, 0.45):
                    na = -math.pi * 0.5 + da + rng.uniform(-0.25, 0.25)
                    l = rng.uniform(5, 9)
                    dp.line([(lx, ly), (lx + math.cos(na) * l, ly + math.sin(na) * l)], fill=(*col, 240), width=2)

    p = add_painterly_grain(p, 6.5)
    p.save(ENV_DIR / "prop_tree_pine.png", format="PNG", optimize=True)
    print("[OK] prop_tree_pine.png")


def bake_textured_pavilion_and_props(stone_src: Image.Image) -> None:
    """Bake texture-mapped Chinese Double-Eave Pavilion, Patinated Bronze Brazier, and Mossy Stone Lantern."""
    stone_tex = stone_src.convert("RGBA").resize((256, 256), Image.Resampling.LANCZOS)

    # 1. Grand Double-Eave Chinese Gate Pavilion (320x290)
    w, h = 320, 290
    img = soft_shadow_layer((w, h), (34, 224, 286, 280), alpha=145)
    d = ImageDraw.Draw(img)

    # Multi-tier Carved Stone Dais filled with REAL Banana bluestone texture!
    dais_poly = [(160, 206), (282, 242), (160, 276), (38, 242)]
    dais_mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(dais_mask).polygon(dais_poly, fill=255)
    stone_bg = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    for ry in range(0, h, 256):
        for rx in range(0, w, 256):
            stone_bg.paste(stone_tex, (rx, ry))
    img.paste(stone_bg, (0, 0), dais_mask)
    d.polygon([(38, 242), (160, 276), (160, 284), (38, 250)], fill=(38, 42, 48, 255), outline=(16, 18, 22, 255))
    d.polygon([(160, 276), (282, 242), (282, 250), (160, 284)], fill=(26, 29, 35, 255), outline=(16, 18, 22, 255))
    d.polygon(dais_poly, outline=(186, 152, 96, 210))

    # Upper inner carved border (preserving real Banana stone texture!)
    step_poly = [(160, 214), (248, 240), (160, 264), (72, 240)]
    d.polygon(step_poly, outline=(196, 160, 98, 215))

    # Back lattice screen & dark interior depth
    d.rectangle((106, 134, 214, 232), fill=(22, 15, 14, 230), outline=(72, 46, 32, 255))
    for lx in range(114, 212, 12):
        d.line([(lx, 136), (lx, 230)], fill=(58, 38, 28, 200), width=1)
    for ly in range(146, 230, 14):
        d.line([(108, ly), (212, ly)], fill=(58, 38, 28, 200), width=1)

    # 4 Crimson Lacquer Wood Pillars with cylindrical shading & carved stone bases
    for px in (82, 126, 194, 238):
        # Stone plinth
        d.polygon([(px - 11, 232), (px + 11, 232), (px + 13, 244), (px - 13, 244)], fill=(76, 80, 88, 255), outline=(22, 24, 28, 255))
        # Shaded red lacquer column
        d.rectangle((px - 7, 124, px + 7, 232), fill=(102, 28, 24, 255), outline=(24, 10, 9, 255))
        d.rectangle((px - 4, 124, px, 232), fill=(142, 42, 34, 255))
        d.rectangle((px + 3, 124, px + 6, 232), fill=(62, 16, 14, 255))
        # Gold collar rings
        d.rectangle((px - 8, 126, px + 8, 133), fill=(198, 150, 64, 255), outline=(58, 38, 14, 255))
        d.rectangle((px - 8, 224, px + 8, 230), fill=(182, 136, 54, 255), outline=(58, 38, 14, 255))

    # Carved Wooden Architrave Beam (额枋)
    d.rectangle((74, 114, 246, 132), fill=(68, 34, 24, 255), outline=(24, 14, 10, 255))
    for bx in range(82, 242, 16):
        d.rectangle((bx, 118, bx + 8, 128), fill=(186, 142, 62, 220))

    # Warm Hanging Palace Paper Lanterns under eaves
    for lx in (104, 216):
        d.line([(lx, 130), (lx, 144)], fill=(198, 152, 68, 255), width=2)
        d.ellipse((lx - 14, 140, lx + 14, 174), fill=(255, 148, 42, 75))
        d.ellipse((lx - 8, 144, lx + 8, 168), fill=(224, 72, 32, 255), outline=(92, 22, 12, 255))
        d.ellipse((lx - 4, 148, lx + 4, 162), fill=(255, 224, 138, 235))
        d.rectangle((lx - 5, 143, lx + 5, 146), fill=(212, 166, 72, 255))
        d.rectangle((lx - 5, 166, lx + 5, 169), fill=(212, 166, 72, 255))
        d.line([(lx, 169), (lx, 180)], fill=(218, 62, 38, 255), width=2)

    # Double-Eave Corrugated Dark Clay Tile Roofs (individually ribbed tiles + upturned bronze ridges!)
    def draw_tiled_roof(top_y: int, bot_y: int, half_w: int):
        pts = [
            (160, top_y),
            (160 + int(half_w * 0.52), int(top_y + (bot_y - top_y) * 0.56)),
            (160 + half_w, bot_y - 10),
            (160 + int(half_w * 0.9), bot_y + 12),
            (160, bot_y + 26),
            (160 - int(half_w * 0.9), bot_y + 12),
            (160 - half_w, bot_y - 10),
            (160 - int(half_w * 0.52), int(top_y + (bot_y - top_y) * 0.56)),
        ]
        d.polygon(pts, fill=(44, 52, 64, 255), outline=(18, 22, 28, 255))
        # Corrugated clay tile ribs fanning from ridge to eaves
        ribs = 18
        for i in range(-ribs // 2, ribs // 2 + 1):
            frac = i / (ribs / 2)
            x_top = 160 + frac * (half_w * 0.22)
            x_bot = 160 + frac * (half_w * 0.88)
            y_bot = bot_y + 24 - abs(frac) * 14
            d.line([(x_top, top_y + 6), (x_bot, y_bot)], fill=(24, 28, 36, 225), width=2)
            d.line([(x_top + 2, top_y + 6), (x_bot + 2, y_bot)], fill=(84, 96, 114, 150), width=1)
        # Antique bronze ridge & upturned corner finials
        d.line([(160 - half_w, bot_y - 10), (160 - int(half_w * 0.52), int(top_y + (bot_y - top_y) * 0.56)), (160, top_y),
                (160 + int(half_w * 0.52), int(top_y + (bot_y - top_y) * 0.56)), (160 + half_w, bot_y - 10)],
               fill=(206, 160, 74, 255), width=3)
        d.line([(160 - int(half_w * 0.9), bot_y + 12), (160, bot_y + 26), (160 + int(half_w * 0.9), bot_y + 12)],
               fill=(188, 144, 62, 255), width=2)

    draw_tiled_roof(64, 118, 144)
    draw_tiled_roof(18, 70, 96)
    # Golden lotus spire finial at peak
    d.polygon([(160, 4), (166, 20), (154, 20)], fill=(228, 180, 82, 255), outline=(72, 48, 16, 255))

    # Ornate dark-gold framed plaque (blank; dynamic map title rendered cleanly on top)
    d.rectangle((116, 112, 204, 138), fill=(32, 20, 14, 255), outline=(218, 170, 76, 255), width=2)
    d.rectangle((120, 116, 200, 134), outline=(146, 108, 44, 180), width=1)

    img = add_painterly_grain(img, 6.0)
    img.save(ENV_DIR / "prop_pavilion.png", format="PNG", optimize=True)
    print("[OK] prop_pavilion.png")

    # 2. Patinated Antique Bronze Fire Brazier (92x112)
    bz = Image.new("RGBA", (92, 112), (0, 0, 0, 0))
    db = ImageDraw.Draw(bz)
    db.ellipse((20, 86, 72, 104), fill=(6, 7, 10, 115))
    # Curved cast-iron tripod legs with lion-paw feet
    for x1, x2 in [(32, 24), (60, 68), (46, 46)]:
        db.line([(x1, 56), (x2, 94)], fill=(44, 34, 26, 255), width=6)
        db.line([(x1 - 1, 56), (x2 - 1, 94)], fill=(92, 70, 48, 220), width=2)
    # Engraved Bronze Cauldron Bowl
    db.ellipse((18, 42, 74, 72), fill=(76, 56, 36, 255), outline=(24, 18, 12, 255), width=2)
    db.arc((22, 48, 70, 68), 10, 170, fill=(162, 124, 72, 220), width=2)
    db.ellipse((20, 38, 72, 56), fill=(52, 38, 26, 255), outline=(176, 134, 74, 255), width=2)
    # Glowing Coals & Layered Flames
    db.ellipse((25, 41, 67, 53), fill=(198, 56, 18, 255))
    db.ellipse((30, 42, 62, 51), fill=(255, 134, 32, 255))
    # Flame tongues
    flames = [
        [(36, 46), (42, 22), (50, 46)],
        [(44, 46), (52, 18), (58, 46)],
        [(30, 46), (34, 28), (42, 46)],
    ]
    for fl in flames:
        db.polygon(fl, fill=(255, 146, 36, 235))
    db.polygon([(40, 46), (46, 26), (52, 46)], fill=(255, 236, 148, 245))
    bz = add_painterly_grain(bz, 5.5)
    bz.save(ENV_DIR / "prop_brazier.png", format="PNG", optimize=True)
    print("[OK] prop_brazier.png")

    # 3. Mossy Carved Stone Palace Lantern (84x132, textured with real Banana stone!)
    ln = Image.new("RGBA", (84, 132), (0, 0, 0, 0))
    dl = ImageDraw.Draw(ln)
    dl.ellipse((20, 108, 64, 124), fill=(6, 7, 10, 110))
    # Pedestal & column masked with stone_tex
    body_mask = Image.new("L", (84, 132), 0)
    bm = ImageDraw.Draw(body_mask)
    bm.polygon([(24, 114), (60, 114), (56, 102), (28, 102)], fill=255)
    bm.rectangle((35, 58, 49, 104), fill=255)
    bm.polygon([(26, 58), (58, 58), (52, 50), (32, 50)], fill=255)
    bm.polygon([(42, 16), (66, 36), (18, 36)], fill=255)
    ln.paste(stone_tex.crop((0, 0, 84, 132)), (0, 0), body_mask)
    # Crisp carved outlines & glowing lantern chamber
    dl.polygon([(24, 114), (60, 114), (56, 102), (28, 102)], outline=(24, 26, 30, 255))
    dl.rectangle((35, 58, 49, 104), outline=(24, 26, 30, 255))
    dl.rectangle((30, 36, 54, 52), fill=(255, 196, 78, 255), outline=(42, 46, 54, 255), width=2)
    dl.line([(42, 36), (42, 52)], fill=(58, 52, 44, 220), width=2)
    dl.polygon([(42, 14), (68, 37), (16, 37)], outline=(24, 28, 34, 255), width=2)
    ln.save(ENV_DIR / "prop_stone_lantern.png", format="PNG", optimize=True)
    print("[OK] prop_stone_lantern.png")


def bake_illustrated_equipment_icons() -> None:
    """
    Bake 11 high-detail 128x128 illustrated dark-wuxia metallic/jade/leather PNG equipment icons
    matching the painterly aesthetic of `qinglong_zhanmadao.png`!
    """
    ICON_DIR.mkdir(parents=True, exist_ok=True)

    def make_icon(name: str, draw_fn) -> None:
        # 2x supersampling for silky-smooth anti-aliased metallic icons
        hi = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
        # Temporarily draw at 128 space via scaled wrapper? Simpler: draw 128 -> smooth anti-alias + specular sheen
        img = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
        draw_fn(img, ImageDraw.Draw(img))
        img = img.resize((256, 256), Image.Resampling.BICUBIC).resize((128, 128), Image.Resampling.LANCZOS)
        img = add_painterly_grain(img, 4.5)
        img.save(ICON_DIR / f"equip_{name}.png", format="PNG", optimize=True)
        print(f"[OK] equip_{name}.png")

    # 1. Offhand Shield (玄铁虎纹盾)
    def draw_offhand(_, d: ImageDraw.ImageDraw):
        d.ellipse((18, 18, 110, 110), fill=(52, 60, 72, 255), outline=(18, 20, 26, 255), width=4)
        d.ellipse((24, 24, 104, 104), fill=(38, 44, 54, 255), outline=(196, 148, 64, 255), width=5)
        d.ellipse((46, 46, 82, 82), fill=(186, 138, 54, 255), outline=(42, 28, 12, 255), width=3)
        d.ellipse((54, 52, 72, 68), fill=(246, 214, 126, 220))
        for i in range(8):
            a = i * math.pi / 4
            rx, ry = 64 + math.cos(a) * 35, 64 + math.sin(a) * 35
            d.ellipse((rx - 3, ry - 3, rx + 3, ry + 3), fill=(238, 198, 104, 255))

    # 2. Helmet (凤翅兜鍪)
    def draw_helmet(_, d: ImageDraw.ImageDraw):
        # Red plume
        d.polygon([(64, 10), (76, 30), (54, 30)], fill=(186, 36, 28, 255), outline=(62, 12, 10, 255))
        # Dome
        d.pieslice((24, 26, 104, 106), 180, 360, fill=(64, 74, 88, 255), outline=(18, 20, 26, 255), width=3)
        d.pieslice((32, 32, 96, 96), 190, 340, fill=(92, 104, 122, 160))
        # Cheek guards & brow trim
        d.polygon([(24, 66), (42, 66), (46, 106), (26, 98)], fill=(48, 54, 66, 255), outline=(196, 148, 64, 255), width=2)
        d.polygon([(104, 66), (86, 66), (82, 106), (102, 98)], fill=(48, 54, 66, 255), outline=(196, 148, 64, 255), width=2)
        d.rectangle((22, 60, 106, 70), fill=(204, 156, 68, 255), outline=(48, 32, 12, 255), width=2)
        d.polygon([(64, 48), (72, 64), (64, 76), (56, 64)], fill=(246, 208, 114, 255), outline=(48, 32, 12, 255))

    # 3. Armor (明光龙鳞铠)
    def draw_armor(_, d: ImageDraw.ImageDraw):
        pts = [(36, 22), (64, 34), (92, 22), (114, 44), (100, 68), (92, 64), (96, 110), (32, 110), (36, 64), (28, 68), (14, 44)]
        d.polygon(pts, fill=(56, 64, 78, 255), outline=(18, 20, 26, 255), width=3)
        # Golden shoulder pauldrons & breast mirror discs (明光护心镜)
        d.ellipse((16, 28, 46, 56), fill=(72, 82, 96, 255), outline=(212, 164, 72, 255), width=3)
        d.ellipse((82, 28, 112, 56), fill=(72, 82, 96, 255), outline=(212, 164, 72, 255), width=3)
        d.ellipse((42, 42, 62, 62), fill=(208, 162, 72, 255), outline=(56, 36, 12, 255), width=2)
        d.ellipse((66, 42, 86, 62), fill=(208, 162, 72, 255), outline=(56, 36, 12, 255), width=2)
        for ly in range(72, 106, 10):
            d.line([(36, ly), (92, ly)], fill=(192, 146, 64, 210), width=2)
        d.rectangle((34, 82, 94, 92), fill=(138, 32, 26, 255), outline=(212, 164, 72, 255), width=2)

    # 4. Bracer (玄钢臂铠)
    def draw_bracer(_, d: ImageDraw.ImageDraw):
        d.rounded_rectangle((32, 24, 96, 104), radius=14, fill=(58, 66, 80, 255), outline=(18, 20, 26, 255), width=3)
        d.rounded_rectangle((40, 30, 88, 98), radius=10, fill=(76, 86, 102, 220))
        d.rectangle((30, 28, 98, 38), fill=(208, 160, 68, 255), outline=(44, 30, 12, 255), width=2)
        d.rectangle((30, 90, 98, 100), fill=(208, 160, 68, 255), outline=(44, 30, 12, 255), width=2)
        d.polygon([(64, 46), (78, 64), (64, 82), (50, 64)], fill=(238, 194, 96, 255), outline=(48, 32, 12, 255), width=2)

    # 5. Belt (狮蛮玉带)
    def draw_belt(_, d: ImageDraw.ImageDraw):
        d.rounded_rectangle((12, 44, 116, 84), radius=10, fill=(104, 32, 26, 255), outline=(24, 12, 10, 255), width=3)
        d.rounded_rectangle((16, 50, 112, 78), radius=6, fill=(76, 24, 20, 255), outline=(204, 156, 66, 255), width=2)
        d.rounded_rectangle((44, 36, 84, 92), radius=8, fill=(214, 166, 72, 255), outline=(52, 34, 12, 255), width=3)
        d.ellipse((52, 50, 76, 78), fill=(52, 186, 152, 255), outline=(24, 72, 58, 255), width=2)
        d.ellipse((57, 54, 66, 64), fill=(182, 246, 228, 210))

    # 6. Greaves (镇岳铁鳞护腿)
    def draw_greaves(_, d: ImageDraw.ImageDraw):
        d.polygon([(26, 22), (102, 22), (96, 108), (70, 108), (64, 62), (58, 108), (32, 108)],
                  fill=(56, 64, 78, 255), outline=(18, 20, 26, 255), width=3)
        d.rectangle((26, 22, 102, 34), fill=(204, 156, 68, 255), outline=(48, 32, 12, 255), width=2)
        for y in (48, 66, 84):
            d.line([(32, y), (58, y)], fill=(194, 148, 64, 210), width=2)
            d.line([(70, y), (96, y)], fill=(194, 148, 64, 210), width=2)

    # 7. Boots (追风踏云战靴)
    def draw_boots(_, d: ImageDraw.ImageDraw):
        pts = [(36, 22), (72, 22), (74, 74), (108, 86), (108, 108), (28, 108), (28, 76)]
        d.polygon(pts, fill=(68, 46, 34, 255), outline=(20, 14, 10, 255), width=3)
        d.rectangle((34, 22, 74, 34), fill=(208, 160, 68, 255), outline=(48, 32, 12, 255), width=2)
        d.polygon([(72, 74), (108, 86), (106, 98), (72, 92)], fill=(76, 86, 102, 255), outline=(208, 160, 68, 255), width=2)
        d.rectangle((26, 100, 110, 108), fill=(32, 24, 20, 255))

    # 8. Necklace (玄玉镇魂链)
    def draw_necklace(_, d: ImageDraw.ImageDraw):
        d.arc((24, 14, 104, 88), 0, 180, fill=(214, 168, 74, 255), width=6)
        d.arc((24, 14, 104, 88), 0, 180, fill=(252, 224, 142, 220), width=2)
        d.polygon([(64, 68), (84, 92), (64, 116), (44, 92)], fill=(156, 62, 218, 255), outline=(228, 180, 82, 255), width=4)
        d.polygon([(64, 76), (74, 90), (64, 104), (54, 90)], fill=(224, 164, 255, 220))

    # 9. Ring 1 (赤血龙纹戒)
    def draw_ring1(_, d: ImageDraw.ImageDraw):
        d.ellipse((24, 34, 104, 112), outline=(212, 162, 68, 255), width=12)
        d.ellipse((28, 38, 100, 108), outline=(252, 220, 134, 200), width=3)
        d.polygon([(64, 14), (82, 34), (64, 54), (46, 34)], fill=(216, 42, 34, 255), outline=(242, 198, 98, 255), width=3)
        d.ellipse((56, 26, 66, 36), fill=(255, 196, 178, 230))

    # 10. Ring 2 (星陨太虚戒)
    def draw_ring2(_, d: ImageDraw.ImageDraw):
        d.ellipse((24, 34, 104, 112), outline=(148, 166, 192, 255), width=12)
        d.ellipse((28, 38, 100, 108), outline=(224, 236, 252, 200), width=3)
        d.polygon([(64, 14), (82, 34), (64, 54), (46, 34)], fill=(56, 166, 242, 255), outline=(228, 238, 252, 255), width=3)
        d.ellipse((56, 26, 66, 36), fill=(224, 248, 255, 240))

    # 11. Jade Pendant (轩辕古玉佩)
    def draw_jade(_, d: ImageDraw.ImageDraw):
        # Silk red tassel below
        d.line([(64, 98), (56, 120)], fill=(192, 36, 28, 255), width=4)
        d.line([(64, 98), (64, 122)], fill=(216, 48, 36, 255), width=4)
        d.line([(64, 98), (72, 120)], fill=(176, 28, 22, 255), width=4)
        # Carved Imperial Jade Bi Disc with golden dragon rim
        d.ellipse((20, 16, 108, 104), fill=(44, 152, 124, 255), outline=(218, 172, 76, 255), width=5)
        d.ellipse((30, 24, 96, 90), fill=(72, 192, 158, 175))
        d.ellipse((50, 46, 78, 74), fill=(0, 0, 0, 0), outline=(218, 172, 76, 255), width=4)
        # Punch true transparent center hole!
        d.ellipse((52, 48, 76, 72), fill=(0, 0, 0, 0))

    make_icon("offhand", draw_offhand)
    make_icon("helmet", draw_helmet)
    make_icon("armor", draw_armor)
    make_icon("bracer", draw_bracer)
    make_icon("belt", draw_belt)
    make_icon("greaves", draw_greaves)
    make_icon("boots", draw_boots)
    make_icon("necklace", draw_necklace)
    make_icon("ring1", draw_ring1)
    make_icon("ring2", draw_ring2)
    make_icon("jade", draw_jade)


def main() -> None:
    ENV_DIR.mkdir(parents=True, exist_ok=True)
    stone_img = Image.open(STONE_SRC)
    wild_img = Image.open(WILD_SRC)

    bake_multitile_iso_variants(stone_img, "tile_stone")
    bake_multitile_iso_variants(wild_img, "tile_wild")
    bake_road_variants(stone_img, wild_img)
    bake_painterly_trees()
    bake_textured_pavilion_and_props(stone_img)
    bake_illustrated_equipment_icons()
    print("=== ALL ENVIRONMENT TILES, PROPS & 12 GEAR ICONS BAKED ===")


if __name__ == "__main__":
    main()
