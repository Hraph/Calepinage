import { describe, expect, it } from 'vitest';
import { fromLayFrame, startWallToLayFrame, toLayFrame } from './layframe';
import type { LayFrame, Vertex } from '../../types/geometry';

describe('toLayFrame / fromLayFrame', () => {
  it('round-trips a point through an arbitrary frame', () => {
    const lay: LayFrame = { angle: 0.7, ox: 120, oy: -35, startWall: 0 };
    const p = { x: 42, y: 900 };
    const uv = toLayFrame(p, lay);
    const back = fromLayFrame(uv, lay);
    expect(back.x).toBeCloseTo(p.x, 6);
    expect(back.y).toBeCloseTo(p.y, 6);
  });

  it('maps the origin corner to (0,0)', () => {
    const lay: LayFrame = { angle: 1.2, ox: 10, oy: 20, startWall: 0 };
    const uv = toLayFrame({ x: 10, y: 20 }, lay);
    expect(uv.x).toBeCloseTo(0, 9);
    expect(uv.y).toBeCloseTo(0, 9);
  });
});

describe('startWallToLayFrame', () => {
  it('aligns u with the chosen wall and origins at its start vertex', () => {
    const verts: Vertex[] = [
      { id: 1, x: 0, y: 0 },
      { id: 2, x: 300, y: 0 },
      { id: 3, x: 300, y: 200 },
      { id: 4, x: 0, y: 200 },
    ];
    const lay = startWallToLayFrame(verts, 0);
    expect(lay.angle).toBeCloseTo(0, 9);
    expect([lay.ox, lay.oy, lay.startWall]).toEqual([0, 0, 0]);
  });
});
