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
