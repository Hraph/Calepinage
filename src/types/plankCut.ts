import type { Pt } from './geometry/Pt';

/**
 * Plank cut geometry, computed once by the engine (see `domain/plankShape`) and
 * consumed verbatim by the views. A plank against a wall is usually ripped on a
 * DIAGONAL, so its WIDTH varies along the length (e.g. 18 → 9); sometimes instead
 * a square end meets a slanted wall and its LENGTH varies. Both cases are captured
 * here so neither view has to re-clip or re-measure — the popover draws the
 * labels, the plan projects the footprint.
 */
export interface PlankCut {
  /** The plank's REAL footprint, clipped to the room outline, in (u,v) laying coords. */
  footprint: Pt[];
  /** Width (mm) at the low-u end. */
  widthStart: number;
  /** Width (mm) at the high-u end. */
  widthEnd: number;
  /** Length (mm) along the v0 (top) edge. */
  lenTop: number;
  /** Length (mm) along the v1 (bottom) edge. */
  lenBot: number;
  /** Cut angle (deg): diagonal-rip over length, or square-end miter over width. */
  angle: number;
  /** Width tapers end-to-end beyond the bevel threshold (diagonal rip). */
  widthVaries: boolean;
  /** Length differs top-to-bottom beyond the bevel threshold (slanted end). */
  lengthVaries: boolean;
  /**
   * Ripped narrower than a full board: the whole row, or just this plank when
   * its floor is narrower than the row all along its length (a wall running
   * along the row).
   */
  ripped: boolean;
  /** Widest kept width (mm) over the plank's length. */
  widthMax: number;
  /** Amount rabotée off the full board width (mm); 0 if not ripped. */
  removed: number;
}
