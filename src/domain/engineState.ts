import { DEFAULT_ROOM } from './form';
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
 * - Without `geometry`: a plain rectangular room from `DEFAULT_ROOM` (pure-form/
 *   test path). Obliquity, if any, must come through an explicit `geometry`.
 * - With `geometry`: the free-form polygon (vertices in room mm) drives the
 *   shape — inset by `jeu`, mapped into the (unflipped) laying frame. `lar/pro`
 *   become the polygon's bounding box (obliquity is a vertex).
 *
 * For the pure-form path `flipU/flipV` stay a rendering concern (applied by
 * `makePx`), so `polyLay` is not pre-flipped. For the polygon path they encode
 * the départ-wall origin and ARE baked into `polyLay` (see below).
 */
export function toEngineState(form: PlanForm, geometry?: GeometryInput): EngineState {
  const L = form.lameL;
  const W = form.lameW;
  const { jeu, sens } = form;

  // Pure-form path only (tests): a nominal orientation. The real app takes the
  // polygon path, which recomputes `uHoriz` from the départ wall below.
  let uHoriz = sens === 'perp';
  let flipU = form.wCol === '1';
  // Rectangular/pure-form path only: default the first-row side. For the polygon
  // path (the real app) `flipV` is recomputed from the départ wall below.
  let flipV = true;

  let lar: number;
  let pro: number;
  let polyLay: Pt[];
  let surfGross: number;
  let originX = 0;
  let originY = 0;

  if (geometry && geometry.vertices.length >= 3) {
    const verts = geometry.vertices.map((v) => ({ x: v.x, y: v.y }));
    const nv = verts.length;
    // Planks run parallel to the départ wall. The départ wall is also the pose
    // origin: the first, full plank sits flush against it and cuts fall toward
    // the opposite wall. We bake that into `polyLay` by reflecting the laying
    // frame so the wall lands at v = 0 (and its start corner at u = 0); `flipU/
    // flipV` then map that frame back onto the plan for display (`makePx`) and
    // block projection, so the result keeps the plan-editor orientation.
    const sw = ((geometry.lay?.startWall ?? 0) % nv + nv) % nv;
    const a = verts[sw];
    const b = verts[(sw + 1) % nv];
    uHoriz = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);

    const bb = bbox(verts);
    lar = bb.w;
    pro = bb.h;
    originX = bb.minX;
    originY = bb.minY;
    const Uw = (uHoriz ? bb.w : bb.h) - 2 * jeu;
    const Vw = (uHoriz ? bb.h : bb.w) - 2 * jeu;

    // Where the départ wall sits in the (unflipped) laying frame decides the
    // reflection: its distance along v (perpendicular) puts it at the row origin;
    // its start corner along u sets the length origin. The départ wall alone
    // fixes the first-row side; `wCol` stays a user override for which end the
    // lengths start from.
    const na = { x: a.x - bb.minX, y: a.y - bb.minY };
    const nbv = { x: b.x - bb.minX, y: b.y - bb.minY };
    const vExtent = uHoriz ? bb.h : bb.w;
    const vWall = uHoriz ? na.y : na.x;
    const uA = uHoriz ? na.x : na.y;
    const uB = uHoriz ? nbv.x : nbv.y;
    flipV = vWall > vExtent / 2;
    flipU = uA > uB !== (form.wCol === '1');

    // Normalise to the origin, inset by the perimeter gap, map room → laying
    // frame (uHoriz swaps the axes; jeu offsets to the usable area), then reflect
    // per flipU/flipV so the départ wall is at the frame origin.
    const norm = verts.map((p) => ({ x: p.x - bb.minX, y: p.y - bb.minY }));
    const inset = insetPolygon(norm, jeu);
    polyLay = inset.map((p) => {
      const u = (uHoriz ? p.x : p.y) - jeu;
      const v = (uHoriz ? p.y : p.x) - jeu;
      return { x: flipU ? Uw - u : u, y: flipV ? Vw - v : v };
    });
    surfGross = polygonArea(verts);
  } else {
    lar = DEFAULT_ROOM.lar;
    pro = DEFAULT_ROOM.pro;
    const U0 = (uHoriz ? lar : pro) - 2 * jeu;
    const V0 = (uHoriz ? pro : lar) - 2 * jeu;
    polyLay = [
      { x: 0, y: 0 },
      { x: U0, y: 0 },
      { x: U0, y: V0 },
      { x: 0, y: V0 },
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
    sens,
    uHoriz,
    mode: form.mode,
    MIN: Math.max(80, form.minLAuto ? 2 * W : form.minL || 300),
    flipV,
    flipU,
    step: Math.round(L * form.dec),
    amorce: form.amo,
    sym: form.sym,
    avoidSelfReuse: form.avoidSelfReuse,
    U,
    V,
    polyLay,
    surfGross,
    originX,
    originY,
  };
}
