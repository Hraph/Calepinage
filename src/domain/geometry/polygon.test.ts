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

  it('slanted wall → interval follows the wall at the band centreline', () => {
    // Right edge slants from (100,0) to (80,100); at the mid-band (v=50) the
    // wall sits at x=90, so the plank runs to 90 and is clipped to the outline.
    const p: Pt[] = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 80, y: 100 },
      { x: 0, y: 100 },
    ];
    const [span] = bandIntervals(p, 0, 100, 100);
    expect(span[0]).toBeCloseTo(0, 3);
    expect(span[1]).toBeCloseTo(90, 3);
  });
});
