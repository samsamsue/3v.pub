#!/usr/bin/env python3
"""
Automated SpriteSheet Processor & True-Alpha Validator for 《新·征途》2.5D HTML5 ARPG
Supports full Art Pipeline Override priority chain:
  1. True Alpha PNG Validation (`alpha`):
     - Verifies native RGBA channel, all 4 corner patches strictly alpha === 0,
       and absence of fake gray/white checkerboard patterns.
     - If valid, preserves native alpha directly with zero color-key artifacts.
  2. High-Contrast Solid White / Light-Gray Background (`white`):
     - Border-seeded 2D flood-fill + anti-aliased edge matting + white-halo decontamination.
     - Protects interior white weapon highlights/cloth while eliminating green color spill!
  3. Chroma-Key Fallback (`green` #00FF00 default, `magenta` #FF00FF for green-themed characters):
     - Smooth matte + directional color-spill de-fringe.
  4. Foot-Baseline + Core-Torso/Pelvis Anchor Calibration (NEVER raw bbox center!).
"""

import argparse
import json
from collections import deque
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
from PIL import Image, ImageDraw


def detect_fake_checkerboard(rgb: np.ndarray, alpha: np.ndarray) -> Tuple[bool, str]:
    """
    Detect fake gray-and-white checkerboard patterns often hallucinated by image models
    when prompted for 'transparent background' in an opaque image.
    """
    h, w, _ = rgb.shape
    # Sample top, bottom, left, right border strips (10% thickness)
    strip = max(8, min(32, min(h, w) // 10))
    regions = [
        (rgb[:strip, :, :], alpha[:strip, :]),
        (rgb[h - strip :, :, :], alpha[h - strip :, :]),
        (rgb[:, :strip, :], alpha[:, :strip]),
        (rgb[:, w - strip :, :], alpha[:, w - strip :]),
    ]

    neutral_bimodal_hits = 0
    edge_transition_hits = 0

    for reg_rgb, reg_a in regions:
        opaque = reg_a > 240
        if opaque.mean() < 0.5:
            continue
        pix = reg_rgb[opaque].astype(np.float32)
        if len(pix) < 64:
            continue

        # Neutral gray/white check: low saturation (max-min < 18) and bright (mean > 155)
        sat = pix.max(axis=1) - pix.min(axis=1)
        lum = pix.mean(axis=1)
        neutral = (sat < 20) & (lum > 150)
        if neutral.mean() > 0.7:
            nlum = lum[neutral]
            # Bimodal gray (~190-215) + white (~240-255) distribution typical of checkerboards
            high_white = (nlum > 235).mean()
            mid_gray = ((nlum >= 170) & (nlum <= 228)).mean()
            if high_white > 0.22 and mid_gray > 0.22:
                neutral_bimodal_hits += 1

        # Also check sharp step transitions along rows/cols inside border strip
        gray_2d = reg_rgb.mean(axis=2)
        dx = np.abs(np.diff(gray_2d, axis=1))
        dy = np.abs(np.diff(gray_2d, axis=0))
        sharp_steps = ((dx > 18) & (dx < 85)).mean() + ((dy > 18) & (dy < 85)).mean()
        if sharp_steps > 0.04:
            edge_transition_hits += 1

    if neutral_bimodal_hits >= 2 or (neutral_bimodal_hits >= 1 and edge_transition_hits >= 2):
        return True, f"Detected fake gray/white checkerboard (bimodal_strips={neutral_bimodal_hits}, step_strips={edge_transition_hits})"
    return False, "No checkerboard pattern detected"


def verify_true_alpha(img: Image.Image) -> Dict[str, object]:
    """
    Strictly validate whether an image has genuine native alpha transparency:
      - File/image has alpha channel (RGBA / LA / palette transparency)
      - All 4 corners (8x8 patches) strictly have alpha === 0
      - Overall transparent pixel ratio >= 15% (not an accidental 1px hole)
      - Zero fake gray-white checkerboard pattern in border strips
    """
    has_native_alpha_mode = img.mode in ("RGBA", "LA") or ("transparency" in img.info)
    rgba = np.array(img.convert("RGBA"))
    h, w, _ = rgba.shape
    a = rgba[:, :, 3]
    rgb = rgba[:, :, :3]

    c_sz = max(4, min(12, min(h, w) // 20))
    corners = {
        "top_left": int(a[:c_sz, :c_sz].max()),
        "top_right": int(a[:c_sz, w - c_sz :].max()),
        "bottom_left": int(a[h - c_sz :, :c_sz].max()),
        "bottom_right": int(a[h - c_sz :, w - c_sz :].max()),
    }
    all_corners_zero = all(v == 0 for v in corners.values())
    transparent_ratio = float((a == 0).mean())
    has_checkerboard, checker_msg = detect_fake_checkerboard(rgb, a)

    is_true_alpha = bool(
        has_native_alpha_mode and all_corners_zero and transparent_ratio >= 0.15 and not has_checkerboard
    )

    return {
        "sourceMode": img.mode,
        "format": img.format,
        "hasNativeAlphaChannel": has_native_alpha_mode,
        "cornerMaxAlpha": corners,
        "allCornersAlphaZero": all_corners_zero,
        "transparentRatio": round(transparent_ratio, 4),
        "fakeCheckerboardDetected": has_checkerboard,
        "checkerboardDetail": checker_msg,
        "isTrueAlpha": is_true_alpha,
    }


def detect_solid_bg_mode(rgba: np.ndarray) -> str:
    """Inspect cell border pixels to classify solid background color: white, green, or magenta."""
    arr = rgba.astype(np.float32) / 255.0
    border = np.concatenate([arr[0, :, :3], arr[-1, :, :3], arr[:, 0, :3], arr[:, -1, :3]], axis=0)
    med = np.median(border, axis=0)
    r, g, b = float(med[0]), float(med[1]), float(med[2])

    if g - max(r, b) > 0.25 and g > 0.5:
        return "green"
    if min(r, b) - g > 0.25 and r > 0.5 and b > 0.5:
        return "magenta"
    if min(r, g, b) > 0.72 and (max(r, g, b) - min(r, g, b)) < 0.14:
        return "white"
    return "white"


def flood_fill_white_bg(rgba: np.ndarray, tol_hard: float = 0.11, tol_soft: float = 0.24) -> np.ndarray:
    """
    Border-seeded flood-fill background removal for pure white / light-gray backgrounds (#FFFFFF / #ECECEC).
    Advantages over green-screen: ZERO green color spill on skin/armor, and interior white blade highlights
    are completely untouched because only exterior-connected background regions are removed!
    """
    arr = rgba.astype(np.float32) / 255.0
    h, w, _ = arr.shape
    rgb = arr[:, :, :3]

    # Sample median background color from all 4 edges
    border = np.concatenate([rgb[0, :], rgb[-1, :], rgb[:, 0], rgb[:, -1]], axis=0)
    bg_rgb = np.median(border, axis=0)

    # Euclidean color distance from detected white/light-gray backdrop
    dist = np.sqrt(np.sum((rgb - bg_rgb) ** 2, axis=2))
    sat = rgb.max(axis=2) - rgb.min(axis=2)
    # Candidate background pixels: close to bg_rgb and low chroma saturation
    bg_candidate = (dist < tol_soft) & (sat < 0.16)

    visited = np.zeros((h, w), dtype=bool)
    q: deque[Tuple[int, int]] = deque()

    # Seed from all 4 borders
    for x in range(w):
        if bg_candidate[0, x] and not visited[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if bg_candidate[h - 1, x] and not visited[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if bg_candidate[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if bg_candidate[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and bg_candidate[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    alpha = np.ones((h, w), dtype=np.float32)
    # Hard clear clearly background pixels inside exterior flood region
    hard_bg = visited & (dist <= tol_hard)
    soft_bg = visited & (dist > tol_hard)

    alpha[hard_bg] = 0.0
    alpha[soft_bg] = np.clip((dist[soft_bg] - tol_hard) / max(0.02, tol_soft - tol_hard), 0.0, 1.0)

    # Decontaminate white halo on semi-transparent anti-aliased edge pixels:
    # C_observed = alpha * C_fg + (1 - alpha) * C_bg  =>  C_fg = (C_obs - (1 - alpha) * C_bg) / alpha
    out_rgb = rgb.copy()
    fringe = (alpha > 0.05) & (alpha < 0.98)
    a3 = alpha[fringe, None]
    out_rgb[fringe] = np.clip((rgb[fringe] - (1.0 - a3) * bg_rgb) / np.maximum(a3, 0.25), 0.0, 1.0)
    alpha[alpha < 0.14] = 0.0

    out = np.zeros_like(arr)
    out[:, :, :3] = out_rgb
    out[:, :, 3] = alpha
    return (out * 255.0).astype(np.uint8)


def chroma_key_and_defringe(rgba: np.ndarray, key_color: str = "green", key_threshold: float = 0.24) -> np.ndarray:
    """
    Remove pure green (#00FF00) or pure magenta (#FF00FF, for green-themed characters) background
    with directional spill suppression / de-fringe.
    """
    arr = rgba.astype(np.float32) / 255.0
    r = arr[:, :, 0]
    g = arr[:, :, 1]
    b = arr[:, :, 2]

    if key_color == "magenta":
        # Magenta dominance: min(R, B) exceeds G
        min_rb = np.minimum(r, b)
        excess = min_rb - g
        is_bg = (excess > key_threshold) & (r > 0.35) & (b > 0.35)
        soft_zone = (excess > 0.08) & (r > 0.22) & (b > 0.22) & (~is_bg)

        alpha = np.ones_like(g)
        alpha[is_bg] = 0.0
        t = np.clip((excess[soft_zone] - 0.08) / max(0.05, key_threshold - 0.08), 0.0, 1.0)
        alpha[soft_zone] = 1.0 - t

        # Magenta spill suppression on semi-transparent fringes
        r_clean = r.copy()
        b_clean = b.copy()
        edge_mask = (alpha > 0.0) & (alpha < 0.98) & (excess > 0.0)
        r_clean[edge_mask] = np.minimum(r_clean[edge_mask], g[edge_mask] + 0.06)
        b_clean[edge_mask] = np.minimum(b_clean[edge_mask], g[edge_mask] + 0.06)
        alpha[alpha < 0.12] = 0.0

        out = np.zeros_like(arr)
        out[:, :, 0] = np.clip(r_clean, 0.0, 1.0)
        out[:, :, 1] = np.clip(g, 0.0, 1.0)
        out[:, :, 2] = np.clip(b_clean, 0.0, 1.0)
        out[:, :, 3] = np.clip(alpha, 0.0, 1.0)
        return (out * 255.0).astype(np.uint8)

    # Default: pure green (#00FF00)
    border_pixels = np.concatenate([arr[0, :, :3], arr[-1, :, :3], arr[:, 0, :3], arr[:, -1, :3]], axis=0)
    greenish = (border_pixels[:, 1] > border_pixels[:, 0] + 0.2) & (border_pixels[:, 1] > border_pixels[:, 2] + 0.2)
    bg_rgb = np.median(border_pixels[greenish], axis=0) if np.any(greenish) else np.array([0.0, 1.0, 0.0], dtype=np.float32)

    max_rb = np.maximum(r, b)
    green_excess = g - max_rb
    dist = np.sqrt((r - bg_rgb[0]) ** 2 + (g - bg_rgb[1]) ** 2 + (b - bg_rgb[2]) ** 2)

    alpha = np.ones_like(g)
    is_bg = (green_excess > key_threshold) & (g > 0.35)
    soft_zone = (green_excess > 0.08) & (g > 0.22) & (~is_bg)
    alpha[is_bg] = 0.0
    t = np.clip((green_excess[soft_zone] - 0.08) / max(0.05, key_threshold - 0.08), 0.0, 1.0)
    alpha[soft_zone] = 1.0 - t
    alpha[(dist < 0.28) & (green_excess > 0.12)] = 0.0

    g_clean = g.copy()
    edge_mask = (alpha > 0.0) & (alpha < 0.98) & (green_excess > 0.0)
    spill_mask = (alpha > 0.0) & (green_excess > 0.02)
    g_clean[edge_mask] = np.minimum(g_clean[edge_mask], max_rb[edge_mask] * 0.96)
    g_clean[spill_mask & (~edge_mask)] = np.minimum(
        g_clean[spill_mask & (~edge_mask)],
        max_rb[spill_mask & (~edge_mask)] + green_excess[spill_mask & (~edge_mask)] * 0.35,
    )
    alpha[alpha < 0.12] = 0.0

    out = np.zeros_like(arr)
    out[:, :, 0] = np.clip(r, 0.0, 1.0)
    out[:, :, 1] = np.clip(g_clean, 0.0, 1.0)
    out[:, :, 2] = np.clip(b, 0.0, 1.0)
    out[:, :, 3] = np.clip(alpha, 0.0, 1.0)
    return (out * 255.0).astype(np.uint8)


def strip_border_artifacts(rgba: np.ndarray, margin: int = 4) -> np.ndarray:
    out = rgba.copy()
    h, w, _ = out.shape
    out[:margin, :, 3] = 0
    out[h - margin :, :, 3] = 0
    out[:, :margin, 3] = 0
    out[:, w - margin :, 3] = 0
    return out


def keep_main_subject(rgba: np.ndarray) -> np.ndarray:
    alpha = rgba[:, :, 3] > 32
    h, w = alpha.shape
    step = 2 if max(h, w) > 220 else 1
    small = alpha[::step, ::step]
    sh, sw = small.shape
    svis = np.zeros((sh, sw), dtype=bool)
    keep_mask = np.zeros((sh, sw), dtype=bool)

    comp_sizes = []
    comp_coords = []
    for y in range(sh):
        for x in range(sw):
            if small[y, x] and not svis[y, x]:
                stack = [(y, x)]
                svis[y, x] = True
                pts = []
                while stack:
                    cy, cx = stack.pop()
                    pts.append((cy, cx))
                    for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                        if 0 <= ny < sh and 0 <= nx < sw and small[ny, nx] and not svis[ny, nx]:
                            svis[ny, nx] = True
                            stack.append((ny, nx))
                comp_sizes.append(len(pts))
                comp_coords.append(pts)

    if not comp_sizes:
        return rgba

    max_sz = max(comp_sizes)
    for sz, pts in zip(comp_sizes, comp_coords):
        if sz >= max(12, int(max_sz * 0.025)):
            for cy, cx in pts:
                keep_mask[cy, cx] = True

    full_mask = np.repeat(np.repeat(keep_mask, 2, axis=0), 2, axis=1)[:h, :w] if step == 2 else keep_mask
    out = rgba.copy()
    out[~full_mask, 3] = 0
    return out


def compute_foot_and_torso_anchor(rgba: np.ndarray) -> Tuple[float, float, int]:
    """
    Foot-Baseline + Core Torso/Legs Anchor Calibration (NEVER raw bbox center!).
    """
    alpha = rgba[:, :, 3] > 60
    ys, xs = np.where(alpha)
    if len(ys) == 0:
        h, w = alpha.shape
        return w * 0.5, h * 0.85, int(h * 0.6)

    y_min = int(np.percentile(ys, 0.5))
    y_max = int(np.percentile(ys, 99.6))
    body_h = max(16, y_max - y_min)

    band_top = y_min + int(body_h * 0.48)
    band_bot = y_min + int(body_h * 0.96)
    band_mask = alpha[band_top : band_bot + 1, :]
    col_weights = band_mask.sum(axis=0).astype(np.float64)

    if col_weights.sum() > 0:
        dense_weights = col_weights ** 1.75
        col_indices = np.arange(len(col_weights), dtype=np.float64)
        anchor_x = float((col_indices * dense_weights).sum() / dense_weights.sum())
    else:
        anchor_x = float(np.median(xs))

    foot_half_span = max(14, int(body_h * 0.46))
    x0 = max(0, int(anchor_x - foot_half_span))
    x1 = min(alpha.shape[1], int(anchor_x + foot_half_span))
    foot_ys, _ = np.where(alpha[:, x0:x1])
    foot_y = float(np.percentile(foot_ys, 99.6)) if len(foot_ys) > 0 else float(y_max)

    return anchor_x, foot_y, body_h


def process_sheet(
    input_path: Path,
    output_png: Path,
    output_json: Path,
    cols: int,
    rows: int,
    fps: int,
    loop: bool,
    target_body_height: int,
    frame_size: int,
    bg_mode: str = "auto",
    debug_png: Path | None = None,
) -> Dict[str, object]:
    raw_img = Image.open(input_path)
    alpha_report = verify_true_alpha(raw_img)
    img = raw_img.convert("RGBA")
    w, h = img.size
    cell_w = w / cols
    cell_h = h / rows

    resolved_mode = bg_mode
    if resolved_mode == "auto":
        if alpha_report["isTrueAlpha"]:
            resolved_mode = "alpha"
        else:
            resolved_mode = detect_solid_bg_mode(np.array(img))

    raw_frames: List[np.ndarray] = []
    anchors: List[Tuple[float, float, int]] = []

    for r in range(rows):
        for c in range(cols):
            x0 = int(round(c * cell_w))
            y0 = int(round(r * cell_h))
            x1 = int(round((c + 1) * cell_w))
            y1 = int(round((r + 1) * cell_h))
            cell = np.array(img.crop((x0, y0, x1, y1)))

            if resolved_mode == "alpha":
                keyed = cell
            elif resolved_mode == "white":
                cell = strip_border_artifacts(cell, margin=3)
                keyed = flood_fill_white_bg(cell)
            elif resolved_mode == "magenta":
                cell = strip_border_artifacts(cell, margin=5)
                keyed = chroma_key_and_defringe(cell, key_color="magenta")
            else:
                cell = strip_border_artifacts(cell, margin=5)
                keyed = chroma_key_and_defringe(cell, key_color="green")

            cleaned = keep_main_subject(keyed)
            ax, fy, bh = compute_foot_and_torso_anchor(cleaned)
            raw_frames.append(cleaned)
            anchors.append((ax, fy, bh))

    median_bh = float(np.median([a[2] for a in anchors]))
    scale = target_body_height / max(1.0, median_bh)

    anchor_norm_x = 0.50
    anchor_norm_y = 0.86
    dst_ax = frame_size * anchor_norm_x
    dst_fy = frame_size * anchor_norm_y

    total_frames = len(raw_frames)
    sheet = Image.new("RGBA", (frame_size * total_frames, frame_size), (0, 0, 0, 0))
    debug_sheet = Image.new("RGBA", (frame_size * total_frames, frame_size), (22, 26, 34, 255)) if debug_png else None
    debug_draw = ImageDraw.Draw(debug_sheet) if debug_sheet else None

    for idx, (frm, (ax, fy, _)) in enumerate(zip(raw_frames, anchors)):
        pil_f = Image.fromarray(frm, mode="RGBA")
        new_w = max(1, int(round(pil_f.width * scale)))
        new_h = max(1, int(round(pil_f.height * scale)))
        resized = pil_f.resize((new_w, new_h), Image.Resampling.LANCZOS)

        paste_x = int(round(dst_ax - ax * scale))
        paste_y = int(round(dst_fy - fy * scale))

        frame_canvas = Image.new("RGBA", (frame_size, frame_size), (0, 0, 0, 0))
        frame_canvas.alpha_composite(resized, (paste_x, paste_y))
        sheet.alpha_composite(frame_canvas, (idx * frame_size, 0))

        if debug_sheet and debug_draw:
            ox = idx * frame_size
            debug_sheet.alpha_composite(frame_canvas, (ox, 0))
            debug_draw.line([(ox, int(dst_fy)), (ox + frame_size, int(dst_fy))], fill=(255, 70, 70, 220), width=1)
            debug_draw.line([(ox + int(dst_ax), 0), (ox + int(dst_ax), frame_size)], fill=(70, 220, 255, 180), width=1)
            debug_draw.rectangle([ox, 0, ox + frame_size - 1, frame_size - 1], outline=(90, 100, 120, 160), width=1)

    output_png.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(output_png, format="PNG", optimize=True)

    meta = {
        "image": output_png.name,
        "frames": total_frames,
        "frameWidth": frame_size,
        "frameHeight": frame_size,
        "fps": fps,
        "loop": loop,
        "anchorX": anchor_norm_x,
        "anchorY": anchor_norm_y,
        "sourceGrid": f"{cols}x{rows}",
        "resolvedBgMode": resolved_mode,
        "alphaValidation": alpha_report,
        "medianSourceBodyHeight": round(median_bh, 1),
        "appliedScale": round(scale, 4),
    }
    output_json.write_text(json.dumps(meta, indent=2), encoding="utf-8")

    if debug_sheet and debug_png:
        debug_png.parent.mkdir(parents=True, exist_ok=True)
        debug_sheet.save(debug_png, format="PNG")

    print(f"[OK] {output_png.name}: mode={resolved_mode}, {total_frames}f ({frame_size}x{frame_size}), scale={scale:.3f}")
    return meta


def main() -> None:
    parser = argparse.ArgumentParser(description="True-Alpha validator + White/Green/Magenta sprite sheet processor")
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--verify-alpha-only", action="store_true", help="Only run strict true-alpha + checkerboard validation")
    parser.add_argument("--out-png", type=Path)
    parser.add_argument("--out-json", type=Path)
    parser.add_argument("--cols", type=int, default=3)
    parser.add_argument("--rows", type=int, default=2)
    parser.add_argument("--fps", type=int, default=10)
    parser.add_argument("--no-loop", action="store_true")
    parser.add_argument("--body-height", type=int, default=96)
    parser.add_argument("--frame-size", type=int, default=160)
    parser.add_argument("--bg-mode", choices=["auto", "alpha", "white", "green", "magenta"], default="auto")
    parser.add_argument("--debug-png", type=Path, default=None)
    args = parser.parse_args()

    if args.verify_alpha_only:
        report = verify_true_alpha(Image.open(args.input))
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return

    if not args.out_png or not args.out_json:
        raise SystemExit("--out-png and --out-json are required unless --verify-alpha-only is set")

    process_sheet(
        input_path=args.input,
        output_png=args.out_png,
        output_json=args.out_json,
        cols=args.cols,
        rows=args.rows,
        fps=args.fps,
        loop=not args.no_loop,
        target_body_height=args.body_height,
        frame_size=args.frame_size,
        bg_mode=args.bg_mode,
        debug_png=args.debug_png,
    )


if __name__ == "__main__":
    main()
