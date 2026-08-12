import type { Block } from '../../../types/engine';
import type { Pt } from '../../../types/geometry';
import type { Corner } from '../../../types/planView';

/** Resize a block by dragging `corner` to (mx, my); the opposite corner is fixed. */
export function resizeBlock(b: Block, corner: Corner, mx: number, my: number): Partial<Block> {
  let x1 = b.x;
  let y1 = b.y;
  let x2 = b.x + b.w;
  let y2 = b.y + b.h;
  if (corner === 'nw') {
    x1 = mx;
    y1 = my;
  } else if (corner === 'ne') {
    x2 = mx;
    y1 = my;
  } else if (corner === 'se') {
    x2 = mx;
    y2 = my;
  } else {
    x1 = mx;
    y2 = my;
  }
  return {
    x: Math.round(Math.min(x1, x2)),
    y: Math.round(Math.min(y1, y2)),
    w: Math.round(Math.max(Math.abs(x2 - x1), 100)),
    h: Math.round(Math.max(Math.abs(y2 - y1), 100)),
  };
}

export function projectOnEdge(p: Pt, a: Pt, b: Pt): Pt {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: a.x + t * dx, y: a.y + t * dy };
}
