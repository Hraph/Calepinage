/** Kind of quality breach for a single piece, or null when it is acceptable. */
export type CutFlag = 'small' | 'narrow' | null;

/** Aggregated cut-quality metrics for a whole layout. */
export interface CutMetrics {
  /** Pieces too short (or too small in area) along the board. */
  smallCuts: number;
  /** Pieces sitting in a row ripped narrower than the threshold. */
  narrowCuts: number;
  /** Laying loss as a percentage of purchased material. */
  lossPct: number;
}
