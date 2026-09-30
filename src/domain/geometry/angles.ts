import { signedArea } from './polygon';
import type { Pt, Vertex, Constraint } from '../../types/geometry';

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

/** Closest point of `p` on a constraint. */
function project(p: Pt, c: Constraint): Pt {
  if (c.kind === 'line') {
    const t = (p.x - c.ax) * c.dx + (p.y - c.ay) * c.dy;
    return { x: c.ax + t * c.dx, y: c.ay + t * c.dy };
  }
  const dx = p.x - c.cx;
  const dy = p.y - c.cy;
  const d = Math.hypot(dx, dy) || 1e-9;
  return { x: c.cx + (dx / d) * c.r, y: c.cy + (dy / d) * c.r };
}

/** Candidate intersection points of two constraints (0, 1 or 2). */
function intersect(a: Constraint, b: Constraint): Pt[] {
  if (a.kind === 'circle' && b.kind === 'line') return intersect(b, a);
  if (a.kind === 'line' && b.kind === 'line') {
    const den = a.dx * b.dy - a.dy * b.dx;
    if (Math.abs(den) < 1e-9) return []; // parallel
    const t = ((b.ax - a.ax) * b.dy - (b.ay - a.ay) * b.dx) / den;
    return [{ x: a.ax + t * a.dx, y: a.ay + t * a.dy }];
  }
  if (a.kind === 'line' && b.kind === 'circle') {
    // Distance from circle centre to the line, then walk ±along the line.
    const fx = a.ax - b.cx;
    const fy = a.ay - b.cy;
    const proj = fx * a.dx + fy * a.dy; // param of the foot from (ax,ay)
    const footx = a.ax - proj * a.dx;
    const footy = a.ay - proj * a.dy;
    const dist2 = (footx - b.cx) ** 2 + (footy - b.cy) ** 2;
    const h2 = b.r * b.r - dist2;
    if (h2 < -1e-6) return []; // line misses the circle
    const h = Math.sqrt(Math.max(0, h2));
    return [
      { x: footx + h * a.dx, y: footy + h * a.dy },
      { x: footx - h * a.dx, y: footy - h * a.dy },
    ];
  }
  // circle ∩ circle
  if (a.kind === 'circle' && b.kind === 'circle') {
    const dx = b.cx - a.cx;
    const dy = b.cy - a.cy;
    const d = Math.hypot(dx, dy);
    if (d < 1e-9 || d > a.r + b.r + 1e-6 || d < Math.abs(a.r - b.r) - 1e-6) return [];
    const aa = (a.r * a.r - b.r * b.r + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, a.r * a.r - aa * aa));
    const mx = a.cx + (aa * dx) / d;
    const my = a.cy + (aa * dy) / d;
    return [
      { x: mx + (h * dy) / d, y: my - (h * dx) / d },
      { x: mx - (h * dy) / d, y: my + (h * dx) / d },
    ];
  }
  return [];
}

/** Pick the candidate nearest to `target`. */
function nearest(pts: Pt[], target: Pt): Pt | null {
  let best: Pt | null = null;
  let bd = Infinity;
  for (const p of pts) {
    const d = (p.x - target.x) ** 2 + (p.y - target.y) ** 2;
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

/**
 * Single-vertex projector — the no-lock fast path for `moveVertex` (when the
 * polygon has any lock, the whole-linkage `solveConstraints` runs instead).
 * Constrain a dragged vertex against its locked neighbours. Only the moved
 * vertex ever changes position (so the polygon can never come apart). Each
 * locked-angle neighbour contributes a constraint LINE (the corner's ray), each
 * locked-length adjacent wall a constraint CIRCLE (fixed distance to its other
 * end):
 * - 0 constraints → free (returns the drag target);
 * - 1 constraint → slide along it (line or circle);
 * - 2 constraints → snap to their intersection nearest the drag (or pin if none);
 * - 3+ constraints → over-constrained: keep the vertex where it is.
 */
export function constrainDrag(vertices: Vertex[], movedId: number, x: number, y: number): Pt {
  const nn = vertices.length;
  const idx = vertices.findIndex((v) => v.id === movedId);
  if (idx < 0) return { x, y };
  const ccw = signedArea(vertices) > 0;
  const here = vertices[idx];
  const cs: Constraint[] = [];

  for (const off of [-1, 1]) {
    const nbIdx = (idx + off + nn) % nn;
    const nb = vertices[nbIdx];
    // Locked-angle neighbour → the moved vertex rides that corner's ray.
    if (nb.angleLock != null) {
      const otherIdx = (nbIdx + off + nn) % nn; // the corner's fixed other arm
      const other = vertices[otherIdx];
      const idIsNext = off === -1; // moved vertex is the corner's `next`
      const rotSign = idIsNext ? (ccw ? -1 : 1) : ccw ? 1 : -1;
      const inA = Math.atan2(other.y - nb.y, other.x - nb.x);
      const outA = inA + rotSign * ((nb.angleLock * Math.PI) / 180);
      cs.push({ kind: 'line', ax: nb.x, ay: nb.y, dx: Math.cos(outA), dy: Math.sin(outA) });
    }
    // Locked-length adjacent wall → the moved vertex stays on a circle around
    // the wall's other end. Wall idx→next is stored on `here`; wall prev→idx on `nb`.
    const wallLen = off === 1 ? here.lenLock : nb.lenLock;
    if (wallLen != null) cs.push({ kind: 'circle', cx: nb.x, cy: nb.y, r: wallLen });
  }

  if (cs.length === 0) return { x, y };
  const pin = { x: here.x, y: here.y };
  if (cs.length >= 3) return pin;
  const target = { x, y };
  const p =
    cs.length === 1 ? project(target, cs[0]) : nearest(intersect(cs[0], cs[1]), target);
  if (!p) return pin;
  return { x: Math.round(p.x), y: Math.round(p.y) };
}

/**
 * Locks that no longer hold, keyed by vertex id → error (degrees for a locked
 * angle, mm for the locked length of the wall starting at that vertex).
 */
export function violatedLocks(vertices: Vertex[]): { angle: Map<number, number>; len: Map<number, number> } {
  const nn = vertices.length;
  const ccw = signedArea(vertices) > 0;
  const angle = new Map<number, number>();
  const len = new Map<number, number>();
  for (let i = 0; i < nn; i++) {
    const v = vertices[i];
    if (v.angleLock != null) {
      const a = interiorAngle(vertices[(i - 1 + nn) % nn], v, vertices[(i + 1) % nn], ccw);
      const err = Math.abs(a - v.angleLock);
      if (err > 1) angle.set(v.id, err);
    }
    if (v.lenLock != null) {
      const next = vertices[(i + 1) % nn];
      const err = Math.abs(Math.hypot(next.x - v.x, next.y - v.y) - v.lenLock);
      if (err > 1) len.set(v.id, err);
    }
  }
  return { angle, len };
}

/** True when every locked angle AND every locked wall length still holds. */
export function locksSatisfied(vertices: Vertex[]): boolean {
  const nn = vertices.length;
  const ccw = signedArea(vertices) > 0;
  for (let i = 0; i < nn; i++) {
    const v = vertices[i];
    if (v.angleLock != null) {
      const a = interiorAngle(vertices[(i - 1 + nn) % nn], v, vertices[(i + 1) % nn], ccw);
      if (Math.abs(a - v.angleLock) > 1) return false;
    }
    if (v.lenLock != null) {
      const next = vertices[(i + 1) % nn];
      const len = Math.hypot(next.x - v.x, next.y - v.y);
      if (Math.abs(len - v.lenLock) > 1) return false;
    }
  }
  return true;
}
