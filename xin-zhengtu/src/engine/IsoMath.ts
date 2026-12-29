import type { BaseDirection5, Direction8 } from '../types/game';

/**
 * 2.5D 45° Isometric projection helpers.
 * Tile ratio 2:1 (104 x 52 px) for crisp classic Zhengtu perspective with rich ground detail.
 */
export const TILE_W = 104;
export const TILE_H = 52;
export const HALF_TILE_W = TILE_W / 2;
export const HALF_TILE_H = TILE_H / 2;

export function gridToWorld(gx: number, gy: number): { x: number; y: number } {
  return {
    x: (gx - gy) * HALF_TILE_W,
    y: (gx + gy) * HALF_TILE_H,
  };
}

export function worldToGrid(wx: number, wy: number): { gx: number; gy: number } {
  const gx = (wx / HALF_TILE_W + wy / HALF_TILE_H) * 0.5;
  const gy = (wy / HALF_TILE_H - wx / HALF_TILE_W) * 0.5;
  return { gx, gy };
}

/**
 * Compute 8-way direction from screen-space vector (dx, dy).
 */
export function vectorToDirection8(dx: number, dy: number): Direction8 {
  const angle = Math.atan2(dy, dx); // -PI..PI, 0 = East, PI/2 = South
  const deg = ((angle * 180) / Math.PI + 360) % 360;
  if (deg >= 337.5 || deg < 22.5) return 'E';
  if (deg < 67.5) return 'SE';
  if (deg < 112.5) return 'S';
  if (deg < 157.5) return 'SW';
  if (deg < 202.5) return 'W';
  if (deg < 247.5) return 'NW';
  if (deg < 292.5) return 'N';
  return 'NE';
}

/**
 * 5 rendered directions + 3 horizontally mirrored directions (saves 37.5% VRAM per PRD 4.1).
 */
export function resolveDirection5(dir: Direction8): { baseDir: BaseDirection5; flipX: boolean } {
  switch (dir) {
    case 'S':
      return { baseDir: 'S', flipX: false };
    case 'SE':
      return { baseDir: 'SE', flipX: false };
    case 'E':
      return { baseDir: 'E', flipX: false };
    case 'NE':
      return { baseDir: 'NE', flipX: false };
    case 'N':
      return { baseDir: 'N', flipX: false };
    case 'SW':
      return { baseDir: 'SE', flipX: true };
    case 'W':
      return { baseDir: 'E', flipX: true };
    case 'NW':
      return { baseDir: 'NE', flipX: true };
  }
}

export function direction8ToScreenVec(dir: Direction8): { x: number; y: number } {
  switch (dir) {
    case 'E':
      return { x: 1, y: 0 };
    case 'SE':
      return { x: 0.707, y: 0.707 };
    case 'S':
      return { x: 0, y: 1 };
    case 'SW':
      return { x: -0.707, y: 0.707 };
    case 'W':
      return { x: -1, y: 0 };
    case 'NW':
      return { x: -0.707, y: -0.707 };
    case 'N':
      return { x: 0, y: -1 };
    case 'NE':
      return { x: 0.707, y: -0.707 };
  }
}
