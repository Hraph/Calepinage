import type { Cut, CutType, StockCut, StockEnd } from '../types/engine';

/**
 * Maps a user-entered intact end onto the engine's off-cut type.
 * Mirrors the labels already used in the cut list (`CutList` `TY`):
 * `male → R` (male downstream, starts a row), `female → L` (female upstream, finishes
 * a row), `none → X` (two raw ends, isolated strip only).
 */
export function endToCutType(end: StockEnd): CutType {
  switch (end) {
    case 'male':
      return 'R';
    case 'female':
      return 'L';
    default:
      return 'X';
  }
}

/**
 * Converts the user's physical stock into seed off-cuts for `LayoutEngine`.
 * Setting `fromRow = code` makes every piece cut from a stock board carry the
 * code in `Piece.from`, reusing the existing reuse-marker plumbing.
 */
export function seedCuts(stock: StockCut[]): Cut[] {
  return stock.map((s) => ({
    len: s.len,
    type: endToCutType(s.end),
    fromRow: s.code,
    usedBy: null,
    stock: true,
    code: s.code,
  }));
}
