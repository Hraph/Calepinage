import type { LayFrame, Pt, Vertex } from '../../types/geometry';

/** Project a room-frame point into the laying frame: returns `{ x: u, y: v }`. */
export function toLayFrame(p: Pt, lay: LayFrame): Pt {
  const c = Math.cos(lay.angle);
  const s = Math.sin(lay.angle);
  const dx = p.x - lay.ox;
  const dy = p.y - lay.oy;
  return { x: dx * c + dy * s, y: -dx * s + dy * c };
}

/** Inverse of `toLayFrame`: a laying-frame point `{ x: u, y: v }` back to room mm. */
export function fromLayFrame(uv: Pt, lay: LayFrame): Pt {
  const c = Math.cos(lay.angle);
  const s = Math.sin(lay.angle);
  return { x: lay.ox + uv.x * c - uv.y * s, y: lay.oy + uv.x * s + uv.y * c };
}

/**
 * Build a laying frame from a chosen départ wall: origin at the wall's start
 * vertex, `u` axis along the wall direction.
 */
export function startWallToLayFrame(vertices: Vertex[], wallIndex: number): LayFrame {
  const n = vertices.length;
  const a = vertices[((wallIndex % n) + n) % n];
  const b = vertices[((wallIndex + 1) % n + n) % n];
  return {
    angle: Math.atan2(b.y - a.y, b.x - a.x),
    ox: a.x,
    oy: a.y,
    startWall: wallIndex,
  };
}
