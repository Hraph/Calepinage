import type { Block, Row, RowOverrides, StockCut } from './engine';
import type { StoredGeometry } from './geometry';

/** Machine-readable state round-tripped through storage and JSON export. */
export interface Snapshot {
  /** Snapshot schema version. */
  v: number;
  /** Free-form room shape (v5+). Absent in older snapshots → derived from `f`. */
  geo?: StoredGeometry;
  /** Input field values, by id. */
  f: Record<string, string>;
  /** Checkbox flag values, by id. */
  b: Record<string, boolean>;
  blocks: Block[];
  rowOv: RowOverrides;
  /** Frozen geometry of laid ("posé") rows, keyed by row name (e.g. "R08"). */
  laid: Record<string, Row>;
  /** Rows validated as laid by hand but stock-neutral (e.g. ["R03"]). Absent in older snapshots. */
  validated?: string[];
  seq: number;
  /** Physical off-cuts owned by the user, reused first in unlocked rows. */
  stock: StockCut[];
  /** Next stock code counter. */
  stockSeq: number;
}
