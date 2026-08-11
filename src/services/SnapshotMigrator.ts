import { SNAPSHOT_VERSION } from '../domain/constants';
import type { Block, Row, RowOverrides, StockCut } from '../types/engine';
import type { StoredGeometry } from '../types/geometry';
import type { Snapshot } from '../types/snapshot';

type RawSnapshot = Record<string, unknown>;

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
