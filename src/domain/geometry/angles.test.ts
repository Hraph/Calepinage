import { describe, expect, it } from 'vitest';
import { constrainDrag, interiorAngle, locksSatisfied } from './angles';
import type { Pt, Vertex } from '../../types/geometry';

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

describe('constrainDrag', () => {
  const square: Vertex[] = [
    { id: 1, x: 0, y: 0 },
    { id: 2, x: 100, y: 0, angleLock: 90 },
    { id: 3, x: 100, y: 80 },
    { id: 4, x: 0, y: 80 },
  ];

  it('slides a vertex along a locked neighbour constraint (stays on its line)', () => {
    const p = constrainDrag(square, 3, 60, 90); // dragged left; must keep x = 100
    expect(p.x).toBe(100);
  });

  it('leaves a vertex free when no neighbour is locked', () => {
    const free = square.map((v) => ({ ...v, angleLock: undefined }));
    expect(constrainDrag(free, 3, 60, 90)).toEqual({ x: 60, y: 90 });
  });

  it('keeps a dragged vertex on the circle of a locked wall length', () => {
    // Wall 3→4 (id3→id4) is length-locked at 100; dragging id3 keeps |id3-id4| = 100.
    const locked: Vertex[] = [
      { id: 1, x: 0, y: 0 },
      { id: 2, x: 100, y: 0 },
      { id: 3, x: 100, y: 80, lenLock: 100 }, // locks wall id3→id4 (length 100)
      { id: 4, x: 0, y: 80 },
    ];
    const p = constrainDrag(locked, 3, 130, 10); // drag id3 far off
    expect(Math.hypot(p.x - locked[3].x, p.y - locked[3].y)).toBeCloseTo(100, 0);
  });
});

describe('locksSatisfied', () => {
  it('detects a broken locked angle', () => {
    const bad: Vertex[] = [
      { id: 1, x: 0, y: 0 },
      { id: 2, x: 100, y: 0, angleLock: 90 },
      { id: 3, x: 130, y: 80 }, // not perpendicular → angle ≠ 90°
      { id: 4, x: 0, y: 80 },
    ];
    expect(locksSatisfied(bad)).toBe(false);
  });

  it('detects a broken locked wall length', () => {
    const bad: Vertex[] = [
      { id: 1, x: 0, y: 0, lenLock: 100 }, // wall id1→id2 should be 100…
      { id: 2, x: 130, y: 0 }, // …but is 130
      { id: 3, x: 130, y: 80 },
      { id: 4, x: 0, y: 80 },
    ];
    expect(locksSatisfied(bad)).toBe(false);
    bad[1].x = 100; // restore the locked length
    expect(locksSatisfied(bad)).toBe(true);
  });
});
