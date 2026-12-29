#!/usr/bin/env python3
"""
Automated Environment Tile, 2.5D Prop & Equipment Icon Processor for 《新·征途》.
  1. `iso-tile`: Converts a seamless top-down painted ground texture into a crisp
     seamless 45-degree 2:1 isometric diamond PNG tile (106x54 px).
  2. `trim-prop`: Validates True-Alpha (or falls back to white flood-fill), trims
     transparent margins, and scales a 2.5D building/tree/brazier prop cleanly with
     optional soft foot contact shadow.
  3. `slice-grid`: Splits a 2x2 prop sheet or 3x2 equipment icon sheet into individual
     trimmed & padded True-Alpha PNG assets.
"""

import argparse
import json
from pathlib import Path
from typing import List

import numpy as np
from PIL import Image, ImageDraw

from process_spritesheet import verify_true_alpha, flood_fill_white_bg, chroma_key_and_defringe, detect_solid_bg_mode


def ensure_transparent(img: Image.Image) -> Image.Image:
    report = verify_true_alpha(img)
    rgba = np.array(img.convert("RGBA"))
    if report["isTrueAlpha"]:
        return Image.fromarray(rgba, "RGBA")
    bg = detect_solid_bg_mode(rgba)
    if bg == "white":
        cleaned = flood_fill_white_bg(rgba)
    else:
        cleaned = chroma_key_and_defringe(rgba, bg)
    return Image.fromarray(cleaned, "RGBA")


def trim_and_fit(img: Image.Image, target_w: int, target_h: int, pad: int = 6, align_bottom: bool = False) -> Image.Image:
    rgba = np.array(img.convert("RGBA"))
    alpha = rgba[:, :, 3] > 24
    ys, xs = np.where(alpha)
    if len(ys) == 0:
        return Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))

    y0, y1 = int(ys.min()), int(ys.max()) + 1
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    cropped = img.crop((x0, y0, x1, y1))

    avail_w = max(8, target_w - pad * 2)
    avail_h = max(8, target_h - pad * 2)
    scale = min(avail_w / cropped.width, avail_h / cropped.height)
    nw = max(1, int(round(cropped.width * scale)))
    nh = max(1, int(round(cropped.height * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    px = (target_w - nw) // 2
    py = (target_h - pad - nh) if align_bottom else (target_h - nh) // 2
    canvas.alpha_composite(resized, (px, py))
    return canvas


def build_seamless_iso_diamond(input_path: Path, output_png: Path, tile_w: int = 104, tile_h: int = 52) -> None:
    """
    Create a seamless 2:1 isometric diamond tile from a square tileable texture:
    Rotates 45 deg around center (tiled 2x2 first so zero corners clip), squashes Y by 0.5,
    and masks to exact diamond bounds (+1px bleed for zero micro-cracks in WebGL).
    """
    src = Image.open(input_path).convert("RGBA")
    # Downsample slightly for crisp painterly detail at tile scale
    base_sz = 256
    src = src.resize((base_sz, base_sz), Image.Resampling.LANCZOS)

    # Tile 3x3 so rotation never touches edge
    tiled = Image.new("RGBA", (base_sz * 3, base_sz * 3))
    for r in range(3):
        for c in range(3):
            tiled.paste(src, (c * base_sz, r * base_sz))

    # Rotate 45 degrees and crop center diagonal span matching exactly 1 seamless tile period!
    rot = tiled.rotate(45, resample=Image.Resampling.BICUBIC)
    cx, cy = rot.width // 2, rot.height // 2
    # Diagonal of one base_sz square is base_sz * sqrt(2)
    diag = int(round(base_sz * 1.41421356))
    half_d = diag // 2
    crop = rot.crop((cx - half_d, cy - half_d, cx + half_d, cy + half_d))

    # Squash into exact isometric tile dimensions (+2px margin for seamless overlap)
    ow, oh = tile_w + 2, tile_h + 2
    squashed = crop.resize((ow, oh), Image.Resampling.LANCZOS)

    # Anti-aliased supersampled diamond mask
    ss = 4
    mask_hi = Image.new("L", (ow * ss, oh * ss), 0)
    draw = ImageDraw.Draw(mask_hi)
    draw.polygon(
        [
            (ow * ss / 2, 0),
            (ow * ss, oh * ss / 2),
            (ow * ss / 2, oh * ss),
            (0, oh * ss / 2),
        ],
        fill=255,
    )
    mask = mask_hi.resize((ow, oh), Image.Resampling.LANCZOS)
    squashed.putalpha(mask)

    output_png.parent.mkdir(parents=True, exist_ok=True)
    squashed.save(output_png, format="PNG", optimize=True)
    print(f"[OK] iso-tile {output_png.name} ({ow}x{oh})")


def slice_grid_sheet(
    input_path: Path,
    out_dir: Path,
    names: List[str],
    cols: int,
    rows: int,
    target_w: int,
    target_h: int,
    pad: int = 8,
    align_bottom: bool = False,
) -> None:
    raw = Image.open(input_path)
    report = verify_true_alpha(raw)
    print(f"[ALPHA CHECK] {input_path.name}: isTrueAlpha={report['isTrueAlpha']} mode={report['sourceMode']}")

    w, h = raw.size
    cw, ch = w / cols, h / rows
    out_dir.mkdir(parents=True, exist_ok=True)

    idx = 0
    for r in range(rows):
        for c in range(cols):
            if idx >= len(names):
                break
            x0, y0 = int(round(c * cw)), int(round(r * ch))
            x1, y1 = int(round((c + 1) * cw)), int(round((r + 1) * ch))
            cell = raw.crop((x0, y0, x1, y1))
            clean = ensure_transparent(cell)
            fitted = trim_and_fit(clean, target_w, target_h, pad=pad, align_bottom=align_bottom)
            out_path = out_dir / f"{names[idx]}.png"
            fitted.save(out_path, format="PNG", optimize=True)
            print(f"  [OK] {out_path.name} ({target_w}x{target_h})")
            idx += 1


def main() -> None:
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_tile = sub.add_parser("iso-tile")
    p_tile.add_argument("--input", required=True, type=Path)
    p_tile.add_argument("--output", required=True, type=Path)
    p_tile.add_argument("--tile-w", type=int, default=104)
    p_tile.add_argument("--tile-h", type=int, default=52)

    p_prop = sub.add_parser("trim-prop")
    p_prop.add_argument("--input", required=True, type=Path)
    p_prop.add_argument("--output", required=True, type=Path)
    p_prop.add_argument("--width", type=int, default=320)
    p_prop.add_argument("--height", type=int, default=300)
    p_prop.add_argument("--pad", type=int, default=10)

    p_grid = sub.add_parser("slice-grid")
    p_grid.add_argument("--input", required=True, type=Path)
    p_grid.add_argument("--out-dir", required=True, type=Path)
    p_grid.add_argument("--names", required=True, help="Comma-separated output basenames")
    p_grid.add_argument("--cols", type=int, required=True)
    p_grid.add_argument("--rows", type=int, required=True)
    p_grid.add_argument("--width", type=int, default=128)
    p_grid.add_argument("--height", type=int, default=128)
    p_grid.add_argument("--pad", type=int, default=6)
    p_grid.add_argument("--align-bottom", action="store_true")

    args = parser.parse_args()
    if args.cmd == "iso-tile":
        build_seamless_iso_diamond(args.input, args.output, args.tile_w, args.tile_h)
    elif args.cmd == "trim-prop":
        raw = Image.open(args.input)
        report = verify_true_alpha(raw)
        print(f"[ALPHA CHECK] {args.input.name}: isTrueAlpha={report['isTrueAlpha']} mode={report['sourceMode']}")
        clean = ensure_transparent(raw)
        fitted = trim_and_fit(clean, args.width, args.height, pad=args.pad, align_bottom=True)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        fitted.save(args.output, format="PNG", optimize=True)
        print(f"[OK] trim-prop {args.output.name} ({args.width}x{args.height})")
    elif args.cmd == "slice-grid":
        names = [n.strip() for n in args.names.split(",") if n.strip()]
        slice_grid_sheet(
            args.input, args.out_dir, names, args.cols, args.rows, args.width, args.height, args.pad, args.align_bottom
        )


if __name__ == "__main__":
    main()
