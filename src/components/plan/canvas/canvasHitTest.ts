import { projectOnEdge } from './canvasGeometry';
import { angleCtrl, wallLockPos, openingSeg, openingLabelPos } from './canvasLabels';
import type { Pt, Vertex, Opening } from '../../../types/geometry';
import type { Block } from '../../../types/engine';
import type { Corner, Hit } from '../../../types/planView';
import type { PlanTool } from '../../../types/plan';
import type { Unit } from '../../../types/units';

/** Everything the geometric hit-test reads from the live canvas state. */
export interface HitCtx {
  verts: Vertex[];
  openings: Opening[];
  blocks: Block[];
  selObstacle: number | null;
  ccw: boolean;
  unit: Unit;
  /** Constant-size (world units) handle/label metrics. */
  dotR: number;
  font: number;
  /** Hit-tolerance multiplier (enlarged for coarse pointers). */
  hitK: number;
}

/** Our own geometric hit-test — deterministic, no Konva hit-graph quirks. */
export function hitTest(c: HitCtx, p: Pt): Hit {
  const { verts, blocks, openings, selObstacle, ccw, unit, dotR, font, hitK } = c;
  const n = verts.length;
  for (const v of verts)
    if (Math.hypot(p.x - v.x, p.y - v.y) < dotR * 3.5 * hitK) return { kind: 'vertex', id: v.id };
  // Resize handles of the selected obstacle (corners).
  if (selObstacle != null) {
    const b = blocks.find((bl) => bl.id === selObstacle);
    if (b) {
      const corners: Array<[Corner, number, number]> = [
        ['nw', b.x, b.y],
        ['ne', b.x + b.w, b.y],
        ['se', b.x + b.w, b.y + b.h],
        ['sw', b.x, b.y + b.h],
      ];
      for (const [corner, cx, cy] of corners)
        if (Math.hypot(p.x - cx, p.y - cy) < dotR * 2.6 * hitK) return { kind: 'obstacleHandle', id: b.id, corner };
    }
  }
  for (let i = 0; i < n; i++) {
    const { ax, ay, lx, ly } = angleCtrl(verts, i, font);
    if (Math.hypot(p.x - lx, p.y - ly) < font * 1.2 * hitK) return { kind: 'lock', id: verts[i].id };
    if (Math.hypot(p.x - ax, p.y - ay) < font * 1.6 * hitK) return { kind: 'angle', id: verts[i].id };
    const wl = wallLockPos(verts, i, ccw, font, unit);
    if (Math.hypot(p.x - wl.lx, p.y - wl.ly) < font * 1.2 * hitK) return { kind: 'wallLock', wall: i };
  }
  for (const b of blocks)
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return { kind: 'obstacle', id: b.id };
  for (const o of openings) {
    const g = openingSeg(verts, o);
    const foot = projectOnEdge(p, { x: g.sx, y: g.sy }, { x: g.ex, y: g.ey });
    if (Math.hypot(p.x - foot.x, p.y - foot.y) < dotR * 2.6 * hitK) return { kind: 'opening', id: o.id };
    const { lx, ly } = openingLabelPos(g, ccw, font);
    if (Math.hypot(p.x - lx, p.y - ly) < font * 1.6 * hitK) return { kind: 'opening', id: o.id };
  }
  for (let i = 0; i < n; i++) {
    const foot = projectOnEdge(p, verts[i], verts[(i + 1) % n]);
    if (Math.hypot(p.x - foot.x, p.y - foot.y) < dotR * 2.6 * hitK) return { kind: 'wall', wall: i, foot };
  }
  return { kind: 'empty' };
}

/** Stable hover key for a hit (drives the render's hover highlight). */
export function hoverKey(h: Hit): string | null {
  switch (h.kind) {
    case 'vertex':
      return `v:${h.id}`;
    case 'angle':
      return `ang:${h.id}`;
    case 'lock':
      return `lock:${h.id}`;
    case 'wallLock':
      return `wlock:${h.wall}`;
    case 'wall':
      return `wall:${h.wall}`;
    case 'obstacle':
    case 'obstacleHandle':
      return `pil:${h.id}`;
    case 'opening':
      return `op:${h.id}`;
    default:
      return null;
  }
}

/** CSS cursor for the current tool over a given hit. */
export function cursorFor(tool: PlanTool, h: Hit): string {
  if (tool === 'measure' || tool === 'draw') return 'crosshair';
  if (tool === 'move') return 'grab';
  if (tool === 'door' || tool === 'window') return h.kind === 'wall' || h.kind === 'opening' ? 'copy' : 'default';
  if (h.kind === 'vertex') return tool === 'select' ? 'grab' : 'pointer';
  if (h.kind === 'lock' || h.kind === 'wallLock') return 'pointer';
  if (h.kind === 'angle') return 'text';
  if (h.kind === 'obstacleHandle') return h.corner === 'nw' || h.corner === 'se' ? 'nwse-resize' : 'nesw-resize';
  if (h.kind === 'obstacle') return 'move';
  if (h.kind === 'opening') return 'move';
  if (h.kind === 'wall') return tool === 'walls' ? 'copy' : tool === 'start' ? 'pointer' : 'text';
  return 'default';
}
