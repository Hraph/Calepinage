import { describe, expect, it } from 'vitest';
import { analyzeCuts, pieceFlag } from './cutQuality';
import { toEngineState } from './engineState';
import { DEFAULT_BLOCKS, DEFAULT_FORM, DEFAULT_ROOM } from './form';
import { LayoutEngine } from '../services/layout/LayoutEngine';
import type { Piece } from '../types/engine';
import type { StoredGeometry } from '../types/geometry';

const piece = (len: number): Piece => ({ len }) as unknown as Piece;
const engine = new LayoutEngine();

/**
 * A rectangular room of the given size whose starting wall is the FAR (top) edge,
 * so the geometry path reproduces the historical pure-form orientation
 * (`flipV = true`). Replaces the removed `lar/pro` form fields in these tests.
 */
const roomGeo = (lar: number, pro: number): StoredGeometry => ({
  vertices: [
    { id: 1, x: 0, y: 0 },
    { id: 2, x: lar, y: 0 },
    { id: 3, x: lar, y: pro },
    { id: 4, x: 0, y: pro },
  ],
  openings: [],
  lay: { angle: 0, ox: 0, oy: 0, startWall: 2 },
});

describe('pieceFlag', () => {
  it('flags a piece in a narrow (ripped) row', () => {
    expect(pieceFlag(piece(1200), 30)).toBe('narrow');
  });

  it('flags a short piece as small', () => {
    expect(pieceFlag(piece(60), 180)).toBe('small');
  });

  it('accepts a normal full-width, long piece', () => {
    expect(pieceFlag(piece(2000), 180)).toBeNull();
  });

  it('prefers narrow over small when the row is thin', () => {
    expect(pieceFlag(piece(40), 20)).toBe('narrow');
  });
});

describe('analyzeCuts', () => {
  it('matches a manual count over every piece', () => {
    const d = engine.compute(toEngineState(DEFAULT_FORM), DEFAULT_BLOCKS, {});
    let small = 0;
    let narrow = 0;
    for (const r of d.rows)
      for (const p of r.pieces) {
        const f = pieceFlag(p, r.w);
        if (f === 'small') small++;
        else if (f === 'narrow') narrow++;
      }
    const m = analyzeCuts(d);
    expect(m.smallCuts).toBe(small);
    expect(m.narrowCuts).toBe(narrow);
    expect(m.lossPct).toBeGreaterThanOrEqual(0);
    expect(m.lossPct).toBeLessThan(100);
  });

  it('counts narrow cuts when a thin edge row is forced', () => {
    // Depth chosen so the last (asymmetric) row is ~30 mm wide → narrow.
    const form = { ...DEFAULT_FORM, sym: false };
    const d = engine.compute(toEngineState(form, roomGeo(DEFAULT_ROOM.width, 1846)), [], {});
    expect(analyzeCuts(d).narrowCuts).toBeGreaterThan(0);
  });
});
