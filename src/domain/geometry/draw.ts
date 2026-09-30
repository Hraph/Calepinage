import { interiorAngle } from './angles';
import { signedArea } from './polygon';
import type { DrawSnapOpts, Pt, Vertex } from '../../types/geometry';

const DEG = Math.PI / 180;

/** Length rounding step for a free (untyped) drawn segment, in mm. */
const DRAW_STEP = 10;

/**
 * Where the next point of an outline being drawn lands, Fusion-sketch style:
 *  - closing: pointer or snapped end near the first point (3+ points placed) →
 *    exactly on it;
 *  - direction: snapped to a multiple of 15° or perpendicular to the previous
 *    segment when within `angleTolDeg`;
 *  - length: the typed length when given, else rounded to 10 mm — and, for a
 *    horizontal / vertical segment, pulled onto a placed point's x / y when
 *    within `tol` (so the closing wall comes out square).
 */
export function snapDrawPoint(pts: Pt[], p: Pt, o: DrawSnapOpts): { pt: Pt; closing: boolean } {
  const last = pts[pts.length - 1];
  const first = pts[0];
  if (pts.length >= 3 && o.fixedLen == null && Math.hypot(p.x - first.x, p.y - first.y) <= o.closeTol)
    return { pt: { ...first }, closing: true };

  const raw = Math.atan2(p.y - last.y, p.x - last.x);
  const cands: number[] = [];
  for (let k = 0; k < 24; k++) cands.push(k * 15 * DEG);
  if (pts.length >= 2) {
    const prev = pts[pts.length - 2];
    const pd = Math.atan2(last.y - prev.y, last.x - prev.x);
    cands.push(pd + 90 * DEG, pd - 90 * DEG);
  }
  const diff = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  let dir = raw;
  let best = o.angleTolDeg * DEG;
  for (const c of cands)
    if (diff(c, raw) < best) {
      best = diff(c, raw);
      dir = c;
    }
  const ux = Math.cos(dir);
  const uy = Math.sin(dir);

  let len = o.fixedLen ?? Math.max(0, (p.x - last.x) * ux + (p.y - last.y) * uy);
  if (o.fixedLen == null) {
    len = Math.round(len / DRAW_STEP) * DRAW_STEP;
    // Axis-aligned segment: align its end with a placed point (first one first).
    const horiz = Math.abs(uy) < 1e-9;
    const vert = Math.abs(ux) < 1e-9;
    if (horiz || vert) {
      const endAxis = horiz ? last.x + ux * len : last.y + uy * len;
      for (const q of [first, ...pts.slice(1, -1)]) {
        const target = horiz ? q.x : q.y;
        const l2 = (target - (horiz ? last.x : last.y)) / (horiz ? ux : uy);
        if (l2 > 0 && Math.abs(target - endAxis) <= o.tol) {
          len = l2;
          break;
        }
      }
    }
  }
  const pt = { x: Math.round(last.x + ux * len), y: Math.round(last.y + uy * len) };
  // The snapped end landing next to the first point closes too.
  if (pts.length >= 3 && o.fixedLen == null && Math.hypot(pt.x - first.x, pt.y - first.y) <= o.closeTol)
    return { pt: { ...first }, closing: true };
  return { pt, closing: false };
}

/**
 * Build the room polygon from a drawn outline (points in drawing order; the
 * closing wall runs from the last point back to the first). Typed segment
 * lengths become length locks; every corner between two drawn segments gets its
 * angle locked as drawn. The two corners of the closing wall stay free unless
 * they came out square, so the closing wall absorbs any mismatch. Returns null
 * below 3 distinct points.
 */
export function outlineFromDrawing(pts: Pt[], typed: Array<number | null>): Vertex[] | null {
  if (pts.length < 3) return null;
  const n = pts.length;
  const ccw = signedArea(pts) > 0;
  const angle = (i: number): number =>
    Math.round(interiorAngle(pts[(i - 1 + n) % n], pts[i], pts[(i + 1) % n], ccw) * 10) / 10;
  const square = (deg: number): boolean => Math.abs(deg - 90) < 0.05 || Math.abs(deg - 270) < 0.05;
  return pts.map((p, i) => {
    const deg = angle(i);
    const closingCorner = i === 0 || i === n - 1;
    return {
      id: i + 1,
      x: Math.round(p.x),
      y: Math.round(p.y),
      angleLock: !closingCorner || square(deg) ? deg : null,
      lenLock: i < n - 1 ? (typed[i] ?? null) : null,
    };
  });
}
