import type { Pt } from '../../types/geometry';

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

/**
 * Snap a point: vertex magnet takes priority (within `magnetDist`), otherwise
 * grid rounding. Returns the point unchanged when neither applies.
 */
export function snap(pt: Pt, o: SnapOpts): Pt {
  if (o.magnet && o.vertices && o.vertices.length) {
    const d = o.magnetDist ?? 20;
    let best = d * d;
    let hit: Pt | null = null;
    for (const v of o.vertices) {
      const dd = (v.x - pt.x) ** 2 + (v.y - pt.y) ** 2;
      if (dd < best) {
        best = dd;
        hit = v;
      }
    }
    if (hit) return { x: hit.x, y: hit.y };
  }
  if (o.grid && o.gridStep > 0) {
    return {
      x: Math.round(pt.x / o.gridStep) * o.gridStep,
      y: Math.round(pt.y / o.gridStep) * o.gridStep,
    };
  }
  return { x: pt.x, y: pt.y };
}
