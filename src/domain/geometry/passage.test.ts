import { describe, expect, it } from 'vitest';
import { addRoomThroughOpening } from './passage';
import { interiorAngle, locksSatisfied, polygonArea, signedArea } from '.';
import { rectGeometry } from '../form';
import type { StoredGeometry } from '../../types/geometry';

/** 3350 × 3530 room, 830 mm door on the bottom wall (edge 2: (3350,3530) → (0,3530)). */
const room = (): StoredGeometry => ({
  ...rectGeometry(3350, 3530),
  openings: [
    { id: 1, kind: 'door', wallIndex: 2, offset: 2000, width: 830 },
    { id: 2, kind: 'window', wallIndex: 2, offset: 200, width: 600 },
    { id: 3, kind: 'window', wallIndex: 2, offset: 3000, width: 300 },
    { id: 4, kind: 'window', wallIndex: 3, offset: 1000, width: 1200 },
  ],
  lay: { angle: 0, ox: 0, oy: 0, startWall: 3 },
});

describe('addRoomThroughOpening', () => {
  it('walks through the doorway and around a room behind the wall', () => {
    const g = addRoomThroughOpening(room(), 1)!;
    expect(g.vertices.map((v) => [v.x, v.y])).toEqual([
      [0, 0],
      [3350, 0],
      [3350, 3530],
      [1350, 3530],
      [1350, 3630],
      [3350, 3630],
      [3350, 6630],
      [0, 6630],
      [0, 3630],
      [520, 3630],
      [520, 3530],
      [0, 3530],
    ]);
    expect(polygonArea(g.vertices)).toBe(3350 * 3530 + 830 * 100 + 3350 * 3000);
    expect(new Set(g.vertices.map((v) => v.id)).size).toBe(12);
  });

  it('locks the new corners square and keeps the locks satisfied', () => {
    const g = addRoomThroughOpening(room(), 1)!;
    const vs = g.vertices;
    const ccw = signedArea(vs) > 0;
    for (let j = 3; j <= 10; j++) {
      const deg = interiorAngle(vs[j - 1], vs[j], vs[j + 1], ccw);
      expect(vs[j].angleLock).toBeCloseTo(deg, 1);
    }
    expect(locksSatisfied(vs)).toBe(true);
  });

  it('turns the door into the passage and re-indexes openings and the starting wall', () => {
    const g = addRoomThroughOpening(room(), 1)!;
    expect(g.openings).toEqual([
      { id: 2, kind: 'window', wallIndex: 2, offset: 200, width: 600 },
      { id: 3, kind: 'window', wallIndex: 10, offset: 170, width: 300 },
      { id: 4, kind: 'window', wallIndex: 11, offset: 1000, width: 1200 },
    ]);
    expect(g.lay.startWall).toBe(11);
  });

  it('does not duplicate a corner when the door is flush with it', () => {
    const g0 = room();
    g0.openings = [{ id: 1, kind: 'door', wallIndex: 2, offset: 0, width: 830 }];
    const g = addRoomThroughOpening(g0, 1)!;
    const vs = g.vertices;
    for (let j = 0; j < vs.length; j++) {
      const q = vs[(j + 1) % vs.length];
      expect(Math.hypot(q.x - vs[j].x, q.y - vs[j].y)).toBeGreaterThan(1);
    }
  });

  it('returns null for an unknown opening', () => {
    expect(addRoomThroughOpening(room(), 99)).toBeNull();
  });
});
