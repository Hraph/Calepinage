/** Snapping options for the next point of an outline being drawn (world mm). */
export interface DrawSnapOpts {
  /** Typed segment length (mm); overrides the pointer distance when set. */
  fixedLen?: number | null;
  /** Distance to the first point under which the outline closes. */
  closeTol: number;
  /** Distance under which an axis-aligned end aligns with a placed point. */
  tol: number;
  /** Angle window (degrees) for direction snapping. */
  angleTolDeg: number;
}
