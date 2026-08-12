import { snap } from '../../../domain/geometry';
import { projectOnEdge } from './canvasGeometry';
import type { Pt, Vertex } from '../../../types/geometry';

/** Everything the measure/point snapping needs from the live canvas state. */
export interface SnapCtx {
  grid: boolean;
  gridStep: number;
  magnet: boolean;
  verts: Vertex[];
  /** World length of `px` screen pixels. */
  wpx: (px: number) => number;
}

/** Grid + vertex magnet snap for editing (optionally excluding one vertex id). */
export function snapPt(c: SnapCtx, p: Pt, exclude?: number): Pt {
  return snap(p, {
    grid: c.grid,
    gridStep: c.gridStep,
    magnet: c.magnet,
    vertices: c.verts.filter((v) => v.id !== exclude),
    magnetDist: c.wpx(14),
  });
}

/**
 * Snap for the measure tool: prefer geometry over the grid so a point can land
 * ON a wall (vertices first, then wall edges), falling back to grid/raw. Without
 * this the grid snap would pull points off any non-grid-aligned wall.
 * `onVertex` marks an exact vertex hit — axis snapping yields to it.
 */
export function snapMeasure(c: SnapCtx, p: Pt): { pt: Pt; onVertex: boolean } {
  const { verts, magnet, wpx } = c;
  const n = verts.length;
  if (magnet) {
    const md = wpx(14);
    let bv: Pt | null = null;
    let bvd = md;
    for (const v of verts) {
      const d = Math.hypot(p.x - v.x, p.y - v.y);
      if (d < bvd) {
        bvd = d;
        bv = { x: v.x, y: v.y };
      }
    }
    if (bv) return { pt: bv, onVertex: true };
    let bw: Pt | null = null;
    let bwd = md;
    for (let i = 0; i < n; i++) {
      const f = projectOnEdge(p, verts[i], verts[(i + 1) % n]);
      const d = Math.hypot(p.x - f.x, p.y - f.y);
      if (d < bwd) {
        bwd = d;
        bw = { x: Math.round(f.x), y: Math.round(f.y) };
      }
    }
    if (bw) return { pt: bw, onVertex: false };
  }
  return { pt: snapPt(c, p), onVertex: false };
}

/**
 * Endpoint B of the measure ruler, relative to anchor A: geometry-snapped, then
 * constrained to a perfectly horizontal / vertical line when B lands within a
 * few pixels of A's axis. An exact vertex snap wins over the axis lock.
 */
export function snapMeasureB(c: SnapCtx, a: Pt, p: Pt): Pt {
  const { pt, onVertex } = snapMeasure(c, p);
  if (onVertex || !c.magnet) return pt;
  const tol = c.wpx(8);
  const adx = Math.abs(pt.x - a.x);
  const ady = Math.abs(pt.y - a.y);
  if (ady <= tol && ady < adx) return { x: pt.x, y: a.y }; // horizontal
  if (adx <= tol && adx < ady) return { x: a.x, y: pt.y }; // vertical
  return pt;
}
