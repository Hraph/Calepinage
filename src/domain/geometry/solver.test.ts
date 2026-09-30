import { describe, expect, it } from 'vitest';
import { solveConstraints } from './solver';
import { interiorAngle, locksSatisfied } from './angles';
import { signedArea } from './polygon';
import { addRoomThroughOpening } from './passage';
import type { Vertex } from '../../types/geometry';

const dist = (a: Vertex, b: Vertex): number => Math.hypot(b.x - a.x, b.y - a.y);
const byId = (vs: Vertex[], id: number): Vertex => vs.find((v) => v.id === id)!;
const angleAtId = (vs: Vertex[], id: number): number => {
  const i = vs.findIndex((v) => v.id === id);
  const n = vs.length;
  return interiorAngle(vs[(i - 1 + n) % n], vs[i], vs[(i + 1) % n], signedArea(vs) > 0);
};

const square = (): Vertex[] => [
  { id: 1, x: 0, y: 0 },
  { id: 2, x: 100, y: 0 },
  { id: 3, x: 100, y: 80 },
  { id: 4, x: 0, y: 80 },
];

const lShape = (): Vertex[] => [
  { id: 1, x: 0, y: 0 },
  { id: 2, x: 200, y: 0 },
  { id: 3, x: 200, y: 100 },
  { id: 4, x: 100, y: 100 },
  { id: 5, x: 100, y: 200 },
  { id: 6, x: 0, y: 200 },
];

describe('solveConstraints', () => {
  it('keeps a locked edge length while a pinned corner moves', () => {
    const vs = square();
    vs[0].lenLock = 100; // edge id1→id2
    const { vertices, ok } = solveConstraints(vs, [{ kind: 'pin', id: 3, x: 120, y: 90 }]);
    expect(ok).toBe(true);
    expect(byId(vertices, 3)).toMatchObject({ x: 120, y: 90 }); // pinned at target
    expect(dist(byId(vertices, 1), byId(vertices, 2))).toBeCloseTo(100, 0);
  });

  it('drives an interior angle without changing the arm lengths', () => {
    const vs = square();
    const before2 = { l1: dist(vs[1], vs[0]), l3: dist(vs[1], vs[2]) };
    const { vertices, ok } = solveConstraints(vs, [{ kind: 'angle', id: 2, deg: 60 }]);
    expect(ok).toBe(true);
    expect(angleAtId(vertices, 2)).toBeCloseTo(60, 0);
    // Rotation is isometric → arm distances preserved.
    expect(dist(byId(vertices, 2), byId(vertices, 1))).toBeCloseTo(before2.l1, 0);
    expect(dist(byId(vertices, 2), byId(vertices, 3))).toBeCloseTo(before2.l3, 0);
  });

  it('preserves a reflex (>180°) corner across windings when driven', () => {
    for (const winding of ['ccw', 'cw'] as const) {
      const vs = winding === 'ccw' ? lShape() : lShape().reverse();
      // id4 (100,100) is the reflex corner (interior 270°). Drive it to 260°.
      const { vertices, ok } = solveConstraints(vs, [{ kind: 'angle', id: 4, deg: 260 }], {
        iterations: 200,
      });
      expect(ok).toBe(true);
      const a = angleAtId(vertices, 4);
      expect(a).toBeGreaterThan(180); // still reflex
      expect(a).toBeCloseTo(260, 0);
    }
  });

  it('fails (ok=false) on an impossible over-constrained set', () => {
    const vs: Vertex[] = [
      { id: 1, x: 0, y: 0, angleLock: 90 },
      { id: 2, x: 100, y: 0, angleLock: 90 },
      { id: 3, x: 50, y: 80, angleLock: 90 }, // three 90° in a triangle → impossible
    ];
    const { vertices, ok } = solveConstraints(vs, [{ kind: 'pin', id: 1, x: 0, y: 0 }]);
    expect(ok).toBe(false);
    expect(locksSatisfied(vertices)).toBe(false);
  });

  it('flexes free corners to keep every lock when a free edge length is driven', () => {
    const vs = lShape();
    vs[1].lenLock = 100; // edge id2→id3
    vs[3].lenLock = 100; // edge id4→id5
    vs[5].lenLock = 200; // edge id6→id1
    vs[2].angleLock = 90; // corner id3
    const { vertices, ok } = solveConstraints(vs, [{ kind: 'length', fromId: 1, len: 250 }], {
      iterations: 300,
    });
    expect(ok).toBe(true);
    expect(dist(byId(vertices, 1), byId(vertices, 2))).toBeCloseTo(250, 0); // driven edge exact
    // Every lock (the three lengths + the angle) holds within the 1mm/1° contract.
    expect(locksSatisfied(vertices)).toBe(true);
    // A corner other than the driven endpoint moved → the linkage genuinely flexed.
    expect(dist(byId(vertices, 3), { id: 3, x: 200, y: 100 })).toBeGreaterThan(1);
  });

  it('moves only the pinned vertex when there are no locks', () => {
    const vs = square();
    const { vertices, ok } = solveConstraints(vs, [{ kind: 'pin', id: 3, x: 120, y: 90 }]);
    expect(ok).toBe(true);
    expect(byId(vertices, 3)).toMatchObject({ x: 120, y: 90 });
    for (const id of [1, 2, 4]) {
      const src = byId(vs, id);
      expect(byId(vertices, id)).toMatchObject({ x: src.x, y: src.y });
    }
  });
});

describe('solveConstraints — Newton fallback on long locked chains', () => {
  // Two rooms joined by a door passage: the first room fully locked, the passage
  // corners angle-locked, only the far corners of the second room free.
  const joined = (): Vertex[] => {
    const g = addRoomThroughOpening(
      {
        vertices: [
          { id: 1, x: 0, y: 0 },
          { id: 2, x: 4000, y: 0 },
          { id: 3, x: 4000, y: 5480 },
          { id: 4, x: 0, y: 5480 },
        ],
        openings: [{ id: 1, kind: 'door', wallIndex: 2, offset: 1200, width: 830 }],
        lay: { angle: 0, ox: 0, oy: 0, startWall: 0 },
      },
      1,
    )!;
    const vs = g.vertices;
    return vs.map((v, i) => ({
      ...v,
      angleLock: i === 6 || i === 7 ? null : i <= 2 ? 90 : v.angleLock,
      lenLock: [0, 1, 11].includes(i) ? Math.round(dist(v, vs[(i + 1) % vs.length])) : null,
    }));
  };

  it.each([
    [6, 4150],
    [8, 2120],
    [10, 2120],
  ])('applies a feasible typed length on wall %i the relaxation alone rejects', (wall, len) => {
    const vs = joined();
    const { vertices, ok } = solveConstraints(vs, [{ kind: 'length', fromId: vs[wall].id, len }], { iterations: 64 });
    expect(ok).toBe(true);
    expect(locksSatisfied(vertices)).toBe(true);
    expect(dist(vertices[wall], vertices[(wall + 1) % vertices.length])).toBeCloseTo(len, -1);
  });

  it('moves as few corners as possible', () => {
    const vs = joined();
    const { vertices } = solveConstraints(vs, [{ kind: 'length', fromId: vs[8].id, len: 2120 }], { iterations: 64 });
    const moved = vertices.filter((v, i) => v.x !== vs[i].x || v.y !== vs[i].y);
    expect(moved.length).toBeLessThanOrEqual(3);
  });

  it('still rejects an impossible length', () => {
    const vs = joined();
    const { ok } = solveConstraints(vs, [{ kind: 'length', fromId: vs[3].id, len: -50 }], { iterations: 64 });
    expect(ok).toBe(false);
  });
});
