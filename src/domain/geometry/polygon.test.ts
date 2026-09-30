import { describe, expect, it } from 'vitest';
import { bandIntervals, bbox, insetPolygon, polygonArea, rectPolygon } from './polygon';
import type { Pt } from '../../types/geometry';

describe('rectPolygon / bbox / polygonArea', () => {
  it('builds an origin rectangle and measures it', () => {
    const r = rectPolygon(100, 60);
    const b = bbox(r);
    expect([b.minX, b.minY, b.w, b.h]).toEqual([0, 0, 100, 60]);
    expect(polygonArea(r)).toBe(6000);
  });
});

describe('insetPolygon', () => {
  it('insets a rectangle by the perimeter gap (U=lar-2jeu, V=pro-2jeu)', () => {
    const room = rectPolygon(1000, 800);
    const inset = insetPolygon(room, 8);
    const b = bbox(inset);
    expect(b.minX).toBeCloseTo(8, 6);
    expect(b.minY).toBeCloseTo(8, 6);
    expect(b.w).toBeCloseTo(1000 - 16, 6);
    expect(b.h).toBeCloseTo(800 - 16, 6);
  });
});

describe('bandIntervals', () => {
  it('rectangle → a single full interval [0, U]', () => {
    const r = rectPolygon(100, 100);
    expect(bandIntervals(r, 10, 20, 100)).toEqual([[0, 100]]);
  });

  it('U-shaped notch → two intervals across the band', () => {
    // Rectangle 100×100 with a notch (x∈[40,60], y∈[40,100]) open at the top.
    const u: Pt[] = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 60, y: 100 },
      { x: 60, y: 40 },
      { x: 40, y: 40 },
      { x: 40, y: 100 },
      { x: 0, y: 100 },
    ];
    expect(bandIntervals(u, 60, 80, 100)).toEqual([
      [0, 40],
      [60, 100],
    ]);
  });

  it('slanted wall → interval runs to the furthest wall reach in the band', () => {
    // Right edge slants from (100,0) to (80,100): across the band the wall
    // reaches x≈99 (5 mm inside the top border); the plank runs there and is
    // clipped to the outline.
    const p: Pt[] = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 80, y: 100 },
      { x: 0, y: 100 },
    ];
    const [span] = bandIntervals(p, 0, 100, 100);
    expect(span[0]).toBeCloseTo(0, 3);
    expect(span[1]).toBeCloseTo(99, 3);
  });

  it('covers floor that stops inside the band, short of its centreline', () => {
    // Two rooms side by side along u: the right one is 60 mm shallower, so its
    // floor ends inside the last band [0, 190] without reaching v = 95.
    const p: Pt[] = [
      { x: 0, y: 0 },
      { x: 2000, y: 0 },
      { x: 2000, y: 60 },
      { x: 3000, y: 60 },
      { x: 3000, y: 1000 },
      { x: 0, y: 1000 },
    ];
    expect(bandIntervals(p, 0, 190, 3000)).toEqual([[0, 3000]]);
  });

  it('ignores a wall grazing the band by less than 5 mm', () => {
    const p: Pt[] = [
      { x: 0, y: 0 },
      { x: 2000, y: 0 },
      { x: 2000, y: 187 },
      { x: 3000, y: 187 },
      { x: 3000, y: 1000 },
      { x: 0, y: 1000 },
    ];
    // Band [0, 190]: the right part only exists over its last 3 mm.
    expect(bandIntervals(p, 0, 190, 3000)).toEqual([[0, 2000]]);
  });

  it('zero-height band reads a single line (bevel borders)', () => {
    const r = rectPolygon(100, 100);
    expect(bandIntervals(r, 50, 50, 100)).toEqual([[0, 100]]);
  });
});
