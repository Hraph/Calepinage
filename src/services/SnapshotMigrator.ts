import { SNAPSHOT_VERSION } from '../domain/constants';
import type { Block, Row, RowOverrides, StockCut } from '../types/engine';
import type { StoredGeometry } from '../types/geometry';
import type { Snapshot } from '../types/snapshot';
import type { RawSnapshot } from '../types/io';

/** French → English rename of the form field keys stored in `f`/`b` (v8 → v9). */
const FIELD_RENAMES: Record<string, string> = {
  lameL: 'plankL',
  lameW: 'plankW',
  jeu: 'gap',
  amo: 'seed',
  pas: 'adjustStep',
  dec: 'offsetFrac',
};

/** French → English rename of the persisted enum VALUES (v8 → v9). */
const FACE_RENAMES: Record<string, string> = { mâle: 'male', femelle: 'female', coupe: 'cut' };
const KIND_RENAMES: Record<string, string> = { court: 'short', long: 'long' };
const SRC_RENAMES: Record<string, string> = { neuve: 'new', chute: 'offcut' };
const STOCK_END_RENAMES: Record<string, string> = { femelle: 'female', rien: 'none', male: 'male' };

/** Rename the keys of a flat record per `map`, leaving unmapped keys untouched. */
function renameKeys(rec: unknown, map: Record<string, string>): Record<string, unknown> {
  if (!rec || typeof rec !== 'object') return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rec as Record<string, unknown>)) out[map[k] ?? k] = v;
  return out;
}

/** Remap a value via `map` when it is a mapped string; otherwise return it unchanged. */
function remapVal(v: unknown, map: Record<string, string>): unknown {
  return typeof v === 'string' && map[v] !== undefined ? map[v] : v;
}

/** Deep-remap the French enum values inside a persisted, frozen `laid` piece face. */
function migrateFace(face: unknown): unknown {
  if (!face || typeof face !== 'object') return face;
  const f = face as Record<string, unknown>;
  return { ...f, kind: remapVal(f.kind, KIND_RENAMES), face: remapVal(f.face, FACE_RENAMES) };
}

/** Deep-remap the French enum values inside the persisted, frozen `laid` rows. */
function migrateLaid(laid: unknown): unknown {
  if (!laid || typeof laid !== 'object') return laid ?? {};
  const out: Record<string, unknown> = {};
  for (const [name, row] of Object.entries(laid as Record<string, unknown>)) {
    if (!row || typeof row !== 'object') {
      out[name] = row;
      continue;
    }
    const r = row as Record<string, unknown>;
    const pieces = Array.isArray(r.pieces)
      ? r.pieces.map((p) => {
          if (!p || typeof p !== 'object') return p;
          const pc = p as Record<string, unknown>;
          const faces = pc.faces && typeof pc.faces === 'object' ? (pc.faces as Record<string, unknown>) : null;
          return {
            ...pc,
            src: remapVal(pc.src, SRC_RENAMES),
            faces: faces
              ? {
                  ...faces,
                  top: migrateFace(faces.top),
                  bottom: migrateFace(faces.bottom),
                  left: migrateFace(faces.left),
                  right: migrateFace(faces.right),
                }
              : pc.faces,
          };
        })
      : r.pieces;
    out[name] = { ...r, pieces };
  }
  return out;
}

/** Remap the persisted `end` of each physical stock off-cut (French → English). */
function migrateStock(stock: unknown): unknown {
  if (!Array.isArray(stock)) return stock;
  return stock.map((c) => {
    if (!c || typeof c !== 'object') return c;
    const cut = c as Record<string, unknown>;
    return { ...cut, end: remapVal(cut.end, STOCK_END_RENAMES) };
  });
}

/**
 * v8 → v9: rename every French code identifier baked into the persisted state to
 * its English equivalent — form field keys (`f`/`b`), and the enum VALUES frozen
 * inside `laid` rows and physical `stock`. Legacy `f.lar/pro/skew` are left as-is
 * (read straight by `readSnapshot` to rebuild pre-v5 geometry).
 */
function migrateV8toV9(d: RawSnapshot): RawSnapshot {
  return {
    ...d,
    v: 9,
    f: renameKeys(d.f, FIELD_RENAMES),
    b: renameKeys(d.b, FIELD_RENAMES),
    laid: migrateLaid(d.laid),
    stock: migrateStock(d.stock),
  };
}

/**
 * Upgrades untrusted snapshots (from storage or an imported file, possibly from
 * an older or newer app version) to the current shape.
 */
export class SnapshotMigrator {
  /**
   * Migration steps, keyed by the version they upgrade *from*. `migrate` chains
   * them up to the current version.
   */
  private readonly steps: Record<number, (raw: RawSnapshot) => RawSnapshot> = {
    // v1 → v2: introduce the "locked" (laid rows) map.
    1: (d) => ({ ...d, v: 2, locked: {} }),
    // v2 → v3: introduce the physical off-cut stock.
    2: (d) => ({ ...d, v: 3, stock: [], stockSeq: 1 }),
    // v3 → v4: laid rows now store full frozen geometry (keyed by row name),
    // not trame-key booleans — the old `locked` map can't be converted, so drop it.
    3: ({ locked: _drop, ...d }) => ({ ...d, v: 4, laid: {} }),
    // v4 → v5: introduce the free-form room polygon (`geo`). Left absent here and
    // derived from the rectangular form (`f.lar/pro/skew`) by `readSnapshot`.
    4: (d) => ({ ...d, v: 5 }),
    // v5 → v6: row overrides went from a single first-joint number per interval
    // to a full per-plank length list. The old number can't be faithfully
    // re-expanded, so drop overrides (ephemeral tweaks; laid rows are unaffected).
    5: (d) => ({ ...d, v: 6, rowOv: {} }),
    // v6 → v7: introduce the display/entry unit (`f.unit`). Left absent here
    // and defaulted to 'mm' by `readSnapshot` (via `asUnit`).
    6: (d) => ({ ...d, v: 7 }),
    // v7 → v8: introduce auto minimum-cut length (`b.minLAuto`, = 2× plank width).
    // Pre-existing plans keep their explicit `f.minL`, so pin auto off for them;
    // new plans default it on via DEFAULT_FORM.
    7: (d) => ({ ...d, v: 8, b: { ...((d.b as Record<string, boolean>) ?? {}), minLAuto: false } }),
    // v8 → v9: French → English rename of persisted code identifiers (form field
    // keys in `f`/`b`, and the enum values frozen in `laid` rows and `stock`).
    8: (d) => migrateV8toV9(d),
  };

  /**
   * - Older versions are stepped up through `steps`.
   * - Newer-than-known versions are accepted leniently: known fields are kept.
   * - Returns `null` when the payload carries no usable field map.
   */
  migrate(raw: unknown): Snapshot | null {
    if (!raw || typeof raw !== 'object') return null;
    let doc = raw as RawSnapshot;
    if (!doc.f || typeof doc.f !== 'object') return null;
    let v = typeof doc.v === 'number' ? doc.v : 1;
    while (v < SNAPSHOT_VERSION && this.steps[v]) {
      doc = this.steps[v](doc);
      v = typeof doc.v === 'number' ? doc.v : v + 1;
    }
    return {
      v: SNAPSHOT_VERSION,
      f: doc.f as Record<string, string>,
      b: (doc.b as Record<string, boolean>) ?? {},
      blocks: Array.isArray(doc.blocks) ? (doc.blocks as Block[]) : [],
      rowOv: (doc.rowOv as RowOverrides) ?? {},
      laid: (doc.laid as Record<string, Row>) ?? {},
      validated: Array.isArray(doc.validated) ? (doc.validated as string[]) : [],
      seq: typeof doc.seq === 'number' ? doc.seq : 1,
      stock: Array.isArray(doc.stock) ? (doc.stock as StockCut[]) : [],
      stockSeq: typeof doc.stockSeq === 'number' ? doc.stockSeq : 1,
      geo: (doc.geo as StoredGeometry | undefined) ?? undefined,
    };
  }
}
