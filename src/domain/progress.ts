import type { LayoutResult, Row } from '../types/engine';

/** Laying progress: what is already laid ("posé") vs what remains. */
export interface Progress {
  posedRows: number;
  totalRows: number;
  /** Laid surface (m²). */
  laidArea: number;
  /** Total surface to lay (m²) — equals `d.posed`. */
  totalArea: number;
  /** Boards (plank segments) laid. */
  laidBoards: number;
  /** Total boards to lay. */
  totalBoards: number;
}

/** Surface of a single row (m²): Σ piece lengths × row width. */
function rowArea(row: Row): number {
  return (row.pieces.reduce((a, p) => a + p.len, 0) * row.w) / 1e6;
}

/**
 * Split the layout into laid vs remaining. A row counts as laid when its
 * geometry is frozen (present in `laid`) OR it is validated by hand and
 * stock-neutral (name in `validated`). The two states are mutually exclusive.
 * Pure.
 */
export function computeProgress(
  d: LayoutResult,
  laid: Record<string, Row>,
  validated: string[] = [],
): Progress {
  const validatedSet = new Set(validated);
  let posedRows = 0;
  let laidArea = 0;
  let laidBoards = 0;
  let totalBoards = 0;
  for (const row of d.rows) {
    totalBoards += row.pieces.length;
    if (laid[row.name] || validatedSet.has(row.name)) {
      posedRows++;
      laidArea += rowArea(row);
      laidBoards += row.pieces.length;
    }
  }
  return {
    posedRows,
    totalRows: d.rows.length,
    laidArea,
    totalArea: d.posed,
    laidBoards,
    totalBoards,
  };
}
