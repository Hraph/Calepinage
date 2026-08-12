import type { Pt } from './Pt';

export interface SnapOpts {
  /** Snap to the grid. */
  grid: boolean;
  /** Grid step (mm). */
  gridStep: number;
  /** Snap to nearby vertices (magnet). */
  magnet: boolean;
  /** Candidate vertices to snap onto. */
  vertices?: Pt[];
  /** Magnet capture distance (mm). */
  magnetDist?: number;
}
