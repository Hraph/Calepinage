import { signedArea } from './polygon';
import type { Pt, Vertex } from '../../types/geometry';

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
 * Project `moving` onto the LINE through `apex` that makes the interior angle at
 * `apex` (measured from `fixed`) equal `deg`. Projecting onto the full line
 * (signed, unclamped) lets the neighbour slide freely on either side and makes
 * the result independent of the direction sign — so the vertex is never pinned.
 */
function rayProject(apex: Pt, fixed: Pt, moving: Pt, deg: number, rotSign: number): Pt {
  const inA = Math.atan2(fixed.y - apex.y, fixed.x - apex.x);
  const outA = inA + rotSign * ((deg * Math.PI) / 180);
  const dx = Math.cos(outA);
  const dy = Math.sin(outA);
  const t = (moving.x - apex.x) * dx + (moving.y - apex.y) * dy;
  return { x: apex.x + t * dx, y: apex.y + t * dy };
}

/**
 * Constrain a dragged vertex against its locked neighbours. Only the moved
 * vertex ever changes position (so the polygon can never come apart):
 * - 0 locked neighbour → free (returns the drag target);
 * - 1 locked neighbour → slide along that corner's constraint ray (stays put on
 *   a line through the corner, so it can't fly off);
 * - 2 locked neighbours → over-constrained (pinned to an intersection): keep the
 *   vertex where it is rather than produce a nonsensical position.
 */
export function constrainDrag(vertices: Vertex[], movedId: number, x: number, y: number): Pt {
  const nn = vertices.length;
  const idx = vertices.findIndex((v) => v.id === movedId);
  if (idx < 0) return { x, y };
  const lockedNbrs: Array<{ nb: number; off: number }> = [];
  for (const off of [-1, 1]) {
    const nb = (idx + off + nn) % nn;
    if (vertices[nb].angleLock != null) lockedNbrs.push({ nb, off });
  }
  if (lockedNbrs.length === 0) return { x, y };
  if (lockedNbrs.length >= 2) return { x: vertices[idx].x, y: vertices[idx].y };

  const ccw = signedArea(vertices) > 0;
  const { nb, off } = lockedNbrs[0];
  const other = (nb + off + nn) % nn; // the corner's fixed other arm
  const idIsNext = off === -1; // moved vertex is the corner's `next`
  const rotSign = idIsNext ? (ccw ? -1 : 1) : ccw ? 1 : -1;
  const p = rayProject(vertices[nb], vertices[other], { x, y }, vertices[nb].angleLock as number, rotSign);
  return { x: Math.round(p.x), y: Math.round(p.y) };
}

/** True when every locked vertex still holds its `angleLock` (within 1°). */
export function locksSatisfied(vertices: Vertex[]): boolean {
  const nn = vertices.length;
  const ccw = signedArea(vertices) > 0;
  for (let i = 0; i < nn; i++) {
    const lock = vertices[i].angleLock;
    if (lock == null) continue;
    const a = interiorAngle(vertices[(i - 1 + nn) % nn], vertices[i], vertices[(i + 1) % nn], ccw);
    if (Math.abs(a - lock) > 1) return false;
  }
  return true;
}
