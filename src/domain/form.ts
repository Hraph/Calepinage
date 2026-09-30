import { SNAPSHOT_VERSION } from './constants';
import type { Block, Mode, Row, RowOverrides, StockCut } from '../types/engine';
import type { PlanForm } from '../types/form';
import type { StoredGeometry } from '../types/geometry';
import type { Snapshot } from '../types/snapshot';
import { asUnit } from '../utils/units';

/** A rectangular room as a CCW polygon spanning `lar × pro`. */
export type { StoredGeometry };

export function rectGeometry(width: number, depth: number): StoredGeometry {
  return {
    vertices: [
      { id: 1, x: 0, y: 0 },
      { id: 2, x: width, y: 0 },
      { id: 3, x: width, y: depth },
      { id: 4, x: 0, y: depth },
    ],
    openings: [],
    lay: { angle: 0, ox: 0, oy: 0, startWall: 0 },
  };
}

/**
 * Rectangle whose far wall (y = pro) slants inward on the x = 0 side by `skew`,
 * reproducing the historical out-of-square outline. Only used to rebuild the
 * polygon for pre-v5 snapshots that stored obliquity in the legacy `f.skew`.
 */
function skewedRect(width: number, depth: number, skew: number): StoredGeometry {
  const g = rectGeometry(width, depth);
  g.vertices[3] = { id: 4, x: 0, y: depth - Math.abs(skew) };
  return g;
}

/**
 * Fixed default room size (the original index.html width × depth). The shape is
 * now edited on the plan canvas, so these seed the demo rectangle instead of
 * living on the form — keeping the pure-form engine fallback byte-identical.
 */
export const DEFAULT_ROOM = { width: 3350, depth: 3530 } as const;

/** Factory defaults (the original index.html input values). */
export const DEFAULT_FORM: PlanForm = {
  gap: 8,
  plankL: 2200,
  plankW: 180,
  minL: 300,
  minLAuto: true,
  mode: 'bal',
  offsetFrac: 0.3333,
  seed: 0,
  adjustStep: 5,
  sym: true,
  rowShift: 0,
  lbls: false,
  avoidSelfReuse: true,
  unit: 'mm',
};

/** Default blocks (Retrait 1 / Retrait 2) and next id. */
export const DEFAULT_BLOCKS: Block[] = [
  { id: 1, x: 0, y: 1280, w: 600, h: 2250, nm: 'Retrait 1' },
  { id: 2, x: 600, y: 2570, w: 300, h: 960, nm: 'Retrait 2' },
];
export const DEFAULT_SEQ = 3;

/** Default room shape: a clean rectangle from the factory dimensions. */
export const DEFAULT_GEOMETRY: StoredGeometry = rectGeometry(DEFAULT_ROOM.width, DEFAULT_ROOM.depth);

/** No physical stock by default; codes start at S01. */
export const DEFAULT_STOCK: StockCut[] = [];
export const DEFAULT_STOCK_SEQ = 1;

/** Build a persistable snapshot from the typed form + store collections. */
export function buildSnapshot(
  form: PlanForm,
  blocks: Block[],
  rowOv: RowOverrides,
  seq: number,
  laid: Record<string, Row>,
  validated: string[],
  stock: StockCut[],
  stockSeq: number,
  geometry: StoredGeometry = DEFAULT_GEOMETRY,
): Snapshot {
  return {
    v: SNAPSHOT_VERSION,
    geo: geometry,
    f: {
      gap: String(form.gap),
      plankL: String(form.plankL),
      plankW: String(form.plankW),
      minL: String(form.minL),
      mode: form.mode,
      offsetFrac: String(form.offsetFrac),
      seed: String(form.seed),
      rowShift: String(form.rowShift),
      adjustStep: String(form.adjustStep),
      unit: form.unit,
    },
    b: { sym: form.sym, lbls: form.lbls, avoidSelfReuse: form.avoidSelfReuse, minLAuto: form.minLAuto },
    blocks,
    rowOv,
    laid,
    validated,
    seq,
    stock,
    stockSeq,
  };
}

/** Parse a migrated snapshot back into a typed form (+ collections). */
export function readSnapshot(s: Snapshot): {
  form: PlanForm;
  blocks: Block[];
  rowOv: RowOverrides;
  laid: Record<string, Row>;
  validated: string[];
  seq: number;
  stock: StockCut[];
  stockSeq: number;
  geometry: StoredGeometry;
} {
  const f = s.f ?? {};
  const b = s.b ?? {};
  const num = (k: keyof PlanForm, d: number): number =>
    f[k] !== undefined && f[k] !== '' ? Number(f[k]) : d;
  const form: PlanForm = {
    gap: num('gap', DEFAULT_FORM.gap),
    plankL: num('plankL', DEFAULT_FORM.plankL),
    plankW: num('plankW', DEFAULT_FORM.plankW),
    minL: num('minL', DEFAULT_FORM.minL),
    mode: (f.mode as Mode) || DEFAULT_FORM.mode,
    offsetFrac: num('offsetFrac', DEFAULT_FORM.offsetFrac),
    seed: num('seed', DEFAULT_FORM.seed),
    rowShift: num('rowShift', DEFAULT_FORM.rowShift),
    adjustStep: num('adjustStep', DEFAULT_FORM.adjustStep),
    sym: b.sym ?? DEFAULT_FORM.sym,
    lbls: b.lbls ?? DEFAULT_FORM.lbls,
    avoidSelfReuse: b.avoidSelfReuse ?? DEFAULT_FORM.avoidSelfReuse,
    minLAuto: b.minLAuto ?? DEFAULT_FORM.minLAuto,
    unit: asUnit(f.unit),
  };
  // Geometry: use the stored polygon, or derive a rectangle from the RAW legacy
  // form for pre-v5 snapshots. `lar/pro/skew` are no longer form fields, so read
  // them straight from the stored map to rebuild the room outline (the same
  // pattern the removed `skew` field already used for the slanted far wall).
  const legacyWidth = Number(f.lar) || DEFAULT_ROOM.width;
  const legacyDepth = Number(f.pro) || DEFAULT_ROOM.depth;
  const legacySkew = f.skew !== undefined && f.skew !== '' ? Number(f.skew) : 0;
  const geometry: StoredGeometry =
    s.geo && Array.isArray(s.geo.vertices) && s.geo.vertices.length >= 3
      ? s.geo
      : legacySkew
        ? skewedRect(legacyWidth, legacyDepth, legacySkew)
        : rectGeometry(legacyWidth, legacyDepth);
  return {
    form,
    blocks: Array.isArray(s.blocks) ? s.blocks : [],
    rowOv: s.rowOv ?? {},
    laid: s.laid ?? {},
    validated: Array.isArray(s.validated) ? s.validated : [],
    seq: s.seq || DEFAULT_SEQ,
    stock: Array.isArray(s.stock) ? s.stock : DEFAULT_STOCK,
    stockSeq: s.stockSeq || DEFAULT_STOCK_SEQ,
    geometry,
  };
}
