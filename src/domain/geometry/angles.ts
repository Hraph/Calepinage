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

/**
 * Make every locked vertex hold its `angleLock` value: iteratively reproject the
 * downstream arm of each locked corner until all locked angles are satisfied.
 * Returns the adjusted vertices, or `null` when the locks can't be satisfied
 * (over-constrained) — the caller then rejects the edit.
 */
export function enforceLocks(vertices: Vertex[]): Vertex[] | null {
  const nn = vertices.length;
  const locked: number[] = [];
  for (let i = 0; i < nn; i++) if (vertices[i].angleLock != null) locked.push(i);
  if (locked.length === 0) return vertices.map((v) => ({ ...v }));

  const ccw = signedArea(vertices) > 0;
  const out = vertices.map((v) => ({ ...v }));
  const TOL = 0.75; // degrees

  for (let it = 0; it < 40; it++) {
    let maxErr = 0;
    for (const i of locked) {
      const prev = out[(i - 1 + nn) % nn];
      const cur = out[i];
      const nextIdx = (i + 1) % nn;
      const target = cur.angleLock as number;
      const err = Math.abs(interiorAngle(prev, cur, out[nextIdx], ccw) - target);
      if (err > maxErr) maxErr = err;
      if (err > TOL) {
        const p = solveAngleLock(prev, cur, out[nextIdx], target, ccw);
        out[nextIdx] = { ...out[nextIdx], x: p.x, y: p.y };
      }
    }
    if (maxErr <= TOL) break;
  }

  for (const i of locked) {
    const a = interiorAngle(out[(i - 1 + nn) % nn], out[i], out[(i + 1) % nn], ccw);
    if (Math.abs(a - (out[i].angleLock as number)) > 1.5) return null; // over-constrained
  }
  return out.map((v) => ({ ...v, x: Math.round(v.x), y: Math.round(v.y) }));
}
