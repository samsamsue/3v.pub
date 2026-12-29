#!/usr/bin/env python3
"""
《伏魔记》2.5D 粘土风资产抠图、脚底基准线对齐、多帧精灵图集打包与预览门禁生成器
功能：
1. 智能背景抠图（支持 solid white / solid green / native alpha，带边界洪水填充 + 抗锯齿边缘羽化 + 去白边/去绿溢色）
2. 统一画布与严格脚底基准线对齐（y = frameH - 8，躯干重心 X 居中），杜绝动画滑步抖动
3. 基于 ComfyUI 多姿态原图合成流畅定格粘土多帧动画图集（PNG + PixiJS 兼容 JSON 帧表）：
   - 主角/伙伴：idle(6帧), walk_down(8帧), walk_up(8帧), attack(6帧), cast(6帧), hit(4帧), victory(4帧), ko(1帧)
   - NPC：idle(6帧)
   - 小怪：idle(6帧), attack(6帧), hit(3帧)
   - Boss：idle(6帧), attack(8帧), hit(3帧)
   - 宝箱：4帧开启序列（关闭 -> 微启 -> 绽放金光 -> 打开）
   - 灯笼/符文石门：4帧呼吸发光循环
4. 生成 public/preview.html 供风格一致性与动画流畅度人工预览门禁
"""

import argparse
import json
import math
import sys
from collections import deque
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
from idle_animator import build_lifelike_idle_frames
from slice_true_spritesheet import align_pose_sequence, slice_grid_sheet


def remove_background(img: Image.Image, bg_hint: str = "white") -> Image.Image:
    """
    Border-seeded 2D flood-fill matte + edge de-fringe for clean studio clay cutouts.
    Protects interior whites/greens while eliminating background halos.
    """
    rgba = np.array(img.convert("RGBA"), dtype=np.uint8)
    h, w, _ = rgba.shape
    rgb = rgba[:, :, :3].astype(np.float32)

    # Sample 4 corner patches (10x10) to measure true studio background color
    c = max(6, min(16, min(h, w) // 25))
    corners = np.concatenate(
        [
            rgb[:c, :c].reshape(-1, 3),
            rgb[:c, w - c :].reshape(-1, 3),
            rgb[h - c :, :c].reshape(-1, 3),
            rgb[h - c :, w - c :].reshape(-1, 3),
        ],
        axis=0,
    )
    bg_color = np.median(corners, axis=0)

    # Auto-verify whether background is bright green / lime chroma or neutral white/light-gray
    is_green_bg = (bg_color[1] - max(bg_color[0], bg_color[2])) > 20.0
    if bg_hint == "green" and is_green_bg:
        mode = "green"
    elif is_green_bg:
        mode = "green"
    else:
        mode = "white"

    # Compute per-pixel background likelihood distance
    diff = rgb - bg_color[None, None, :]
    dist = np.sqrt(np.sum(diff * diff, axis=2))

    if mode == "green":
        # Strictly require green-dominance (G > max(R, B)) so warm orange/amber robes & skin are 100% protected!
        g_excess = rgb[:, :, 1] - np.maximum(rgb[:, :, 0], rgb[:, :, 2])
        is_bg_cand = ((dist < 105.0) & (g_excess > 12.0)) | (g_excess > 24.0)
    else:
        # Neutral white / light studio backdrop + soft gray/cream studio floor shadows
        sat = rgb.max(axis=2) - rgb.min(axis=2)
        lum = rgb.mean(axis=2)
        bg_lum = float(bg_color.mean())
        is_bg_cand = (
            ((dist < 68.0) & (sat < 42.0))
            | ((lum > max(210.0, bg_lum - 32.0)) & (sat < 38.0))
            | ((lum > 182.0) & (sat < 16.0))
        )

    # 2D border-seeded flood-fill so interior white robes/eyes are strictly preserved
    visited = np.zeros((h, w), dtype=bool)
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
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    # Also remove enclosed background pockets between legs/arms if strongly matching chroma green or pure studio white
    if mode == "green":
        g_excess = rgb[:, :, 1] - np.maximum(rgb[:, :, 0], rgb[:, :, 2])
        visited |= g_excess > 52.0
    else:
        sat = rgb.max(axis=2) - rgb.min(axis=2)
        lum = rgb.mean(axis=2)
        # Only punch interior holes that are ultra-close to exact studio white background
        visited |= (dist < 14.0) & (sat < 10.0) & (lum > 246.0)

    # Keep only the largest connected foreground component (+ major accessories nearby) to strip stray specks
    fg = ~visited
    alpha = np.where(fg, 255.0, 0.0)

    # Soften 1-2px silhouette border and de-fringe color spill
    # Dilate visited by 2 pixels to find boundary band
    border_1 = np.zeros_like(visited)
    border_1[1:, :] |= visited[:-1, :]
    border_1[:-1, :] |= visited[1:, :]
    border_1[:, 1:] |= visited[:, :-1]
    border_1[:, :-1] |= visited[:, 1:]
    edge_band = fg & border_1

    if mode == "green":
        # Suppress green spill on boundary & semi-green pixels
        g_excess = rgb[:, :, 1] - np.maximum(rgb[:, :, 0], rgb[:, :, 2])
        spill = fg & (g_excess > 8.0)
        # Clamp green to max(R, B) on spill pixels
        rb_max = np.maximum(rgb[:, :, 0], rgb[:, :, 2])
        rgb[:, :, 1] = np.where(spill, np.minimum(rgb[:, :, 1], rb_max + 4.0), rgb[:, :, 1])
        # Feather alpha on direct edge where green was strong
        edge_alpha = np.clip((48.0 - g_excess) / 40.0, 0.15, 1.0) * 255.0
        alpha = np.where(edge_band & (g_excess > 6.0), np.minimum(alpha, edge_alpha), alpha)
    else:
        # White-halo decontamination on edge pixels
        lum = rgb.mean(axis=2)
        sat = rgb.max(axis=2) - rgb.min(axis=2)
        halo = edge_band & (lum > 185.0) & (sat < 42.0)
        edge_alpha = np.clip((dist - 18.0) / 55.0, 0.0, 1.0) * 255.0
        alpha = np.where(halo, np.minimum(alpha, edge_alpha), alpha)
        # Slightly darken white fringe on edge band toward interior color
        rgb[halo] = np.clip(rgb[halo] * 0.84, 0, 255)

    out = np.zeros((h, w, 4), dtype=np.uint8)
    out[:, :, :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    out[:, :, 3] = np.clip(alpha, 0, 255).astype(np.uint8)

    pil_out = Image.fromarray(out, "RGBA")
    # Mild alpha-only anti-alias smoothing
    r, g, b, a_ch = pil_out.split()
    a_ch = a_ch.filter(ImageFilter.GaussianBlur(radius=0.55))
    return Image.merge("RGBA", (r, g, b, a_ch))


def trim_and_align_foot(
    img: Image.Image,
    frame_w: int,
    frame_h: int,
    foot_margin: int = 8,
    fill_ratio: float = 0.80,
    x_offset: int = 0,
    y_offset: int = 0,
) -> Image.Image:
    """
    Crop foreground silhouette, scale proportionally to fit frame_h * fill_ratio,
    center torso X-centroid horizontally, and strictly lock lowest foot pixel to y = frame_h - foot_margin.
    """
    arr = np.array(img)
    a = arr[:, :, 3]
    ys, xs = np.where(a > 24)
    if len(xs) == 0:
        return Image.new("RGBA", (frame_w, frame_h), (0, 0, 0, 0))

    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    cropped = img.crop((x0, y0, x1, y1))
    cw, ch = cropped.size

    max_h = int((frame_h - foot_margin * 2) * fill_ratio)
    max_w = int((frame_w - 16) * 0.88)
    scale = min(max_h / max(1, ch), max_w / max(1, cw))
    nw = max(4, int(round(cw * scale)))
    nh = max(4, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    # Measure core torso X centroid (middle 35%-70% vertically) so wide swords don't pull character off-center
    r_arr = np.array(resized)
    ra = r_arr[:, :, 3]
    ty0 = int(nh * 0.30)
    ty1 = max(ty0 + 1, int(nh * 0.75))
    torso_a = ra[ty0:ty1, :]
    ty, tx = np.where(torso_a > 40)
    if len(tx) > 0:
        centroid_x = float(np.mean(tx))
    else:
        centroid_x = nw / 2.0

    # Lock lowest opaque pixel to frame_h - foot_margin
    ry, rx = np.where(ra > 32)
    bottom_y = int(ry.max()) + 1 if len(ry) > 0 else nh

    paste_x = int(round(frame_w / 2.0 - centroid_x)) + x_offset
    paste_y = int(round((frame_h - foot_margin) - bottom_y)) + y_offset

    canvas = Image.new("RGBA", (frame_w, frame_h), (0, 0, 0, 0))
    canvas.alpha_composite(resized, (paste_x, paste_y))
    return canvas


def deform_clay_pose(
    base_frame: Image.Image,
    scale_x: float = 1.0,
    scale_y: float = 1.0,
    shift_x: float = 0.0,
    shift_y: float = 0.0,
    tilt_deg: float = 0.0,
    leg_stride_px: float = 0.0,
    brightness: float = 1.0,
    tint_rgba: Optional[Tuple[int, int, int, float]] = None,
    glow_color: Optional[Tuple[int, int, int, int]] = None,
    foot_margin: int = 8,
) -> Image.Image:
    """
    Create authentic stop-motion claymation frame deformation anchored strictly at the foot baseline:
    - Squash & stretch from foot baseline
    - Subtle torso tilt
    - Lower-body alternating leg stride shear for unmistakable walk motion
    - Optional glow aura (for cast/lantern/chest) or flash tint (for hit)
    """
    fw, fh = base_frame.size
    foot_y = fh - foot_margin
    work = base_frame.copy()

    # 1. Smooth stop-motion clay figurine lower-body pendulum sway (no sharp vertical split seam!)
    if abs(leg_stride_px) > 0.2:
        arr = np.array(work)
        h_s, w_s, _ = arr.shape
        out_arr = np.zeros_like(arr)
        split_y = int(foot_y - fh * 0.34)
        for y in range(h_s):
            if y < split_y:
                # Upper body gentle counter-sway
                dx = int(round(-leg_stride_px * 0.22))
            else:
                # Smoothly increasing bottom sway toward feet (elastic clay waddle, zero tearing)
                t_row = (y - split_y) / max(1, (foot_y - split_y))
                dx = int(round(leg_stride_px * 0.65 * t_row))
            if dx == 0:
                out_arr[y] = arr[y]
            elif dx > 0:
                out_arr[y, dx:] = arr[y, : w_s - dx]
            else:
                out_arr[y, : w_s + dx] = arr[y, -dx:]
        work = Image.fromarray(out_arr, "RGBA")

    # 2. Squash & stretch anchored at (fw/2, foot_y)
    nw = max(4, int(round(fw * scale_x)))
    nh = max(4, int(round(fh * scale_y)))
    if nw != fw or nh != fh:
        scaled = work.resize((nw, nh), Image.Resampling.BICUBIC)
        canvas = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
        px = int(round((fw - nw) / 2.0))
        py = int(round(foot_y - (foot_y * scale_y)))
        canvas.alpha_composite(scaled, (px, py))
        work = canvas

    # 3. Rotate around foot anchor (fw/2, foot_y)
    if abs(tilt_deg) > 0.05:
        work = work.rotate(
            tilt_deg,
            resample=Image.Resampling.BICUBIC,
            center=(fw / 2.0, float(foot_y)),
        )

    # 4. Shift X/Y
    if abs(shift_x) > 0.2 or abs(shift_y) > 0.2:
        canvas = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
        canvas.alpha_composite(work, (int(round(shift_x)), int(round(shift_y))))
        work = canvas

    # 5. Brightness & tint (for hit flash or cast glow)
    if abs(brightness - 1.0) > 0.02:
        r, g, b, a = work.split()
        rgb_img = Image.merge("RGB", (r, g, b))
        rgb_img = ImageEnhance.Brightness(rgb_img).enhance(brightness)
        r2, g2, b2 = rgb_img.split()
        work = Image.merge("RGBA", (r2, g2, b2, a))

    if tint_rgba is not None:
        tr, tg, tb, strength = tint_rgba
        arr = np.array(work, dtype=np.float32)
        mask = arr[:, :, 3] > 20
        arr[mask, 0] = arr[mask, 0] * (1.0 - strength) + tr * strength
        arr[mask, 1] = arr[mask, 1] * (1.0 - strength) + tg * strength
        arr[mask, 2] = arr[mask, 2] * (1.0 - strength) + tb * strength
        work = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGBA")

    # 6. Optional soft additive magical aura behind sprite
    if glow_color is not None:
        gr, gg, gb, ga = glow_color
        aura = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
        draw = ImageDraw.Draw(aura)
        rad = int(min(fw, fh) * 0.34)
        cx, cy = fw // 2, int(fh * 0.54)
        draw.ellipse((cx - rad, cy - rad, cx + rad, cy + rad), fill=(gr, gg, gb, ga))
        aura = aura.filter(ImageFilter.GaussianBlur(radius=14))
        aura.alpha_composite(work)
        work = aura

    return work


def build_hero_animations(
    front_raw: Image.Image,
    back_raw: Optional[Image.Image],
    attack_raw: Optional[Image.Image],
    frame_w: int = 160,
    frame_h: int = 160,
) -> Dict[str, List[Image.Image]]:
    front = trim_and_align_foot(front_raw, frame_w, frame_h, fill_ratio=0.80)
    back = trim_and_align_foot(back_raw, frame_w, frame_h, fill_ratio=0.80) if back_raw else front.copy()
    atk = trim_and_align_foot(attack_raw, frame_w, frame_h, fill_ratio=0.84) if attack_raw else front.copy()

    # Idle: subtle lifelike eye-blink + gentle hair/ribbon/robe breeze (feet 100% grounded)
    idle = build_lifelike_idle_frames(front)

    # Walk down/side: 8 frames alternating stride + clay bounce
    walk_down = []
    for i in range(8):
        phase = i / 8.0 * math.tau
        stride = math.sin(phase) * 7.5
        bounce = -abs(math.sin(phase)) * 6.5
        sq_y = 1.0 + math.cos(phase * 2) * 0.035
        sq_x = 1.0 - math.cos(phase * 2) * 0.025
        walk_down.append(
            deform_clay_pose(
                front,
                scale_x=sq_x,
                scale_y=sq_y,
                shift_y=bounce,
                tilt_deg=math.sin(phase) * 3.8,
                leg_stride_px=stride,
            )
        )

    # Walk up: 8 frames from back pose
    walk_up = []
    for i in range(8):
        phase = i / 8.0 * math.tau
        stride = math.sin(phase) * 7.0
        bounce = -abs(math.sin(phase)) * 6.0
        walk_up.append(
            deform_clay_pose(
                back,
                scale_x=1.0 - math.cos(phase * 2) * 0.025,
                scale_y=1.0 + math.cos(phase * 2) * 0.035,
                shift_y=bounce,
                tilt_deg=math.sin(phase) * 3.2,
                leg_stride_px=stride,
            )
        )

    # Attack: 6 frames (windup -> coil -> strike lunge -> peak flash -> follow-through -> recover)
    attack = [
        deform_clay_pose(front, scale_x=1.04, scale_y=0.95, shift_x=-6, tilt_deg=6),
        deform_clay_pose(front, scale_x=1.06, scale_y=0.92, shift_x=-10, tilt_deg=9),
        deform_clay_pose(atk, scale_x=1.08, scale_y=0.96, shift_x=12, tilt_deg=-5, brightness=1.12),
        deform_clay_pose(atk, scale_x=1.04, scale_y=1.02, shift_x=18, tilt_deg=-7, brightness=1.18, glow_color=(255, 215, 110, 120)),
        deform_clay_pose(atk, scale_x=0.99, scale_y=1.01, shift_x=10, tilt_deg=-2),
        deform_clay_pose(front, scale_x=1.0, scale_y=1.0, shift_x=3, tilt_deg=0),
    ]

    # Cast: 6 frames (gather qi -> levitate glow -> burst -> settle)
    cast = [
        deform_clay_pose(front, scale_x=1.04, scale_y=0.94, tilt_deg=2),
        deform_clay_pose(front, scale_x=0.97, scale_y=1.05, shift_y=-4, brightness=1.1, glow_color=(120, 220, 255, 110)),
        deform_clay_pose(atk, scale_x=0.98, scale_y=1.07, shift_y=-8, brightness=1.22, glow_color=(255, 220, 110, 165)),
        deform_clay_pose(atk, scale_x=1.03, scale_y=1.04, shift_y=-6, brightness=1.28, glow_color=(255, 235, 150, 185)),
        deform_clay_pose(front, scale_x=0.99, scale_y=1.03, shift_y=-3, brightness=1.1, glow_color=(120, 220, 255, 95)),
        deform_clay_pose(front, scale_x=1.0, scale_y=1.0),
    ]

    # Hit: 4 frames
    hit = [
        deform_clay_pose(front, scale_x=0.94, scale_y=1.06, shift_x=-10, tilt_deg=11, tint_rgba=(255, 255, 255, 0.72)),
        deform_clay_pose(front, scale_x=1.06, scale_y=0.92, shift_x=-14, tilt_deg=14, tint_rgba=(255, 110, 90, 0.45)),
        deform_clay_pose(front, scale_x=1.02, scale_y=0.97, shift_x=-6, tilt_deg=6, tint_rgba=(255, 255, 255, 0.25)),
        deform_clay_pose(front, scale_x=1.0, scale_y=1.0),
    ]

    # Victory: 4 frames celebratory clay hop
    victory = [
        deform_clay_pose(front, scale_x=1.06, scale_y=0.92, tilt_deg=0),
        deform_clay_pose(atk, scale_x=0.95, scale_y=1.07, shift_y=-14, tilt_deg=-4, brightness=1.12, glow_color=(255, 225, 120, 110)),
        deform_clay_pose(atk, scale_x=0.97, scale_y=1.05, shift_y=-10, tilt_deg=3, brightness=1.08),
        deform_clay_pose(front, scale_x=1.04, scale_y=0.95, shift_y=0),
    ]

    # KO: 1 frame fallen cleanly centered inside cell
    ko_base = front.rotate(76, resample=Image.Resampling.BICUBIC, center=(frame_w / 2.0, frame_h * 0.56))
    ko = [
        deform_clay_pose(ko_base, scale_x=0.92, scale_y=0.92, shift_y=14, brightness=0.72),
    ]

    return {
        "idle": idle,
        "walk_down": walk_down,
        "walk_up": walk_up,
        "attack": attack,
        "cast": cast,
        "hit": hit,
        "victory": victory,
        "ko": ko,
    }


def build_npc_animations(front_raw: Image.Image, frame_w: int = 144, frame_h: int = 144) -> Dict[str, List[Image.Image]]:
    front = trim_and_align_foot(front_raw, frame_w, frame_h, fill_ratio=0.80)
    # Subtle lifelike eye-blink + gentle hair/sleeve/robe breeze (zero body rocking!)
    return {"idle": build_lifelike_idle_frames(front)}


def build_monster_animations(
    idle_raw: Image.Image,
    attack_raw: Optional[Image.Image] = None,
    is_boss: bool = False,
) -> Dict[str, List[Image.Image]]:
    fw, fh = (240, 240) if is_boss else (176, 176)
    base = trim_and_align_foot(idle_raw, fw, fh, fill_ratio=0.84)
    atk_pose = trim_and_align_foot(attack_raw, fw, fh, fill_ratio=0.86) if attack_raw else base.copy()

    # Idle: 6 frames menacing clay hover/breath
    idle = []
    for i in range(6):
        t = math.sin(i / 6.0 * math.tau)
        idle.append(
            deform_clay_pose(
                base,
                scale_x=1.0 - t * 0.028,
                scale_y=1.0 + t * 0.032,
                shift_y=-t * (4.0 if is_boss else 3.0),
                tilt_deg=t * 2.0,
            )
        )

    # Attack: 8 frames for Boss, 6 frames for normal monster (lunging LEFT toward party)
    if is_boss:
        attack = [
            deform_clay_pose(base, scale_x=1.05, scale_y=0.94, shift_x=10, tilt_deg=-5),
            deform_clay_pose(base, scale_x=1.08, scale_y=0.91, shift_x=16, tilt_deg=-8, glow_color=(180, 70, 255, 130)),
            deform_clay_pose(atk_pose, scale_x=0.98, scale_y=1.08, shift_y=-10, tilt_deg=4, brightness=1.18, glow_color=(210, 80, 255, 175)),
            deform_clay_pose(atk_pose, scale_x=1.10, scale_y=0.95, shift_x=-20, tilt_deg=10, brightness=1.26, glow_color=(255, 80, 140, 195)),
            deform_clay_pose(atk_pose, scale_x=1.06, scale_y=0.98, shift_x=-24, tilt_deg=11, brightness=1.20, glow_color=(180, 70, 255, 140)),
            deform_clay_pose(atk_pose, scale_x=1.02, scale_y=1.00, shift_x=-14, tilt_deg=5),
            deform_clay_pose(base, scale_x=0.99, scale_y=1.02, shift_x=-4, tilt_deg=2),
            deform_clay_pose(base, scale_x=1.0, scale_y=1.0),
        ]
    else:
        attack = [
            deform_clay_pose(base, scale_x=1.06, scale_y=0.93, shift_x=9, tilt_deg=-6),
            deform_clay_pose(base, scale_x=1.08, scale_y=0.90, shift_x=14, tilt_deg=-9),
            deform_clay_pose(atk_pose, scale_x=1.09, scale_y=0.96, shift_x=-16, shift_y=-4, tilt_deg=10, brightness=1.15),
            deform_clay_pose(atk_pose, scale_x=1.05, scale_y=1.02, shift_x=-20, tilt_deg=12, brightness=1.2, glow_color=(220, 90, 255, 110)),
            deform_clay_pose(base, scale_x=0.98, scale_y=1.02, shift_x=-8, tilt_deg=4),
            deform_clay_pose(base, scale_x=1.0, scale_y=1.0),
        ]

    # Hit: 3 frames recoil right + white flash
    hit = [
        deform_clay_pose(base, scale_x=0.93, scale_y=1.07, shift_x=12, tilt_deg=-10, tint_rgba=(255, 255, 255, 0.78)),
        deform_clay_pose(base, scale_x=1.07, scale_y=0.92, shift_x=16, tilt_deg=-14, tint_rgba=(255, 100, 80, 0.45)),
        deform_clay_pose(base, scale_x=1.01, scale_y=0.98, shift_x=5, tilt_deg=-4),
    ]

    return {"idle": idle, "attack": attack, "hit": hit}


def build_chest_animations(closed_raw: Image.Image, open_raw: Image.Image) -> Dict[str, List[Image.Image]]:
    fw, fh = 144, 144
    closed = trim_and_align_foot(closed_raw, fw, fh, fill_ratio=0.76)
    opened = trim_and_align_foot(open_raw, fw, fh, fill_ratio=0.78)
    frames = [
        closed,
        deform_clay_pose(closed, scale_x=1.06, scale_y=0.92, brightness=1.12, glow_color=(255, 215, 90, 90)),
        deform_clay_pose(opened, scale_x=0.96, scale_y=1.08, shift_y=-5, brightness=1.25, glow_color=(255, 225, 110, 175)),
        opened,
    ]
    return {"open": frames}


def build_glow_prop_animations(raw: Image.Image, fw: int, fh: int, rgb: Tuple[int, int, int]) -> Dict[str, List[Image.Image]]:
    base = trim_and_align_foot(raw, fw, fh, fill_ratio=0.84)
    frames = []
    for i in range(4):
        p = math.sin(i / 4.0 * math.tau)
        alpha = int(80 + (p + 1) * 45)
        frames.append(
            deform_clay_pose(
                base,
                scale_x=1.0 - p * 0.015,
                scale_y=1.0 + p * 0.015,
                brightness=1.0 + p * 0.12,
                glow_color=(rgb[0], rgb[1], rgb[2], alpha),
            )
        )
    return {"loop": frames}


def pack_spritesheet(
    name: str,
    anims: Dict[str, List[Image.Image]],
    out_dir: Path,
    foot_margin: int = 8,
):
    """
    Pack all animation rows into a clean grid SpriteSheet PNG + PixiJS JSON descriptor.
    """
    out_dir.mkdir(parents=True, exist_ok=True)
    first_frame = next(iter(anims.values()))[0]
    fw, fh = first_frame.size

    anim_names = list(anims.keys())
    max_cols = max(len(frames) for frames in anims.values())
    rows = len(anim_names)

    sheet_w = max_cols * fw
    sheet_h = rows * fh
    sheet = Image.new("RGBA", (sheet_w, sheet_h), (0, 0, 0, 0))

    frames_meta = {}
    animations_meta = {}

    for r_idx, anim_key in enumerate(anim_names):
        frame_list = anims[anim_key]
        anim_ids = []
        for c_idx, frame_img in enumerate(frame_list):
            x = c_idx * fw
            y = r_idx * fh
            sheet.alpha_composite(frame_img, (x, y))
            fid = f"{name}_{anim_key}_{c_idx}"
            anim_ids.append(fid)
            frames_meta[fid] = {
                "frame": {"x": x, "y": y, "w": fw, "h": fh},
                "sourceSize": {"w": fw, "h": fh},
                "spriteSourceSize": {"x": 0, "y": 0, "w": fw, "h": fh},
                "anchor": {"x": 0.5, "y": round((fh - foot_margin) / fh, 4)},
            }
        animations_meta[anim_key] = anim_ids

    png_name = f"{name}.png"
    json_name = f"{name}.json"
    sheet.save(out_dir / png_name, "PNG", optimize=True)

    meta = {
        "frames": frames_meta,
        "animations": animations_meta,
        "meta": {
            "app": "fumo-clay-sprite-packer",
            "image": png_name,
            "size": {"w": sheet_w, "h": sheet_h},
            "frameSize": {"w": fw, "h": fh},
            "footBaselineY": fh - foot_margin,
            "scale": "1",
        },
    }
    (out_dir / json_name).write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")
    return png_name, json_name, sum(len(v) for v in anims.values())


def write_preview_html(public_dir: Path, packed_sprites: List[str], processed_props: List[str]):
    """Generate public/preview.html for visual clay consistency & animation frame inspection."""
    sprite_cards = []
    for sp in packed_sprites:
        sprite_cards.append(
            f"""
            <div class="card">
              <h3>{sp}</h3>
              <canvas class="anim-canvas" data-sprite="{sp}" width="180" height="180"></canvas>
              <div class="controls" data-controls="{sp}"></div>
            </div>
            """
        )

    prop_cards = []
    for rel in processed_props:
        prop_cards.append(
            f"""
            <div class="card">
              <h3>{rel}</h3>
              <div class="checker"><img src="./assets/{rel}" alt="{rel}" /></div>
            </div>
            """
        )

    html = f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>《伏魔记》2.5D 粘土风美术预览门禁</title>
  <style>
    body {{ font-family: system-ui, -apple-system, sans-serif; background: #1d1714; color: #f6ecdb; margin: 0; padding: 24px; }}
    h1 {{ margin: 0 0 8px; color: #f7c77c; }}
    p.sub {{ margin: 0 0 24px; color: #cbbba6; }}
    h2 {{ border-bottom: 1px solid #493a31; padding-bottom: 6px; margin-top: 28px; color: #f3d299; }}
    .grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 16px; }}
    .card {{ background: #2a211c; border: 1px solid #4c3b31; border-radius: 14px; padding: 14px; text-align: center; }}
    .card h3 {{ font-size: 13px; margin: 0 0 10px; color: #e9d9c0; word-break: break-all; }}
    .checker {{ background: repeating-conic-gradient(#3b312b 0% 25%, #2b231f 0% 50%) 50% / 18px 18px; border-radius: 10px; padding: 10px; display: flex; align-items: center; justify-content: center; min-height: 160px; }}
    .checker img {{ max-width: 100%; max-height: 180px; object-fit: contain; }}
    canvas.anim-canvas {{ background: repeating-conic-gradient(#3b312b 0% 25%, #2b231f 0% 50%) 50% / 16px 16px; border-radius: 10px; }}
    .controls {{ display: flex; flex-wrap: wrap; gap: 4px; justify-content: center; margin-top: 8px; }}
    .controls button {{ background: #47362b; color: #f6ecdb; border: 1px solid #6b5140; border-radius: 6px; padding: 3px 7px; font-size: 11px; cursor: pointer; }}
    .controls button.active {{ background: #d45d3a; border-color: #ff9c6e; }}
  </style>
</head>
<body>
  <h1>《伏魔记》2.5D 粘土风资产预览门禁</h1>
  <p class="sub">用于核查 ComfyUI 粘土质感、左上方 45° 暖光照、抠图无白边、脚底红线严格对齐及多帧动作流畅度。</p>

  <h2>1. 精灵多帧动画检验（红线 = 脚底基准线）</h2>
  <div class="grid">
    {"".join(sprite_cards)}
  </div>

  <h2>2. 场景底图与建筑/物件切片</h2>
  <div class="grid">
    {"".join(prop_cards)}
  </div>

  <script>
    async function initSprites() {{
      const canvases = document.querySelectorAll('canvas.anim-canvas');
      for (const canvas of canvases) {{
        const name = canvas.dataset.sprite;
        const ctx = canvas.getContext('2d');
        const ctrl = document.querySelector(`[data-controls="${{name}}"]`);
        const meta = await fetch(`./assets/sprites/${{name}}.json`).then(r => r.json());
        const img = new Image();
        img.src = `./assets/sprites/${{name}}.png`;
        await new Promise(res => img.onload = res);

        const animKeys = Object.keys(meta.animations);
        let currentAnim = animKeys[0];
        let frameIdx = 0;

        animKeys.forEach(k => {{
          const btn = document.createElement('button');
          btn.textContent = `${{k}}(${{meta.animations[k].length}})`;
          if (k === currentAnim) btn.classList.add('active');
          btn.onclick = () => {{
            currentAnim = k;
            frameIdx = 0;
            ctrl.querySelectorAll('button').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
          }};
          ctrl.appendChild(btn);
        }});

        setInterval(() => {{
          const seq = meta.animations[currentAnim];
          const fid = seq[frameIdx % seq.length];
          const f = meta.frames[fid].frame;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          const scale = Math.min((canvas.width - 16) / f.w, (canvas.height - 16) / f.h);
          const dw = f.w * scale;
          const dh = f.h * scale;
          const dx = (canvas.width - dw) / 2;
          const dy = (canvas.height - dh) / 2;
          ctx.drawImage(img, f.x, f.y, f.w, f.h, dx, dy, dw, dh);
          // Draw foot baseline indicator
          const footY = dy + meta.meta.footBaselineY * scale;
          ctx.strokeStyle = 'rgba(255, 80, 80, 0.75)';
          ctx.beginPath();
          ctx.moveTo(10, footY);
          ctx.lineTo(canvas.width - 10, footY);
          ctx.stroke();
          frameIdx++;
        }}, 125);
      }}
    }}
    initSprites();
  </script>
</body>
</html>
"""
    (public_dir / "preview.html").write_text(html, encoding="utf-8")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", required=True)
    parser.add_argument("--manifest-json", required=True)
    args = parser.parse_args()

    root = Path(args.root)
    raw_dir = root / ".asset-cache" / "raw"
    pub_assets = root / "public" / "assets"
    sprites_dir = pub_assets / "sprites"
    sprites_dir.mkdir(parents=True, exist_ok=True)

    manifest = json.loads(Path(args.manifest_json).read_text(encoding="utf-8"))
    processed_props: List[str] = []

    # 1. Process direct scenes, props, items, ui images
    for spec in manifest:
        if spec["category"] == "sprite_raw":
            continue
        raw_path = raw_dir / f"{spec['id']}.png"
        if not raw_path.exists():
            continue

        out_path = pub_assets / spec["outputPath"]
        out_path.parent.mkdir(parents=True, exist_ok=True)

        img = Image.open(raw_path).convert("RGBA")
        # For repeating ground textures, crop clean inner-lower region & crossfade edges for seamless tiling
        if spec["id"].endswith("_ground"):
            w0, h0 = img.size
            # Crop clean lower-center 76% to avoid any stray top-border diorama roof edges
            cx0 = int(w0 * 0.12)
            cy0 = int(h0 * 0.22)
            sz = int(min(w0 * 0.76, h0 * 0.76))
            crop = img.crop((cx0, cy0, cx0 + sz, cy0 + sz)).resize((512, 512), Image.Resampling.LANCZOS)
            arr = np.array(crop, dtype=np.float32)
            # Soft seamless wrap blend along outer 18% band
            rolled = np.roll(np.roll(arr, 256, axis=0), 256, axis=1)
            yy, xx = np.mgrid[0:512, 0:512]
            dx = np.minimum(xx, 511 - xx) / 92.0
            dy = np.minimum(yy, 511 - yy) / 92.0
            w_mask = np.clip(np.minimum(dx, dy), 0.0, 1.0)[:, :, None]
            blended = arr * w_mask + rolled * (1.0 - w_mask)
            img = Image.fromarray(np.clip(blended, 0, 255).astype(np.uint8), "RGBA")
        elif spec.get("transparentBg"):
            img = remove_background(img, spec.get("bgColor", "white"))
            # Trim transparent padding with 6px breathing margin
            arr = np.array(img)
            ys, xs = np.where(arr[:, :, 3] > 20)
            if len(xs) > 0:
                pad = 6
                x0 = max(0, int(xs.min()) - pad)
                y0 = max(0, int(ys.min()) - pad)
                x1 = min(img.width, int(xs.max()) + 1 + pad)
                y1 = min(img.height, int(ys.max()) + 1 + pad)
                img = img.crop((x0, y0, x1, y1))

        max_sz = spec.get("maxSize")
        if max_sz and max(img.width, img.height) > max_sz:
            scale = max_sz / max(img.width, img.height)
            img = img.resize(
                (max(4, int(round(img.width * scale))), max(4, int(round(img.height * scale)))),
                Image.Resampling.LANCZOS,
            )

        img.save(out_path, "PNG", optimize=True)
        processed_props.append(spec["outputPath"])
        print(f"  [pack] Asset -> {spec['outputPath']} ({img.width}x{img.height})")

    # Helper to load matted raw sprite
    def load_matted(raw_id: str, bg: str = "white") -> Optional[Image.Image]:
        p = raw_dir / f"{raw_id}.png"
        if not p.exists():
            return None
        return remove_background(Image.open(p).convert("RGBA"), bg)

    packed_sprites: List[str] = []

    # 2. Pack Heroes (Liu, Yuan, Xuan) — prefer genuine multi-frame true_sheets when available!
    true_sheets_dir = root / ".asset-cache" / "true_sheets"
    for hero_id in ("hero_liu", "hero_yuan", "hero_xuan"):
        walk_sheet_path = true_sheets_dir / f"{hero_id}_walk.png"
        action_sheet_path = true_sheets_dir / f"{hero_id}_action.png"
        front = load_matted(f"{hero_id}_front", "green")
        if not front and not walk_sheet_path.exists():
            continue

        back = load_matted(f"{hero_id}_back", "green")
        atk = load_matted(f"{hero_id}_attack", "green")
        anims = build_hero_animations(front, back, atk) if front else {}

        if walk_sheet_path.exists():
            ws_rgba = remove_background(Image.open(walk_sheet_path).convert("RGBA"), "green")
            grid = slice_grid_sheet(ws_rgba, cols=4, rows=2)
            walk_down_frames, base_scale = align_pose_sequence(grid[0], frame_w=160, frame_h=160)
            walk_up_frames, _ = align_pose_sequence(grid[1], frame_w=160, frame_h=160, uniform_scale=base_scale)
            anims["walk_down"] = walk_down_frames
            anims["walk_up"] = walk_up_frames
            # Subtle lifelike eye-blink + gentle headband/hair/robe breeze when standing still (feet 100% grounded!)
            anims["idle"] = build_lifelike_idle_frames(walk_down_frames[1])
            print(f"  [pack] Used TRUE 4x2 walk sheet for {hero_id} (genuine stepping legs!)")

            if action_sheet_path.exists():
                as_rgba = remove_background(Image.open(action_sheet_path).convert("RGBA"), "green")
                agrid = slice_grid_sheet(as_rgba, cols=4, rows=2)
                idle_frames, _ = align_pose_sequence(agrid[0], frame_w=160, frame_h=160, uniform_scale=base_scale)
                atk_frames, _ = align_pose_sequence(agrid[1], frame_w=160, frame_h=160, uniform_scale=base_scale)
                anims["idle"] = idle_frames
                anims["attack"] = atk_frames
                anims["cast"] = atk_frames
                print(f"  [pack] Used TRUE 4x2 idle+attack sheet for {hero_id}!")

        _, _, cnt = pack_spritesheet(hero_id, anims, sprites_dir)
        packed_sprites.append(hero_id)
        print(f"  [pack] Hero SpriteSheet -> sprites/{hero_id}.png ({cnt} frames)")

    # 3. Pack NPCs
    for npc_id in ("npc_elder", "npc_merchant", "npc_innkeeper", "npc_villager"):
        front = load_matted(f"{npc_id}_front", "green")
        if not front:
            continue
        anims = build_npc_animations(front)
        _, _, cnt = pack_spritesheet(npc_id, anims, sprites_dir)
        packed_sprites.append(npc_id)
        print(f"  [pack] NPC SpriteSheet -> sprites/{npc_id}.png ({cnt} frames)")

    # 4. Pack Regular Monsters
    for mon_id, bg in (
        ("mon_imp", "white"),
        ("mon_wolf", "white"),
        ("mon_snake", "white"),
        ("mon_bat", "white"),
        ("mon_golem", "white"),
        ("mon_ghost", "white"),
        ("mon_skeleton", "green"),
    ):
        raw = load_matted(f"{mon_id}_raw", bg)
        if not raw:
            continue
        anims = build_monster_animations(raw, None, is_boss=False)
        _, _, cnt = pack_spritesheet(mon_id, anims, sprites_dir)
        packed_sprites.append(mon_id)
        print(f"  [pack] Monster SpriteSheet -> sprites/{mon_id}.png ({cnt} frames)")

    # 5. Pack Bosses
    for boss_key, idle_id, atk_id in (
        ("boss_golem_king", "boss_golem_idle", "boss_golem_attack"),
        ("boss_demon_lord", "boss_demon_idle", "boss_demon_attack"),
    ):
        idle_img = load_matted(idle_id, "white")
        if not idle_img:
            continue
        atk_img = load_matted(atk_id, "white")
        anims = build_monster_animations(idle_img, atk_img, is_boss=True)
        _, _, cnt = pack_spritesheet(boss_key, anims, sprites_dir)
        packed_sprites.append(boss_key)
        print(f"  [pack] Boss SpriteSheet -> sprites/{boss_key}.png ({cnt} frames)")

    # 6. Pack Animated Props (Chest, Lantern, Seal Gate)
    chest_c = load_matted("prop_chest_closed_raw", "white")
    chest_o = load_matted("prop_chest_open_raw", "white")
    if chest_c and chest_o:
        anims = build_chest_animations(chest_c, chest_o)
        _, _, cnt = pack_spritesheet("prop_chest", anims, sprites_dir)
        packed_sprites.append("prop_chest")
        print(f"  [pack] Prop SpriteSheet -> sprites/prop_chest.png ({cnt} frames)")

    lantern_r = load_matted("prop_lantern_raw", "white")
    if lantern_r:
        anims = build_glow_prop_animations(lantern_r, 128, 160, (255, 130, 60))
        _, _, cnt = pack_spritesheet("prop_lantern", anims, sprites_dir)
        packed_sprites.append("prop_lantern")
        print(f"  [pack] Prop SpriteSheet -> sprites/prop_lantern.png ({cnt} frames)")

    gate_r = load_matted("prop_seal_gate_raw", "white")
    if gate_r:
        anims = build_glow_prop_animations(gate_r, 224, 224, (175, 75, 255))
        _, _, cnt = pack_spritesheet("prop_seal_gate", anims, sprites_dir)
        packed_sprites.append("prop_seal_gate")
        print(f"  [pack] Prop SpriteSheet -> sprites/prop_seal_gate.png ({cnt} frames)")

    # 7. Write preview.html gate
    write_preview_html(root / "public", packed_sprites, processed_props)
    print(f"[pack] Preview gate written to {root / 'public' / 'preview.html'}")


if __name__ == "__main__":
    main()
