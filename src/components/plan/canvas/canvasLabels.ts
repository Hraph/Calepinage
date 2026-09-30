import { fmtLen } from '../../../utils/units';
import type { Unit } from '../../../types/units';
import type { Vertex } from '../../../types/geometry';
import type { Seg } from '../../../types/planView';

/** Screen positions of a vertex's angle label + lock glyph (mirrors the render). */
export function angleCtrl(
  verts: Vertex[],
  i: number,
  font: number,
): { ax: number; ay: number; lx: number; ly: number } {
  const n = verts.length;
  const cur = verts[i];
  const prev = verts[(i - 1 + n) % n];
  const next = verts[(i + 1) % n];
  let bx = prev.x - cur.x + (next.x - cur.x);
  let by = prev.y - cur.y + (next.y - cur.y);
  const bl = Math.hypot(bx, by) || 1;
  bx /= bl;
  by /= bl;
  const ax = cur.x + bx * font * 2.7;
  const ay = cur.y + by * font * 2.7;
  return { ax, ay, lx: ax + font * 1.8, ly: ay };
}

/** Screen position of a wall's length lock glyph (mirrors the render). */
export function wallLockPos(
  verts: Vertex[],
  i: number,
  ccw: boolean,
  font: number,
  unit: Unit,
): { lx: number; ly: number } {
  const n = verts.length;
  const a = verts[i];
  const b = verts[(i + 1) % n];
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const len = Math.round(Math.hypot(b.x - a.x, b.y - a.y));
  const label = fmtLen(len, unit);
  let nx = -(b.y - a.y);
  let ny = b.x - a.x;
  const nl = Math.hypot(nx, ny) || 1;
  nx = (nx / nl) * (ccw ? 1 : -1);
  ny = (ny / nl) * (ccw ? 1 : -1);
  return {
    lx: mid.x + nx * font * 1.2 + label.length * font * 0.27 + font,
    ly: mid.y + ny * font * 1.2,
  };
}

/** Endpoints + direction of an opening's segment on its wall. */
export function openingSeg(
  verts: Vertex[],
  o: { wallIndex: number; offset: number; width: number },
): Seg {
  const n = verts.length;
  const a = verts[o.wallIndex % n];
  const b = verts[(o.wallIndex + 1) % n];
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const ux = (b.x - a.x) / len;
  const uy = (b.y - a.y) / len;
  const off = Math.max(0, Math.min(o.offset, len - o.width));
  const sx = a.x + ux * off;
  const sy = a.y + uy * off;
  const ex = a.x + ux * (off + o.width);
  const ey = a.y + uy * (off + o.width);
  return { sx, sy, ex, ey, mx: (sx + ex) / 2, my: (sy + ey) / 2, ux, uy };
}

/** World position of an opening's label (mirrors the render), offset off the wall. */
export function openingLabelPos(g: Seg, ccw: boolean, font: number): { lx: number; ly: number } {
  const nx = -g.uy * (ccw ? 1 : -1);
  const ny = g.ux * (ccw ? 1 : -1);
  return { lx: g.mx + nx * font * 1.1, ly: g.my + ny * font * 1.1 };
}
