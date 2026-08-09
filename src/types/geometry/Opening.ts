/** Kind of wall opening. */
export type OpeningKind = 'door' | 'window';

/**
 * A door or window attached to a wall (the edge between vertex `wallIndex` and
 * the next one). Currently a visual/dimension entity — it does not alter the
 * plank computation (a threshold would require modelling wall thickness).
 */
export interface Opening {
  /** Stable internal id. */
  id: number;
  kind: OpeningKind;
  /** Index of the wall (edge) it sits on: vertices[wallIndex] → next. */
  wallIndex: number;
  /** Offset from the wall's start vertex, along the wall (mm). */
  offset: number;
  /** Opening width along the wall (mm). */
  width: number;
}
