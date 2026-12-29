#!/usr/bin/env python3
"""
True Frame-by-Frame Sprite Sheet Slicer & Foot-Baseline Calibrator
Takes genuine AI-rendered multi-frame claymation sprite sheets (e.g. 4x2 walk & action grids),
segments each pose cleanly via alpha-projection valleys (never clipping swords/feet),
normalizes head/body scale uniformly across frames, aligns torso X-centroid and locks
ground-contact foot baseline to y = frameH - 8 with ZERO synthetic wobble/shear distortion!
"""

from pathlib import Path
from typing import List, Optional, Tuple
import numpy as np
from PIL import Image


def find_segments_1d(profile: np.ndarray, expected_count: int, min_gap: int = 4) -> List[Tuple[int, int]]:
    """
    Find `expected_count` non-empty foreground spans along a 1D alpha projection.
    Falls back cleanly to valley-based splitting if two cells touch slightly, or uniform split.
    """
    length = len(profile)
    occupied = profile > 0

    spans: List[Tuple[int, int]] = []
    in_span = False
    start = 0
    for i, val in enumerate(occupied):
        if val and not in_span:
            start = i
            in_span = True
        elif not val and in_span:
            if i - start >= 12:
                spans.append((start, i))
            in_span = False
    if in_span and length - start >= 12:
        spans.append((start, length))

    # Merge tiny specks separated by less than min_gap if we got too many fragments
    while len(spans) > expected_count:
        # Find smallest gap between adjacent spans
        best_idx = 0
        best_gap = 10**9
        for i in range(len(spans) - 1):
            gap = spans[i + 1][0] - spans[i][1]
            if gap < best_gap:
                best_gap = gap
                best_idx = i
        spans[best_idx : best_idx + 2] = [(spans[best_idx][0], spans[best_idx + 1][1])]

    if len(spans) == expected_count:
        return spans

    # Fallback: find lowest-density valleys near uniform cut points
    cuts = [0]
    step = length / expected_count
    search_r = max(8, int(step * 0.22))
    for k in range(1, expected_count):
        ideal = int(round(k * step))
        lo = max(cuts[-1] + 10, ideal - search_r)
        hi = min(length - 10, ideal + search_r)
        if lo < hi:
            cut = lo + int(np.argmin(profile[lo:hi]))
        else:
            cut = ideal
        cuts.append(cut)
    cuts.append(length)
    return [(cuts[i], cuts[i + 1]) for i in range(expected_count)]


def slice_grid_sheet(
    sheet_rgba: Image.Image,
    cols: int,
    rows: int,
) -> List[List[Image.Image]]:
    """
    Slice a matted RGBA multi-frame sheet into `rows` lists of `cols` tightly cropped pose images.
    """
    arr = np.array(sheet_rgba)
    alpha_mask = arr[:, :, 3] > 28

    row_proj = alpha_mask.sum(axis=1)
    row_spans = find_segments_1d(row_proj, rows)

    grid: List[List[Image.Image]] = []
    for y0, y1 in row_spans:
        row_band = alpha_mask[y0:y1, :]
        col_proj = row_band.sum(axis=0)
        col_spans = find_segments_1d(col_proj, cols)
        row_imgs: List[Image.Image] = []
        for x0, x1 in col_spans:
            cell = sheet_rgba.crop((x0, y0, x1, y1))
            # Tight trim cell
            c_arr = np.array(cell)
            ys, xs = np.where(c_arr[:, :, 3] > 24)
            if len(xs) > 0:
                pad = 2
                cx0 = max(0, int(xs.min()) - pad)
                cy0 = max(0, int(ys.min()) - pad)
                cx1 = min(cell.width, int(xs.max()) + 1 + pad)
                cy1 = min(cell.height, int(ys.max()) + 1 + pad)
                cell = cell.crop((cx0, cy0, cx1, cy1))
            row_imgs.append(cell)
        grid.append(row_imgs)
    return grid


def align_pose_sequence(
    poses: List[Image.Image],
    frame_w: int = 160,
    frame_h: int = 160,
    foot_margin: int = 8,
    fill_ratio: float = 0.82,
    uniform_scale: Optional[float] = None,
) -> Tuple[List[Image.Image], float]:
    """
    Normalize a sequence of genuine pose frames onto uniform `(frame_w, frame_h)` canvases:
    - Uses ONE consistent scale factor across the sequence so head/torso size NEVER pulses!
    - Centers torso X-centroid horizontally (ignoring wide swords/staffs)
    - Strictly locks lowest planted foot to y = frame_h - foot_margin.
    """
    heights = [max(1, p.height) for p in poses]
    widths = [max(1, p.width) for p in poses]
    med_h = float(np.median(heights))
    max_w = float(max(widths))

    if uniform_scale is None:
        target_h = (frame_h - foot_margin * 2) * fill_ratio
        target_w = (frame_w - 14) * 0.90
        scale = min(target_h / med_h, target_w / max_w)
    else:
        scale = uniform_scale

    aligned: List[Image.Image] = []
    for p in poses:
        # Clamp individual frame scale only if an attack pose extends outside frame bounds
        s_local = min(
            scale,
            (frame_w - 8) / max(1, p.width),
            (frame_h - foot_margin - 4) / max(1, p.height),
        )
        nw = max(4, int(round(p.width * s_local)))
        nh = max(4, int(round(p.height * s_local)))
        resized = p.resize((nw, nh), Image.Resampling.LANCZOS)

        r_arr = np.array(resized)
        ra = r_arr[:, :, 3]
        # Core head+torso X centroid (top 20% to 72% vertically) for rock-solid horizontal stability
        ty0 = int(nh * 0.18)
        ty1 = max(ty0 + 1, int(nh * 0.72))
        _, tx = np.where(ra[ty0:ty1, :] > 40)
        centroid_x = float(np.mean(tx)) if len(tx) > 0 else nw / 2.0

        ry, _ = np.where(ra > 32)
        bottom_y = int(ry.max()) + 1 if len(ry) > 0 else nh

        px = int(round(frame_w / 2.0 - centroid_x))
        py = int(round((frame_h - foot_margin) - bottom_y))

        canvas = Image.new("RGBA", (frame_w, frame_h), (0, 0, 0, 0))
        canvas.alpha_composite(resized, (px, py))
        aligned.append(canvas)

    return aligned, scale
