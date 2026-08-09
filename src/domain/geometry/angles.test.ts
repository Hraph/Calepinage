import { describe, expect, it } from 'vitest';
import { interiorAngle, solveAngleLock } from './angles';
import type { Pt } from '../../types/geometry';

describe('interiorAngle', () => {
  const rect: Pt[] = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 80 },
    { x: 0, y: 80 },
  ];

  it('is 90° at every corner of a rectangle', () => {
    for (let i = 0; i < 4; i++) {
      const prev = rect[(i + 3) % 4];
      const cur = rect[i];
      const next = rect[(i + 1) % 4];
      expect(interiorAngle(prev, cur, next)).toBeCloseTo(90, 6);
    }
  });

  it('reports a reflex corner as > 180°', () => {
    // CCW L-shape; the reflex vertex is (60,40) with neighbours in winding order.
    const prev = { x: 100, y: 40 };
    const cur = { x: 60, y: 40 };
    const next = { x: 60, y: 100 };
    expect(interiorAngle(prev, cur, next)).toBeCloseTo(270, 6);
  });
});

describe('solveAngleLock', () => {
  it('keeps a 90° corner when the neighbour is dragged', () => {
    const prev = { x: 0, y: 0 };
    const apex = { x: 100, y: 0 };
    // Neighbour dragged somewhere off-axis; must be reprojected to keep 90°.
    const solved = solveAngleLock(prev, apex, { x: 130, y: 250 }, 90);
    expect(interiorAngle(prev, apex, solved)).toBeCloseTo(90, 6);
  });
});
