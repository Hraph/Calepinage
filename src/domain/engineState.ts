import { DEFAULT_ROOM } from './form';
import { bbox, insetPolygon, polygonArea } from './geometry';
import type { EngineState } from '../types/engine';
import type { PlanForm } from '../types/form';
import type { Pt, Vertex } from '../types/geometry';

/** Free-form room shape fed to `toEngineState` (when editing a polygon). */
export interface GeometryInput {
  vertices: Vertex[];
  /** Laying frame — only the starting wall index is used here. */
  lay?: { startWall: number };
}

/**
 * Derive the pure engine input from the typed form — port of the original
 * `state()`, reading `form` instead of the DOM. Pure and testable.
 *
 * The room floor polygon is passed to the engine as `polyLay` (laying frame,
 * already inset by `gap`, bbox at the origin, spanning `U × V`). The engine
 * carves each row band against it (`bandIntervals`).
 *
 * - Without `geometry`: a plain rectangular room from `DEFAULT_ROOM` (pure-form/
 *   test path). Obliquity, if any, must come through an explicit `geometry`.
 * - With `geometry`: the free-form polygon (vertices in room mm) drives the
 *   shape — inset by `gap`, mapped into the (unflipped) laying frame. `roomW/roomD`
 *   become the polygon's bounding box (obliquity is a vertex).
 *
 * For the pure-form path `flipU/flipV` stay a rendering concern (applied by
 * `makePx`), so `polyLay` is not pre-flipped. For the polygon path they encode
 * the starting-wall origin and ARE baked into `polyLay` (see below).
 */
export function toEngineState(form: PlanForm, geometry?: GeometryInput): EngineState {
  const L = form.plankL;
  const W = form.plankW;
  const { gap } = form;

  // Pure-form path only (tests): a nominal orientation. The real app takes the
  // polygon path, which recomputes `uHoriz`, `flipU` and `flipV` from the starting
  // wall below.
  let uHoriz = true;
  let flipU = false;
  let flipV = true;

  let roomW: number;
  let roomD: number;
  let polyLay: Pt[];
  let surfGross: number;
  let originX = 0;
  let originY = 0;

  if (geometry && geometry.vertices.length >= 3) {
    const verts = geometry.vertices.map((v) => ({ x: v.x, y: v.y }));
    const nv = verts.length;
    // Planks run parallel to the starting wall. The starting wall is also the pose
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
    roomW = bb.w;
    roomD = bb.h;
    originX = bb.minX;
    originY = bb.minY;
    const Uw = (uHoriz ? bb.w : bb.h) - 2 * gap;
    const Vw = (uHoriz ? bb.h : bb.w) - 2 * gap;

    // The starting wall's distance along v (perpendicular) puts the first row at
    // the frame origin (`flipV`); its start corner (`a`, the wall's first vertex)
    // sets the length origin — `flipU = uA > uB` lands `a` at u = 0, so the pose
    // starts from that corner. These flips only orient the plan (`makePx`) and the
    // block projection; the plank end schematic no longer uses them (the compass
    // is a fixed engraving — see `PlankFaces`).
    const vExtent = uHoriz ? bb.h : bb.w;
    const vWall = uHoriz ? a.y - bb.minY : a.x - bb.minX;
    const uA = uHoriz ? a.x : a.y;
    const uB = uHoriz ? b.x : b.y;
    flipV = vWall > vExtent / 2;
    flipU = uA > uB;

    // Normalise to the origin, inset by the perimeter gap, map room → laying
    // frame (uHoriz swaps the axes; gap offsets to the usable area), then reflect
    // per flipU/flipV so the starting wall is at the frame origin.
    const norm = verts.map((p) => ({ x: p.x - bb.minX, y: p.y - bb.minY }));
    const inset = insetPolygon(norm, gap);
    polyLay = inset.map((p) => {
      const u = (uHoriz ? p.x : p.y) - gap;
      const v = (uHoriz ? p.y : p.x) - gap;
      return { x: flipU ? Uw - u : u, y: flipV ? Vw - v : v };
    });
    surfGross = polygonArea(verts);
  } else {
    roomW = DEFAULT_ROOM.width;
    roomD = DEFAULT_ROOM.depth;
    const U0 = (uHoriz ? roomW : roomD) - 2 * gap;
    const V0 = (uHoriz ? roomD : roomW) - 2 * gap;
    polyLay = [
      { x: 0, y: 0 },
      { x: U0, y: 0 },
      { x: U0, y: V0 },
      { x: 0, y: V0 },
    ];
    surfGross = roomW * roomD;
  }

  const U = (uHoriz ? roomW : roomD) - 2 * gap;
  const V = (uHoriz ? roomD : roomW) - 2 * gap;

  return {
    L,
    W,
    roomW,
    roomD,
    gap,
    uHoriz,
    mode: form.mode,
    MIN: Math.max(80, form.minLAuto ? 2 * W : form.minL || 300),
    flipV,
    flipU,
    step: Math.round(L * form.offsetFrac),
    seed: form.seed,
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
