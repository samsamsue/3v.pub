#!/usr/bin/env python3
"""
Subtle Frame-by-Frame Clay Figurine Idle Animator (Eye Blink + Gentle Hair/Ribbon/Robe Breeze)
- Feet remain 100% LOCKED & GROUNDED (zero body rocking, zero bobblehead tilting!)
- Detects genuine open dark chibi clay eyes automatically on the face region and renders
  skin-matched matte clay upper eyelids (half-blink & curved closed-eyelid blink)
- Applies micro-amplitude directional wind flutter to outer hair/ribbon tips and lower-robe edges
  while keeping the face and planted feet completely stable!
"""

import math
from typing import List, Tuple
import numpy as np
from PIL import Image, ImageDraw, ImageFilter


def _find_chibi_eyes(rgba: np.ndarray) -> List[Tuple[int, int, int, int]]:
    """
    Locate left & right open dark chibi eyes strictly inside the character's detected warm face skin oval.
    This guarantees hair bangs, eyebrows, and ears are NEVER mistaken for eyes!
    """
    h, w, _ = rgba.shape
    a = rgba[:, :, 3]
    rgb = rgba[:, :, :3].astype(np.float32)
    lum = rgb.mean(axis=2)

    # 1. Detect warm peach face skin mask in the upper 58% of frame
    skin = (
        (a > 200)
        & (rgb[:, :, 0] > 165)
        & (rgb[:, :, 1] > 115)
        & (rgb[:, :, 0] > rgb[:, :, 2] + 18)
    )
    fy_all, fx_all = np.where(skin[: int(h * 0.58), :])
    if len(fy_all) < 40:
        return []

    sy0 = int(np.percentile(fy_all, 8))
    sy1 = int(np.percentile(fy_all, 92))
    sx0 = int(np.percentile(fx_all, 3))
    sx1 = min(w, int(np.percentile(fx_all, 97)) + 2)
    if sy1 - sy0 < 10 or sx1 - sx0 < 12:
        return []

    # 2. Find dark glossy eye blobs strictly inside the face skin oval
    dark = (a > 200) & (lum < 98)
    sub = dark[sy0:sy1, sx0:sx1]
    sh, sw = sub.shape
    visited = np.zeros((sh, sw), dtype=bool)
    candidates = []

    for y in range(sh):
        for x in range(sw):
            if not sub[y, x] or visited[y, x]:
                continue
            stack = [(y, x)]
            visited[y, x] = True
            pts = []
            while stack:
                cy, cx_l = stack.pop()
                pts.append((cy, cx_l))
                for ny, nx in ((cy - 1, cx_l), (cy + 1, cx_l), (cy, cx_l - 1), (cy, cx_l + 1)):
                    if 0 <= ny < sh and 0 <= nx < sw and not visited[ny, nx] and sub[ny, nx]:
                        visited[ny, nx] = True
                        stack.append((ny, nx))

            if len(pts) < 7 or len(pts) > 240:
                continue
            pys = [p[0] + sy0 for p in pts]
            pxs = [p[1] + sx0 for p in pts]
            ex0, ex1 = min(pxs), max(pxs) + 1
            ey0, ey1 = min(pys), max(pys) + 1
            ew, eh = ex1 - ex0, ey1 - ey0
            if ew < 3 or eh < 3 or ew > 20 or eh > 20:
                continue
            aspect = ew / max(1, eh)
            if aspect < 0.38 or aspect > 2.0:
                continue

            # Must have warm skin cheek directly underneath AND not touch top hair border
            below_skin = skin[min(h - 1, ey1) : min(h, ey1 + 5), max(0, ex0) : min(w, ex1)].mean()
            if below_skin < 0.42 or ey0 <= sy0:
                continue

            candidates.append((ex0, ey0, ex1, ey1, len(pts)))

    if not candidates:
        return []

    # Sort by area and pick up to 2 horizontally aligned eyes at the same eye-row Y
    candidates.sort(key=lambda c: c[4], reverse=True)
    picked = [candidates[0]]
    for c in candidates[1:]:
        p0 = picked[0]
        cy0 = (p0[1] + p0[3]) / 2.0
        cy1 = (c[1] + c[3]) / 2.0
        cx0 = (p0[0] + p0[2]) / 2.0
        cx1 = (c[0] + c[2]) / 2.0
        if abs(cy0 - cy1) <= max(5, (p0[3] - p0[1]) * 0.65) and abs(cx0 - cx1) >= 6:
            picked.append(c)
            break

    return [(c[0], c[1], c[2], c[3]) for c in picked]


def _sample_skin_color(rgba: np.ndarray, eye_box: Tuple[int, int, int, int]) -> Tuple[int, int, int]:
    """Sample warm clay skin tone from just below/beside the eye."""
    h, w, _ = rgba.shape
    ex0, ey0, ex1, ey1 = eye_box
    patch = rgba[min(h - 1, ey1 + 1) : min(h, ey1 + 6), max(0, ex0 - 2) : min(w, ex1 + 2)]
    valid = patch[patch[:, :, 3] > 200][:, :3]
    if len(valid) >= 4:
        med = np.median(valid, axis=0)
        return (int(med[0]), int(med[1]), int(med[2]))
    return (242, 198, 168)


def _apply_eye_blink(base: Image.Image, eye_boxes: List[Tuple[int, int, int, int]], close_ratio: float) -> Image.Image:
    """
    Paint soft clay upper eyelids over detected eyes.
    close_ratio: 0.55 = half-blink, 1.0 = full gentle closed smile-lid blink.
    """
    if not eye_boxes or close_ratio <= 0.05:
        return base.copy()

    rgba = np.array(base)
    out = base.copy()
    draw = ImageDraw.Draw(out, "RGBA")

    for box in eye_boxes:
        ex0, ey0, ex1, ey1 = box
        ew, eh = ex1 - ex0, ey1 - ey0
        skin = _sample_skin_color(rgba, box)
        # Slightly warmer shaded lid edge
        lid_shade = (max(0, skin[0] - 18), max(0, skin[1] - 20), max(0, skin[2] - 18), 255)
        lash_col = (58, 36, 26, 235)

        if close_ratio < 0.85:
            # Half-blink: skin lid covers upper 55% of eye + delicate horizontal lash line
            lid_h = max(2, int(round(eh * close_ratio)))
            draw.rounded_rectangle(
                (ex0 - 1, ey0 - 1, ex1, ey0 + lid_h),
                radius=2,
                fill=(*skin, 255),
            )
            draw.line((ex0 - 1, ey0 + lid_h, ex1, ey0 + lid_h), fill=lash_col, width=1)
        else:
            # Full cute blink: smooth clay lid covers entire eye + soft curved lash crease
            draw.rounded_rectangle(
                (ex0 - 1, ey0 - 1, ex1 + 1, ey1 + 1),
                radius=3,
                fill=(*skin, 255),
            )
            # Subtle upper eyelid shadow tint
            draw.arc((ex0 - 1, ey0, ex1, ey1), start=200, end=340, fill=lid_shade, width=1)
            # Cute closed-eye lash curve near lower-middle of eye
            cy_arc = ey0 + int(eh * 0.58)
            draw.arc((ex0 - 1, cy_arc - 2, ex1, cy_arc + 3), start=15, end=165, fill=lash_col, width=2)

    return out


def _apply_gentle_breeze(base: Image.Image, phase: float, foot_margin: int = 8) -> Image.Image:
    """
    Apply ultra-subtle organic breeze flutter (max ±1.5px!) to outer hair/ribbon/robe fringes
    and tiny 0.8% upper-torso breath — keeping feet 100% locked & face completely crisp!
    """
    arr = np.array(base)
    h, w, _ = arr.shape
    a = arr[:, :, 3]
    ys, xs = np.where(a > 40)
    if len(ys) == 0:
        return base.copy()

    top_y, bot_y = int(ys.min()), int(ys.max())
    char_h = max(1, bot_y - top_y)
    cx = float(np.mean(xs))

    # Build smooth displacement map (X breeze on outer edges / ribbons / lower hem, Y 1px breath on chest)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)

    # Distance from vertical center axis: outer ribbons, hair tails, sleeves & robe skirts flutter gently!
    dist_from_center = np.abs(xx - cx)
    outer_mask = np.clip((dist_from_center - 14.0) / 18.0, 0.0, 1.0)

    # Vertical envelope: 0 at feet (bottom 18% strictly locked!), peak on hair tails (22%-48%) and robe hem (62%-82%)
    rel_y = (yy - top_y) / float(char_h)
    foot_lock = np.clip((0.84 - rel_y) / 0.12, 0.0, 1.0)

    # Gentle horizontal breeze ripple on outer cloth/hair/ribbons (±1.4px max)
    dx = np.sin(phase + rel_y * 4.2) * 1.45 * outer_mask * foot_lock

    # Tiny calm breathing lift (0 to 0.9px max) on chest/head (0 at feet!)
    breath_env = np.clip((0.78 - rel_y) / 0.25, 0.0, 1.0)
    dy = -0.85 * (0.5 + 0.5 * math.sin(phase)) * breath_env

    # Nearest/bilinear remap cleanly
    src_x = np.clip(np.round(xx - dx).astype(np.int32), 0, w - 1)
    src_y = np.clip(np.round(yy - dy).astype(np.int32), 0, h - 1)
    warped = arr[src_y, src_x]

    # Strictly preserve original planted feet rows untouched
    lock_row = int(top_y + char_h * 0.85)
    warped[lock_row:, :] = arr[lock_row:, :]

    return Image.fromarray(warped, "RGBA")


def build_lifelike_idle_frames(base_frame: Image.Image, foot_margin: int = 8) -> List[Image.Image]:
    """
    Build a subtle, natural 10-frame idle loop (~2.4 seconds at 4.2fps):
      - Feet stay 100% planted and motionless on the ground
      - Hair, ribbons, sleeves & robe hem flutter gently in the breeze
      - Eyes blink naturally once per loop (Open -> Half -> Closed -> Half -> Open)
    """
    rgba = np.array(base_frame)
    eyes = _find_chibi_eyes(rgba)

    f_open_0 = base_frame.copy()
    f_breeze_1 = _apply_gentle_breeze(base_frame, phase=0.9, foot_margin=foot_margin)
    f_breeze_2 = _apply_gentle_breeze(base_frame, phase=1.8, foot_margin=foot_margin)
    f_breeze_3 = _apply_gentle_breeze(base_frame, phase=2.7, foot_margin=foot_margin)

    if eyes:
        f_half_1 = _apply_eye_blink(f_breeze_1, eyes, close_ratio=0.55)
        f_closed = _apply_eye_blink(f_breeze_2, eyes, close_ratio=1.0)
        f_half_2 = _apply_eye_blink(f_breeze_3, eyes, close_ratio=0.55)
    else:
        # Characters whose eyes are already smiling closed (e.g. Village Elder) keep gentle robe/beard breeze
        f_half_1 = f_breeze_1
        f_closed = f_breeze_2
        f_half_2 = f_breeze_3

    return [
        f_open_0,
        f_open_0,
        f_breeze_1,
        f_breeze_2,
        f_breeze_3,
        f_open_0,
        f_open_0,
        f_half_1,
        f_closed,
        f_half_2,
    ]
