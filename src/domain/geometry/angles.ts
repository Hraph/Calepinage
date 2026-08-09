import type { Pt } from '../../types/geometry';

/**
 * Interior angle (degrees) at `cur`, between edges `cur→prev` and `cur→next`.
 * `ccw` is the polygon winding; reflex corners return > 180°.
 */
export function interiorAngle(prev: Pt, cur: Pt, next: Pt, ccw = true): number {
  const v1x = prev.x - cur.x;
  const v1y = prev.y - cur.y;
  const v2x = next.x - cur.x;
  const v2y = next.y - cur.y;
  const dot = v1x * v2x + v1y * v2y;
  const cross = v1x * v2y - v1y * v2x;
  let deg = (Math.atan2(Math.abs(cross), dot) * 180) / Math.PI;
  const reflex = ccw ? cross > 0 : cross < 0;
  if (reflex) deg = 360 - deg;
  return deg;
}

/**
 * Reproject the moving neighbour `nextPos` around `apex` so the interior angle
 * `prev–apex–next` equals `deg`, keeping `next`'s distance to the apex. Used to
 * honour a locked angle while an adjacent vertex is dragged.
 */
export function solveAngleLock(
  prev: Pt,
  apex: Pt,
  nextPos: Pt,
  deg: number,
  ccw = true,
): Pt {
  const inA = Math.atan2(prev.y - apex.y, prev.x - apex.x);
  const dist = Math.hypot(nextPos.x - apex.x, nextPos.y - apex.y) || 1;
  const rad = (deg * Math.PI) / 180;
  const sign = ccw ? -1 : 1;
  const outA = inA + sign * rad;
  return { x: apex.x + dist * Math.cos(outA), y: apex.y + dist * Math.sin(outA) };
}
