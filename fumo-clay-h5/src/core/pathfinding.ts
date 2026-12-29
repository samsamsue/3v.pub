import type { GameMapDef } from '@/data/types';

export interface GridPoint {
  x: number;
  y: number;
}

export function isTileWalkable(
  map: GameMapDef,
  tx: number,
  ty: number,
  blockedDynamic?: Set<string>
): boolean {
  if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return false;
  const row = map.layout[ty];
  if (!row || tx >= row.length) return false;
  const ch = row[tx];
  if (ch === '#' || ch === 'W') return false;
  if (blockedDynamic && blockedDynamic.has(`${tx},${ty}`)) return false;
  return true;
}

/**
 * Lightweight A* pathfinding on the 2D tile grid (4-directional + optional diagonal when clear).
 */
export function findPath(
  map: GameMapDef,
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  blockedDynamic?: Set<string>,
  maxSteps = 450
): GridPoint[] {
  const sx = Math.round(startX);
  const sy = Math.round(startY);
  let gx = Math.round(goalX);
  let gy = Math.round(goalY);

  if (sx === gx && sy === gy) return [];

  // If user clicked directly on an NPC/chest/blocked tile, route to nearest walkable neighbor
  if (!isTileWalkable(map, gx, gy, blockedDynamic)) {
    const neighbors = [
      { x: gx, y: gy + 1 },
      { x: gx, y: gy - 1 },
      { x: gx - 1, y: gy },
      { x: gx + 1, y: gy },
    ].filter((n) => isTileWalkable(map, n.x, n.y, blockedDynamic));
    if (neighbors.length === 0) return [];
    neighbors.sort((a, b) => Math.hypot(a.x - sx, a.y - sy) - Math.hypot(b.x - sx, b.y - sy));
    gx = neighbors[0].x;
    gy = neighbors[0].y;
  }

  const key = (x: number, y: number) => `${x},${y}`;
  const open: Array<{ x: number; y: number; g: number; f: number }> = [
    { x: sx, y: sy, g: 0, f: Math.abs(gx - sx) + Math.abs(gy - sy) },
  ];
  const gScore = new Map<string, number>([[key(sx, sy), 0]]);
  const cameFrom = new Map<string, GridPoint>();
  const closed = new Set<string>();

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let iter = 0;
  while (open.length > 0 && iter++ < maxSteps) {
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift()!;
    const ck = key(cur.x, cur.y);
    if (cur.x === gx && cur.y === gy) {
      const path: GridPoint[] = [];
      let trace: GridPoint | undefined = { x: gx, y: gy };
      while (trace && !(trace.x === sx && trace.y === sy)) {
        path.push(trace);
        trace = cameFrom.get(key(trace.x, trace.y));
      }
      path.reverse();
      return path;
    }

    if (closed.has(ck)) continue;
    closed.add(ck);

    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const nk = key(nx, ny);
      if (closed.has(nk)) continue;
      if (!isTileWalkable(map, nx, ny, blockedDynamic)) continue;

      const tentativeG = cur.g + 1;
      if (tentativeG < (gScore.get(nk) ?? Infinity)) {
        gScore.set(nk, tentativeG);
        cameFrom.set(nk, { x: cur.x, y: cur.y });
        open.push({
          x: nx,
          y: ny,
          g: tentativeG,
          f: tentativeG + Math.abs(gx - nx) + Math.abs(gy - ny),
        });
      }
    }
  }

  return [];
}
