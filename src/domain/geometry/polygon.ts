import { EPS } from '../constants';
import type { Pt } from '../../types/geometry';

/** A covered interval along the u axis (mm). */
export type Span = [number, number];

/** Axis-aligned bounding box of a polygon. */
export function bbox(poly: Pt[]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  w: number;
  h: number;
} {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of poly) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

/** Signed polygon area (positive when the vertices wind counter-clockwise). */
export function signedArea(poly: Pt[]): number {
  let a = 0;
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % n];
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

/** Absolute polygon area (mm²). */
export function polygonArea(poly: Pt[]): number {
  return Math.abs(signedArea(poly));
}

/** Intersection point of two lines given by a point + direction, or null if parallel. */
function lineIntersect(
  a: { px: number; py: number; dx: number; dy: number },
  b: { px: number; py: number; dx: number; dy: number },
): Pt | null {
  const denom = a.dx * b.dy - a.dy * b.dx;
  if (Math.abs(denom) < 1e-9) return null;
  const t = ((b.px - a.px) * b.dy - (b.py - a.py) * b.dx) / denom;
  return { x: a.px + t * a.dx, y: a.py + t * a.dy };
}

/**
 * Offset a simple polygon inward by `d` (mm): shift each edge along its inward
 * normal and recompute the vertices as intersections of the shifted edges.
 * Exact for rectangles/convex polygons; reflex corners are handled by the
 * clipping library in a later phase.
 */
export function insetPolygon(poly: Pt[], d: number): Pt[] {
  const n = poly.length;
  if (n < 3 || d === 0) return poly.map((p) => ({ ...p }));
  const ccw = signedArea(poly) > 0;
  const lines = poly.map((a, i) => {
    const b = poly[(i + 1) % n];
    // Left normal of the edge direction (b - a): interior side for a CCW polygon.
    let nx = a.y - b.y;
    let ny = b.x - a.x;
    const len = Math.hypot(nx, ny) || 1;
    nx /= len;
    ny /= len;
    if (!ccw) {
      nx = -nx;
      ny = -ny;
    }
    return { px: a.x + nx * d, py: a.y + ny * d, dx: b.x - a.x, dy: b.y - a.y };
  });
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const prev = lines[(i - 1 + n) % n];
    const cur = lines[i];
    out.push(lineIntersect(prev, cur) ?? { x: poly[i].x, y: poly[i].y });
  }
  return out;
}

/** Horizontal spans (x-ranges) of a polygon at height `v`, via the even-odd rule. */
function spansAt(poly: Pt[], v: number): Span[] {
  const xs: number[] = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const y0 = a.y;
    const y1 = b.y;
    // Half-open crossing rule (include lower endpoint, exclude upper) so shared
    // vertices are not double-counted.
    if ((y0 <= v && v < y1) || (y1 <= v && v < y0)) {
      const t = (v - y0) / (y1 - y0);
      xs.push(a.x + t * (b.x - a.x));
    }
  }
  xs.sort((p, q) => p - q);
  const spans: Span[] = [];
  for (let i = 0; i + 1 < xs.length; i += 2) spans.push([xs[i], xs[i + 1]]);
  return spans;
}

/** Clip spans to [lo, hi], dropping empty ones. */
function clipSpans(spans: Span[], lo: number, hi: number): Span[] {
  const out: Span[] = [];
  for (const [a, b] of spans) {
    const s = Math.max(a, lo);
    const e = Math.min(b, hi);
    if (e - s > EPS) out.push([s, e]);
  }
  return out;
}

/** Intersection of two sorted, disjoint span lists. */
function intersectSpans(a: Span[], b: Span[]): Span[] {
  const out: Span[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    const s = Math.max(a[i][0], b[j][0]);
    const e = Math.min(a[i][1], b[j][1]);
    if (e - s > EPS) out.push([s, e]);
    if (a[i][1] < b[j][1]) i++;
    else j++;
  }
  return out;
}

/**
 * The u-intervals of a polygon that are covered across the whole horizontal band
 * `[v0, v1]` (conservative: a plank must be supported over the full row height).
 * Rectangle → `[[0, U]]`; an L/notched band → several intervals; a slanted wall
 * → a shortened interval. Result is clipped to `[0, U]`.
 */
export function bandIntervals(poly: Pt[], v0: number, v1: number, U: number): Span[] {
  const { minY, maxY } = bbox(poly);
  const lo = Math.min(v0, v1);
  const hi = Math.max(v0, v1);
  // Sample the band ends (clamped strictly inside the polygon's v-range so an
  // end sitting on a horizontal wall does not degenerate) plus any polygon
  // vertex strictly inside the band, where coverage can change.
  const clamp = (v: number): number => Math.max(minY, Math.min(v, maxY - 1e-6));
  const sampleVs = new Set<number>([clamp(lo), clamp(hi)]);
  for (const p of poly) if (p.y > lo + EPS && p.y < hi - EPS) sampleVs.add(clamp(p.y));
  let cover: Span[] | null = null;
  for (const v of sampleVs) {
    const s = clipSpans(spansAt(poly, v), 0, U);
    cover = cover === null ? s : intersectSpans(cover, s);
    if (cover.length === 0) break;
  }
  return (cover ?? []).filter(([a, b]) => b - a > EPS);
}

/** Axis-aligned rectangle polygon [0,0]→[w,0]→[w,h]→[0,h] (CCW). */
export function rectPolygon(w: number, h: number): Pt[] {
  return [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];
}
