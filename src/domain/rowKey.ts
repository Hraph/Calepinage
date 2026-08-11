import type { Row } from '../types/engine';

/**
 * Pattern key of a row = the key of its first interval carrying an adjustable
 * first joint (`f !== null`). This is the key used by `rowOv`, `sel` and
 * `locked`. Returns `undefined` for rows with no adjustable joint.
 */
export function trameKey(row: Row): string | undefined {
  return row.ivs.find((o) => o.f !== null)?.key;
}
