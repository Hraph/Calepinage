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

/** Sorted x-crossings of the polygon boundary at height `v` (scanline). */
export function wallCrossings(poly: Pt[], v: number): number[] {
  const xs: number[] = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const y0 = a.y;
    const y1 = b.y;
    if ((y0 <= v && v < y1) || (y1 <= v && v < y0)) xs.push(a.x + ((v - y0) / (y1 - y0)) * (b.x - a.x));
  }
  return xs.sort((p, q) => p - q);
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

/** Merge a list of spans into sorted, non-overlapping spans (their union). */
function unionSpans(spans: Span[]): Span[] {
  if (spans.length === 0) return [];
  const s = spans.map((x) => [x[0], x[1]] as Span).sort((a, b) => a[0] - b[0]);
  const out: Span[] = [s[0]];
  for (let i = 1; i < s.length; i++) {
    const last = out[out.length - 1];
    if (s[i][0] <= last[1] + EPS) last[1] = Math.max(last[1], s[i][1]);
    else out.push(s[i]);
  }
  return out;
}

/**
 * The u-intervals of a row band `[v0, v1]`, taken as the UNION of the polygon's
 * coverage over the band (its ends + any vertex inside it). A plank is laid
 * wherever any part of the row is inside the polygon and then cut (clipped) to
 * the exact outline — so slanted walls are fully covered with cut planks and no
 * triangular gap remains. A gap that spans the whole band (a real notch) stays
 * uncovered. Rectangle → `[[0, U]]`. Result is clipped to `[0, U]`.
 */
export function bandIntervals(poly: Pt[], v0: number, v1: number, U: number): Span[] {
  const { minY, maxY } = bbox(poly);
  const lo = Math.min(v0, v1);
  const hi = Math.max(v0, v1);
  const clamp = (v: number): number => Math.max(minY, Math.min(v, maxY - 1e-6));
  const sampleVs = new Set<number>([clamp(lo), clamp(hi)]);
  for (const p of poly) if (p.y > lo + EPS && p.y < hi - EPS) sampleVs.add(clamp(p.y));
  let all: Span[] = [];
  for (const v of sampleVs) all = all.concat(clipSpans(spansAt(poly, v), 0, U));
  return unionSpans(all).filter(([a, b]) => b - a > EPS);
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
