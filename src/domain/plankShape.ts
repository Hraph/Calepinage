import { BEVEL_MIN, EPS } from './constants';
import type { Pt } from '../types/geometry/Pt';
import type { Piece, Row } from '../types/engine';
import type { PlankCut } from '../types/plankCut';

/** Sutherland–Hodgman clip of a polygon by an axis-aligned rectangle (u,v). */
export function clipRect(poly: Pt[], uMin: number, uMax: number, v0: number, v1: number): Pt[] {
  let pts: Pt[] = poly.map((p) => ({ x: p.x, y: p.y }));
  const edge = (inside: (p: Pt) => boolean, cut: (a: Pt, b: Pt) => Pt): void => {
    const out: Pt[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const ai = inside(a);
      const bi = inside(b);
      if (ai) out.push(a);
      if (ai !== bi) out.push(cut(a, b));
    }
    pts = out;
  };
  edge((p) => p.x >= uMin, (a, b) => ({ x: uMin, y: a.y + ((b.y - a.y) * (uMin - a.x)) / (b.x - a.x) }));
  edge((p) => p.x <= uMax, (a, b) => ({ x: uMax, y: a.y + ((b.y - a.y) * (uMax - a.x)) / (b.x - a.x) }));
  edge((p) => p.y >= v0, (a, b) => ({ y: v0, x: a.x + ((b.x - a.x) * (v0 - a.y)) / (b.y - a.y) }));
  edge((p) => p.y <= v1, (a, b) => ({ y: v1, x: a.x + ((b.x - a.x) * (v1 - a.y)) / (b.y - a.y) }));
  return pts;
}

/** Footprint extent along Y at a fixed X — the plank's WIDTH at length `x`. */
export function widthAt(fp: Pt[], x: number): number {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < fp.length; i++) {
    const a = fp[i];
    const b = fp[(i + 1) % fp.length];
    if ((a.x <= x && x <= b.x) || (b.x <= x && x <= a.x)) {
      const y = Math.abs(b.x - a.x) < 1e-6 ? (a.y + b.y) / 2 : a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
  }
  return lo <= hi ? hi - lo : 0;
}

/** Footprint extent along X at a fixed Y — the plank's LENGTH at width `y`. */
export function lengthAt(fp: Pt[], y: number): number {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < fp.length; i++) {
    const a = fp[i];
    const b = fp[(i + 1) % fp.length];
    if ((a.y <= y && y <= b.y) || (b.y <= y && y <= a.y)) {
      const x = Math.abs(b.y - a.y) < 1e-6 ? (a.x + b.x) / 2 : a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y);
      lo = Math.min(lo, x);
      hi = Math.max(hi, x);
    }
  }
  return lo <= hi ? hi - lo : 0;
}

/**
 * Compute a piece's cut descriptor: clip its overshoot rect to the room polygon
 * exactly like the plan does (matches what you see), then measure the widths at
 * both ends, the lengths on both long edges and the cut angle. Returns `null`
 * when the footprint degenerates (< 3 vertices) — the views then render nothing.
 *
 * The clip rect matches the plan's overshoot box: `piece.bevel` (a wall
 * u-crossing on start/end) widens it to `[min(s0,s1) .. max(e0,e1)]`; a plain
 * square cut uses `[u .. u+len]`. The band is `[v0 .. min(v0+w, V)]`.
 */
export function plankShape(piece: Piece, row: Row, polyLay: Pt[], V: number, W: number): PlankCut | null {
  const b = piece.bevel;
  const v0 = row.v0;
  const v1 = Math.min(row.v0 + row.w, V);
  const uMin = b ? Math.min(b.s0, b.s1) : piece.u;
  const uMax = b ? Math.max(b.e0, b.e1) : piece.u + piece.len;
  const fp = clipRect(polyLay, uMin, uMax, v0, v1);
  if (fp.length < 3) return null;

  const bu0 = Math.min(...fp.map((p) => p.x));
  const bu1 = Math.max(...fp.map((p) => p.x));
  const bLen = bu1 - bu0;
  const eu = Math.max(1, bLen * 0.03);
  const ev = Math.max(1, (v1 - v0) * 0.03);
  const widthStart = widthAt(fp, bu0 + eu); // width at the low-u end
  const widthEnd = widthAt(fp, bu1 - eu); // width at the high-u end
  const lenTop = lengthAt(fp, v0 + ev); // length along the v0 edge
  const lenBot = lengthAt(fp, v1 - ev); // length along the v1 edge
  const widthVaries = Math.abs(widthStart - widthEnd) > BEVEL_MIN;
  // Narrower than its row ALL along its length (start, middle, end) → the plank
  // is ripped on its own; a slanted END only narrows it near that end.
  const widthMax = Math.max(widthStart, widthEnd, widthAt(fp, (bu0 + bu1) / 2));
  const pieceRipped = widthMax < row.w - BEVEL_MIN;
  // A wall running along the row leaves one long edge without floor: that is a
  // rip, not a slanted end, so its lengths are not compared.
  const lengthVaries = !pieceRipped && Math.abs(lenTop - lenBot) > BEVEL_MIN;
  const ripped = row.ripped || pieceRipped; // long edge sawn narrower than a full plank
  const removed = pieceRipped ? W - widthMax : row.w < W - EPS ? W - row.w : 0;
  // Cut angle from the plank's long edge: a diagonal rip over the length, or a
  // square-end miter over the width.
  const angle = widthVaries
    ? Math.round((Math.atan2(Math.abs(widthStart - widthEnd), Math.max(1, bLen)) * 180) / Math.PI)
    : Math.round((Math.atan2(Math.max(1, row.w), Math.max(1, Math.abs(lenTop - lenBot))) * 180) / Math.PI);

  return {
    footprint: fp,
    widthStart,
    widthEnd,
    lenTop,
    lenBot,
    angle,
    widthVaries,
    lengthVaries,
    ripped,
    widthMax: Math.min(widthMax, row.w),
    removed,
  };
}
