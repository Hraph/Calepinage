import { signedArea } from './polygon';
import type { Vertex } from '../../types/geometry';
import type { Driver, SolveOpts, SolveResult, DistC, AngleC } from '../../types/geometry';

/**
 * Position-Based-Dynamics constraint solver for the room polygon. Locked edge
 * lengths and locked interior angles become hard constraints, projected by
 * Gauss-Seidel relaxation; free vertices absorb the motion so the polygon flexes
 * as a linkage while the locks hold. The current edit is expressed as a `Driver`
 * that removes degrees of freedom (pin a vertex, force an edge length or an
 * angle). Iterating from the CURRENT positions keeps the solution on its current
 * branch (stable dragging, no jump to the mirror solution).
 */

/** Free vertices get inverse-mass 1; locked substructure is near-rigid. */
const W_FREE = 1;
const W_STIFF = 1e-3;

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
  // Starting pose (drivers' pins applied) for the Newton fallback below.
  const px0 = [...px];
  const py0 = [...py];
  let tight = within(px, py, tightLen, tightAng);
  for (let it = 0; it < iterations && !tight; it++) {
    for (const k of dist) projectDist(k);
    for (const k of angles) projectAngle(k);
    // Drivers last: the edit wins, structural locks reconverge next sweep.
    for (const k of driverDist) projectDist(k);
    for (const k of driverAngles) projectAngle(k);
    tight = within(px, py, tightLen, tightAng);
  }

  let ox = round ? px.map((v) => Math.round(v)) : px;
  let oy = round ? py.map((v) => Math.round(v)) : py;
  // `ok` reflects the COMMITTED (rounded) result at the loose contract tolerance
  // (matches locksSatisfied / commitVerts, so the store's accept/reject agrees).
  let ok = within(ox, oy, lenTol, angleTol);
  // Typed edits only (length / angle drivers): a drag (pin) re-solves on every
  // pointer move, where this heavier fallback would make the drag lag.
  if (!ok && !drivers.some((d) => d.kind === 'pin')) {
    // Relaxation stalls on long locked chains (the correction has to crawl through
    // near-rigid vertices) and reports a feasible edit as impossible. Retry with a
    // Newton solve of the same constraints, as LOCALLY as possible: first only the
    // corners next to the edit may move, then the neighbourhood widens one corner
    // at a time along the outline — the first pose that satisfies every lock wins.
    const seeds = new Set<number>();
    for (const k of driverDist) seeds.add(k.b);
    for (const k of driverAngles) [k.a, k.b].forEach((i) => seeds.add(i));
    for (let i = 0; i < n; i++) if (w[i] === 0) [(i + n - 1) % n, (i + 1) % n].forEach((j) => seeds.add(j));
    for (let hops = 0; hops <= Math.ceil(n / 2) && !ok; hops++) {
      const wk = w.map((wi, i) => {
        let d = n;
        for (const sd of seeds) d = Math.min(d, Math.abs(i - sd), n - Math.abs(i - sd));
        return d <= hops ? wi : 0;
      });
      if (wk.every((v) => v === 0)) continue;
      const nx = [...px0];
      const ny = [...py0];
      if (!newtonSolve(nx, ny, wk, allDist, allAngles, ccw, tightLen, tightAng)) continue;
      const rx = round ? nx.map((v) => Math.round(v)) : nx;
      const ry = round ? ny.map((v) => Math.round(v)) : ny;
      if (within(rx, ry, lenTol, angleTol)) {
        ox = rx;
        oy = ry;
        ok = true;
      }
    }
  }
  const out = vertices.map((v, i) => ({ ...v, x: ox[i], y: oy[i] }));
  return { vertices: out, ok };
}

/** Angle residuals are scaled from radians to ~mm so both kinds weigh alike. */
const ANGLE_SCALE = 1000;

/**
 * Damped, weighted minimum-norm Gauss-Newton on the constraint residuals (in
 * place). Each step moves the vertices as little as possible — weighted by the
 * inverse masses `w`, so free corners move first, locked ones barely and pinned
 * ones (w = 0) never — to zero the linearised residuals:
 *   Δ = W Jᵀ (J W Jᵀ + λI)⁻¹ (−r)
 * Starting from the current pose keeps the solution on its current branch.
 * Returns true once every constraint is within the given tolerances.
 */
function newtonSolve(
  px: number[],
  py: number[],
  w: number[],
  dist: DistC[],
  angles: AngleC[],
  ccw: boolean,
  lenTol: number,
  angTol: number,
): boolean {
  const n = px.length;
  const wrap = (d: number): number => ((((d + 180) % 360) + 360) % 360) - 180;
  const rows: Array<{ vs: number[]; f: () => number }> = [
    ...dist.map((k) => ({ vs: [k.a, k.b], f: () => Math.hypot(px[k.b] - px[k.a], py[k.b] - py[k.a]) - k.L })),
    ...angles.map((k) => ({
      vs: [k.c, k.a, k.b],
      f: () => ((wrap(angleAt(px, py, k.c, k.a, k.b, ccw) - k.deg) * Math.PI) / 180) * ANGLE_SCALE,
    })),
  ];
  const m = rows.length;
  if (m === 0) return true;
  const converged = (): boolean =>
    dist.every((k) => Math.abs(Math.hypot(px[k.b] - px[k.a], py[k.b] - py[k.a]) - k.L) <= lenTol) &&
    angles.every((k) => Math.abs(wrap(angleAt(px, py, k.c, k.a, k.b, ccw) - k.deg)) <= angTol);
  const norm = (): number => rows.reduce((acc, r) => acc + r.f() ** 2, 0);

  const H = 1e-4;
  let damping = 1e-9;
  for (let it = 0; it < 100; it++) {
    if (converged()) return true;
    // Sparse Jacobian rows (central differences): column 2i = x_i, 2i+1 = y_i.
    const r = rows.map((row) => row.f());
    const J = rows.map((row) =>
      row.vs.flatMap((i) => {
        const out: Array<[number, number]> = [];
        for (const [arr, col] of [
          [px, 2 * i],
          [py, 2 * i + 1],
        ] as const) {
          if (w[i] === 0) continue;
          const v0 = arr[i];
          arr[i] = v0 + H;
          const fp = row.f();
          arr[i] = v0 - H;
          const fm = row.f();
          arr[i] = v0;
          out.push([col, (fp - fm) / (2 * H)]);
        }
        return out;
      }),
    );
    // A = J W Jᵀ + λI (m × m, dense).
    const A = Array.from({ length: m }, () => new Array<number>(m).fill(0));
    for (let a = 0; a < m; a++)
      for (let b = a; b < m; b++) {
        let sum = 0;
        for (const [ca, va] of J[a]) for (const [cb, vb] of J[b]) if (ca === cb) sum += va * vb * w[ca >> 1];
        A[a][b] = sum;
        A[b][a] = sum;
      }
    let tr = 0;
    for (let a = 0; a < m; a++) tr += A[a][a];
    const scale = tr / m || 1;
    // Levenberg-Marquardt damping: redundant locks (e.g. a fully locked
    // rectangle) make J W Jᵀ singular, so grow λ until a step reduces the
    // residual, and relax it again after a success.
    const e0 = norm();
    const bx = [...px];
    const by = [...py];
    let improved = false;
    for (let tries = 0; tries < 12 && !improved; tries++, damping *= 10) {
      const Ad = A.map((row, a) => row.map((v, b) => (a === b ? v + damping * scale : v)));
      const y = solveLinear(Ad, r.map((v) => -v));
      if (!y) continue;
      const dx = new Array<number>(n).fill(0);
      const dy = new Array<number>(n).fill(0);
      for (let a = 0; a < m; a++)
        for (const [c, v] of J[a]) {
          const d = w[c >> 1] * v * y[a];
          if (c & 1) dy[c >> 1] += d;
          else dx[c >> 1] += d;
        }
      for (let i = 0; i < n; i++) {
        px[i] = bx[i] + dx[i];
        py[i] = by[i] + dy[i];
      }
      improved = norm() < e0;
    }
    if (!improved) {
      px.splice(0, n, ...bx);
      py.splice(0, n, ...by);
      return converged();
    }
    damping = Math.max(damping / 100, 1e-9);
  }
  return converged();
}

/** Gaussian elimination with partial pivoting; null when singular. */
function solveLinear(A: number[][], b: number[]): number[] | null {
  const m = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < m; c++) {
    let p = c;
    for (let r = c + 1; r < m; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-300) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < m; r++) {
      const f = M[r][c] / M[c][c];
      if (f !== 0) for (let k = c; k <= m; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array<number>(m).fill(0);
  for (let r = m - 1; r >= 0; r--) {
    let sum = M[r][m];
    for (let k = r + 1; k < m; k++) sum -= M[r][k] * x[k];
    x[r] = sum / M[r][r];
  }
  return x;
}
