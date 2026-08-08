import type { Block, RowOverrides } from './engine';

/** Machine-readable state round-tripped through storage and JSON export. */
export interface Snapshot {
  /** Snapshot schema version. */
  v: number;
  /** Input field values, by id. */
  f: Record<string, string>;
  /** Checkbox flag values, by id. */
  b: Record<string, boolean>;
  blocks: Block[];
  rowOv: RowOverrides;
  seq: number;
}
