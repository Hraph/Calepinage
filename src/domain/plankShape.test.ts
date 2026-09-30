import { describe, expect, it } from 'vitest';
import { plankShape } from './plankShape';
import { nearU } from '../services/layout/bevels';
import type { Piece, Row } from '../types/engine';
import type { Pt } from '../types/geometry';

const row = (v0: number, w = 190): Row => ({ v0, w, ripped: false, pieces: [], ivs: [], name: 'R01' });
const piece = (u: number, len: number): Piece => ({ u, len }) as Piece;

describe('plankShape', () => {
  // Room whose right wall runs slightly askew ALONG the last row [380, 570]:
  // the floor is 73 mm wide at u = 0 and 95 mm wide at u = 5000.
  const room: Pt[] = [
    { x: 0, y: 0 },
    { x: 5000, y: 0 },
    { x: 5000, y: 475 },
    { x: 0, y: 453 },
  ];

  it('flags a plank ripped along a wall running along its row', () => {
    const cut = plankShape(piece(0, 1257), row(380), room, 570, 190)!;
    expect(cut.ripped).toBe(true);
    expect(cut.widthMax).toBeGreaterThan(73);
    expect(cut.widthMax).toBeLessThan(80);
    expect(cut.removed).toBeCloseTo(190 - cut.widthMax, 6);
    expect(cut.lengthVaries).toBe(false); // a rip, not a slanted end
  });

  it('leaves a full-width plank unripped', () => {
    const cut = plankShape(piece(0, 1257), row(0), room, 570, 190)!;
    expect(cut.ripped).toBe(false);
    expect(cut.widthMax).toBeCloseTo(190, 6);
    expect(cut.removed).toBe(0);
  });

  it('does not treat a slanted end as a rip', () => {
    // End wall slanted across the row: narrow at the very end, full in the middle.
    const slanted: Pt[] = [
      { x: 0, y: 0 },
      { x: 1000, y: 0 },
      { x: 1100, y: 190 },
      { x: 0, y: 190 },
    ];
    const cut = plankShape({ ...piece(0, 1050), bevel: { s0: 0, s1: 0, e0: 1000, e1: 1100 } }, row(0), slanted, 190, 190)!;
    expect(cut.ripped).toBe(false);
    expect(cut.lengthVaries).toBe(true);
  });
});

describe('nearU', () => {
  it('picks the nearest crossing within the bounds only', () => {
    expect(nearU([100, 900], 500)).toBe(100);
    expect(nearU([100, 900], 500, 450, 1000)).toBe(900);
    expect(nearU([100, 6490], 5464, 4894, 5654)).toBe(5464); // nothing on this wall → x itself
  });
});
