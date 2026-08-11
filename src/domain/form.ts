import { SNAPSHOT_VERSION } from './constants';
import type { Baie, Block, Mode, Row, RowOverrides, Sens, StockCut } from '../types/engine';
import type { PlanForm, WallFlip } from '../types/form';
import type { StoredGeometry } from '../types/geometry';
import type { Snapshot } from '../types/snapshot';
import { asUnit } from '../utils/units';

/** A rectangular room as a CCW polygon spanning `lar × pro`. */
export type { StoredGeometry };

export function rectGeometry(lar: number, pro: number): StoredGeometry {
  return {
    vertices: [
      { id: 1, x: 0, y: 0 },
      { id: 2, x: lar, y: 0 },
      { id: 3, x: lar, y: pro },
      { id: 4, x: 0, y: pro },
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
function skewedRect(lar: number, pro: number, skew: number): StoredGeometry {
  const g = rectGeometry(lar, pro);
  g.vertices[3] = { id: 4, x: 0, y: pro - Math.abs(skew) };
  return g;
}

/**
 * Fixed default room size (the original index.html width × depth). The shape is
 * now edited on the plan canvas, so these seed the demo rectangle instead of
 * living on the form — keeping the pure-form engine fallback byte-identical.
 */
export const DEFAULT_ROOM = { lar: 3350, pro: 3530 } as const;

/** Factory defaults (the original index.html input values). */
export const DEFAULT_FORM: PlanForm = {
  jeu: 8,
  baie: 'E',
  lameL: 2200,
  lameW: 180,
  minL: 300,
  minLAuto: true,
  sens: 'perp',
  mode: 'bal',
  dec: 0.3333,
  amo: 0,
  pas: 5,
  wCol: '0',
  sym: true,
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
export const DEFAULT_GEOMETRY: StoredGeometry = rectGeometry(DEFAULT_ROOM.lar, DEFAULT_ROOM.pro);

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
      jeu: String(form.jeu),
      baie: form.baie,
      lameL: String(form.lameL),
      lameW: String(form.lameW),
      minL: String(form.minL),
      sens: form.sens,
      mode: form.mode,
      dec: String(form.dec),
      amo: String(form.amo),
      pas: String(form.pas),
      wCol: form.wCol,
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
    jeu: num('jeu', DEFAULT_FORM.jeu),
    baie: (f.baie as Baie) || DEFAULT_FORM.baie,
    lameL: num('lameL', DEFAULT_FORM.lameL),
    lameW: num('lameW', DEFAULT_FORM.lameW),
    minL: num('minL', DEFAULT_FORM.minL),
    sens: (f.sens as Sens) || DEFAULT_FORM.sens,
    mode: (f.mode as Mode) || DEFAULT_FORM.mode,
    dec: num('dec', DEFAULT_FORM.dec),
    amo: num('amo', DEFAULT_FORM.amo),
    pas: num('pas', DEFAULT_FORM.pas),
    wCol: (f.wCol as WallFlip) || DEFAULT_FORM.wCol,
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
  const legacyLar = Number(f.lar) || DEFAULT_ROOM.lar;
  const legacyPro = Number(f.pro) || DEFAULT_ROOM.pro;
  const legacySkew = f.skew !== undefined && f.skew !== '' ? Number(f.skew) : 0;
  const geometry: StoredGeometry =
    s.geo && Array.isArray(s.geo.vertices) && s.geo.vertices.length >= 3
      ? s.geo
      : legacySkew
        ? skewedRect(legacyLar, legacyPro, legacySkew)
        : rectGeometry(legacyLar, legacyPro);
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
