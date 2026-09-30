/**
 * The laying frame: direction and origin of the plank rows over the polygon.
 * The `u` axis (plank length direction) is `(cos angle, sin angle)`; `v` is its
 * perpendicular. Replaces the old axis-aligned `sens`/`baie`/`uHoriz`/flip model.
 */
export interface LayFrame {
  /** Laying direction in radians (u axis). */
  angle: number;
  /** Origin in the room frame (mm) — the (u,v) = (0,0) corner. */
  ox: number;
  oy: number;
  /** Index of the starting wall (edge) the first row starts against. */
  startWall: number;
  /**
   * The pose (row 1, plank 1) starts at the starting wall's END corner
   * (vertices[startWall + 1]) instead of its start corner. Absent = start corner.
   */
  startFromEnd?: boolean;
}
