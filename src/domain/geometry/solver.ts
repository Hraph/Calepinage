import { signedArea } from './polygon';
import type { Vertex } from '../../types/geometry';

/**
 * Position-Based-Dynamics constraint solver for the room polygon. Locked edge
 * lengths and locked interior angles become hard constraints, projected by
 * Gauss-Seidel relaxation; free vertices absorb the motion so the polygon flexes
 * as a linkage while the locks hold. The current edit is expressed as a `Driver`
 * that removes degrees of freedom (pin a vertex, force an edge length or an
 * angle). Iterating from the CURRENT positions keeps the solution on its current
 * branch (stable dragging, no jump to the mirror solution).
 */

/** How the current edit constrains the linkage. */
export type Driver =
  | { kind: 'pin'; id: number; x: number; y: number }
  | { kind: 'length'; fromId: number; len: number }
  | { kind: 'angle'; id: number; deg: number };

export interface SolveOpts {
  /** Max Gauss-Seidel sweeps (default 32). */
  iterations?: number;
  /** Angle convergence tolerance in degrees (default 1, matches locksSatisfied). */
  angleTolDeg?: number;
  /** Length convergence tolerance in mm (default 1, matches locksSatisfied). */
  lenTolMm?: number;
  /** Round output coordinates to integers (default true — the store commits ints). */
  round?: boolean;
}

export interface SolveResult {
  vertices: Vertex[];
  /** True iff every constraint is within tolerance after iteration. */
  ok: boolean;
}

/** Free vertices get inverse-mass 1; locked substructure is near-rigid. */
const W_FREE = 1;
const W_STIFF = 1e-3;

interface DistC {
  a: number;
  b: number;
  L: number;
}
interface AngleC {
  c: number;
  a: number;
  b: number;
  deg: number;
}

/** Interior angle (0–360, reflex > 180) at apex, using the frozen `ccw` winding. */
function angleAt(px: number[], py: number[], c: number, a: number, b: number, ccw: boolean): number {
  const ux = px[a] - px[c];
  const uy = py[a] - py[c];
  const vx = px[b] - px[c];
  const vy = py[b] - py[c];
  const dot = ux * vx + uy * vy;
  const cross = ux * vy - uy * vx;
  let deg = (Math.atan2(Math.abs(cross), dot) * 180) / Math.PI;
  if (ccw ? cross > 0 : cross < 0) deg = 360 - deg;
  return deg;
}

/** Rotate point `i` about centre `c` by `phi` radians (in place). */
function rotAbout(px: number[], py: number[], i: number, c: number, phi: number): void {
  const s = Math.sin(phi);
  const co = Math.cos(phi);
  const dx = px[i] - px[c];
  const dy = py[i] - py[c];
  px[i] = px[c] + dx * co - dy * s;
  py[i] = py[c] + dy * co + dx * s;
}

export function solveConstraints(vertices: Vertex[], drivers: Driver[], opts?: SolveOpts): SolveResult {
  const n = vertices.length;
  const iterations = opts?.iterations ?? 32;
  const angleTol = opts?.angleTolDeg ?? 1;
  const lenTol = opts?.lenTolMm ?? 1;
  const round = opts?.round ?? true;

  const idOf = new Map<number, number>();
  for (let i = 0; i < n; i++) idOf.set(vertices[i].id, i);

  const px = vertices.map((v) => v.x);
  const py = vertices.map((v) => v.y);
  const w = new Array<number>(n).fill(W_FREE);
  const ccw = signedArea(vertices) > 0;

  const dist: DistC[] = []; // structural locked edges
  const angles: AngleC[] = []; // structural locked angles
  const driverDist: DistC[] = [];
  const driverAngles: AngleC[] = [];

  // Structural locks.
  for (let i = 0; i < n; i++) {
    const v = vertices[i];
    if (v.lenLock != null) {
      const j = (i + 1) % n;
      dist.push({ a: i, b: j, L: v.lenLock });
      w[i] = W_STIFF;
      w[j] = W_STIFF;
    }
    if (v.angleLock != null) {
      angles.push({ c: i, a: (i - 1 + n) % n, b: (i + 1) % n, deg: v.angleLock });
      w[i] = W_STIFF;
    }
  }

  // Drivers. Applied LAST each sweep so the edit has the final say (accurate
  // driven length/angle); structural locks then reconverge to within tolerance.
  for (const d of drivers) {
    if (d.kind === 'pin') {
      const i = idOf.get(d.id);
      if (i == null) continue;
      px[i] = d.x;
      py[i] = d.y;
      w[i] = 0;
    } else if (d.kind === 'length') {
      const i = idOf.get(d.fromId);
      if (i == null) continue;
      driverDist.push({ a: i, b: (i + 1) % n, L: d.len });
      w[i] = 0; // anchor the wall's start; the free end absorbs the change
    } else {
      const i = idOf.get(d.id);
      if (i == null) continue;
      driverAngles.push({ c: i, a: (i - 1 + n) % n, b: (i + 1) % n, deg: d.deg });
    }
  }

  const projectDist = (k: DistC): void => {
    const dx = px[k.b] - px[k.a];
    const dy = py[k.b] - py[k.a];
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) return;
    const ws = w[k.a] + w[k.b];
    if (ws === 0) return;
    const c = (len - k.L) / len; // scalar so that moving by c*d fixes the length
    px[k.a] += (w[k.a] / ws) * c * dx;
    py[k.a] += (w[k.a] / ws) * c * dy;
    px[k.b] -= (w[k.b] / ws) * c * dx;
    py[k.b] -= (w[k.b] / ws) * c * dy;
  };

  const projectAngle = (k: AngleC): void => {
    const cur = angleAt(px, py, k.c, k.a, k.b, ccw);
    const err = cur - k.deg;
    if (Math.abs(err) <= 1e-6) return;
    const ws = w[k.a] + w[k.b];
    if (ws === 0) return;
    const e = (Math.abs(err) * Math.PI) / 180; // magnitude to rotate the arms
    const aa = (w[k.a] / ws) * e;
    const ab = (w[k.b] / ws) * e;
    // The winding→rotation sign is subtle for reflex corners; try one sign, keep
    // it only if it reduces the error, else flip. Guarantees a monotone step.
    const ax0 = px[k.a];
    const ay0 = py[k.a];
    const bx0 = px[k.b];
    const by0 = py[k.b];
    for (const sg of [1, -1]) {
      rotAbout(px, py, k.a, k.c, sg * aa);
      rotAbout(px, py, k.b, k.c, -sg * ab);
      if (Math.abs(angleAt(px, py, k.c, k.a, k.b, ccw) - k.deg) <= Math.abs(err) + 1e-9) return;
      px[k.a] = ax0;
      py[k.a] = ay0;
      px[k.b] = bx0;
      py[k.b] = by0;
    }
  };

  const allDist = [...dist, ...driverDist];
  const allAngles = [...angles, ...driverAngles];
  const within = (qx: number[], qy: number[], lenT: number, angT: number): boolean => {
    for (const k of allDist) {
      if (Math.abs(Math.hypot(qx[k.b] - qx[k.a], qy[k.b] - qy[k.a]) - k.L) > lenT) return false;
    }
    for (const k of allAngles) {
      if (Math.abs(angleAt(qx, qy, k.c, k.a, k.b, ccw) - k.deg) > angT) return false;
    }
    return true;
  };

  // Iterate to a TIGHT tolerance so that rounding to integer mm still leaves the
  // result inside the loose (commit) tolerance — rounding shifts a distance by
  // up to ~0.7mm, so leave that headroom.
  const tightLen = Math.min(lenTol, 0.25);
  const tightAng = Math.min(angleTol, 0.25);
  let tight = within(px, py, tightLen, tightAng);
  for (let it = 0; it < iterations && !tight; it++) {
    for (const k of dist) projectDist(k);
    for (const k of angles) projectAngle(k);
    // Drivers last: the edit wins, structural locks reconverge next sweep.
    for (const k of driverDist) projectDist(k);
    for (const k of driverAngles) projectAngle(k);
    tight = within(px, py, tightLen, tightAng);
  }

  const ox = round ? px.map((v) => Math.round(v)) : px;
  const oy = round ? py.map((v) => Math.round(v)) : py;
  // `ok` reflects the COMMITTED (rounded) result at the loose contract tolerance
  // (matches locksSatisfied / commitVerts, so the store's accept/reject agrees).
  const ok = within(ox, oy, lenTol, angleTol);
  const out = vertices.map((v, i) => ({ ...v, x: ox[i], y: oy[i] }));
  return { vertices: out, ok };
}
