import { bbox, insetPolygon, polygonArea } from './geometry';
import type { EngineState } from '../types/engine';
import type { PlanForm } from '../types/form';
import type { Pt, Vertex } from '../types/geometry';

/** Free-form room shape fed to `toEngineState` (when editing a polygon). */
export interface GeometryInput {
  vertices: Vertex[];
  /** Laying frame — only the départ wall index is used here. */
  lay?: { startWall: number };
}

/**
 * Derive the pure engine input from the typed form — port of the original
 * `state()`, reading `form` instead of the DOM. Pure and testable.
 *
 * The room floor polygon is passed to the engine as `polyLay` (laying frame,
 * already inset by `jeu`, bbox at the origin, spanning `U × V`). The engine
 * carves each row band against it (`bandIntervals`).
 *
 * - Without `geometry`: a rectangular room from `lar/pro`; an out-of-square wall
 *   (`skew`) slants the far edge (kept for the pure-form/test path).
 * - With `geometry`: the free-form polygon (vertices in room mm) drives the
 *   shape — inset by `jeu`, mapped into the (unflipped) laying frame. `lar/pro`
 *   become the polygon's bounding box; `skew` is ignored (obliquity is a vertex).
 *
 * `flipU/flipV` stay a pure rendering concern (applied by `makePx`), so `polyLay`
 * is never pre-flipped here.
 */
export function toEngineState(form: PlanForm, geometry?: GeometryInput): EngineState {
  const L = form.lameL;
  const W = form.lameW;
  const { jeu, baie, sens } = form;

  let uHoriz = sens === 'perp' ? baie === 'E' || baie === 'W' : !(baie === 'E' || baie === 'W');
  let flipU = form.wCol === '1';
  let flipV = form.wRow === '1';

  let lar: number;
  let pro: number;
  let polyLay: Pt[];
  let surfGross: number;
  let originX = 0;
  let originY = 0;

  if (geometry && geometry.vertices.length >= 3) {
    const verts = geometry.vertices.map((v) => ({ x: v.x, y: v.y }));
    const nv = verts.length;
    // Planks run parallel to the départ wall; no display flip so the calepinage
    // keeps the same orientation as the plan editor.
    const sw = ((geometry.lay?.startWall ?? 0) % nv + nv) % nv;
    const a = verts[sw];
    const b = verts[(sw + 1) % nv];
    uHoriz = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
    flipU = false;
    flipV = false;

    const bb = bbox(verts);
    lar = bb.w;
    pro = bb.h;
    originX = bb.minX;
    originY = bb.minY;
    // Normalise to the origin, inset by the perimeter gap, then map room → laying
    // frame (uHoriz swaps the axes; jeu offsets to the usable area). No flips.
    const norm = verts.map((p) => ({ x: p.x - bb.minX, y: p.y - bb.minY }));
    const inset = insetPolygon(norm, jeu);
    polyLay = inset.map((p) => ({
      x: (uHoriz ? p.x : p.y) - jeu,
      y: (uHoriz ? p.y : p.x) - jeu,
    }));
    surfGross = polygonArea(verts);
  } else {
    lar = form.lar;
    pro = form.pro;
    const U0 = (uHoriz ? lar : pro) - 2 * jeu;
    const V0 = (uHoriz ? pro : lar) - 2 * jeu;
    const SK = Math.abs(form.skew || 0);
    polyLay = [
      { x: 0, y: 0 },
      { x: U0, y: 0 },
      { x: U0, y: V0 },
      { x: 0, y: V0 - SK },
    ];
    surfGross = lar * pro;
  }

  const U = (uHoriz ? lar : pro) - 2 * jeu;
  const V = (uHoriz ? pro : lar) - 2 * jeu;

  return {
    L,
    W,
    lar,
    pro,
    jeu,
    baie,
    sens,
    uHoriz,
    mode: form.mode,
    MIN: Math.max(80, form.minL || 300),
    flipV,
    flipU,
    step: Math.round(L * form.dec),
    amorce: form.amo,
    sym: form.sym,
    skew: geometry ? 0 : form.skew || 0,
    U,
    V,
    polyLay,
    surfGross,
    originX,
    originY,
  };
}
