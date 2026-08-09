import { describe, expect, it } from 'vitest';
import { snap } from './snap';

describe('snap', () => {
  it('rounds to the grid step', () => {
    expect(snap({ x: 47, y: 92 }, { grid: true, gridStep: 10, magnet: false })).toEqual({
      x: 50,
      y: 90,
    });
  });

  it('prefers a nearby vertex (magnet) over the grid', () => {
    const out = snap(
      { x: 103, y: 4 },
      { grid: true, gridStep: 10, magnet: true, vertices: [{ x: 100, y: 0 }], magnetDist: 20 },
    );
    expect(out).toEqual({ x: 100, y: 0 });
  });

  it('leaves the point untouched when nothing applies', () => {
    expect(snap({ x: 7, y: 7 }, { grid: false, gridStep: 10, magnet: false })).toEqual({
      x: 7,
      y: 7,
    });
  });
});
