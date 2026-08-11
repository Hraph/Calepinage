import { NARROW_CUT_W, SMALL_CUT_AREA, SMALL_CUT_LEN } from './constants';
import type { LayoutResult, Piece } from '../types/engine';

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

/**
 * Classify a piece against the parquet thresholds. Narrowness is a property of
 * the row (its ripped width), so it takes precedence over shortness.
 */
export function pieceFlag(piece: Piece, rowW: number): CutFlag {
  if (rowW < NARROW_CUT_W) return 'narrow';
  if (piece.len < SMALL_CUT_LEN || piece.len * rowW < SMALL_CUT_AREA) return 'small';
  return null;
}

/** Laying loss as a % of purchased surface — mirrors BenchService's formula. */
export function lossPct(d: LayoutResult): number {
  const purchased = (d.planks * d.L * d.W) / 1e6;
  return purchased > 0 ? (100 * (purchased - d.posed)) / purchased : 0;
}

/** Count small/narrow cuts across every piece and compute the loss percentage. */
export function analyzeCuts(d: LayoutResult): CutMetrics {
  let smallCuts = 0;
  let narrowCuts = 0;
  for (const row of d.rows) {
    for (const piece of row.pieces) {
      const flag = pieceFlag(piece, row.w);
      if (flag === 'small') smallCuts++;
      else if (flag === 'narrow') narrowCuts++;
    }
  }
  return { smallCuts, narrowCuts, lossPct: lossPct(d) };
}
