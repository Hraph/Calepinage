import { describe, expect, it } from 'vitest';
import { toEngineState } from './engineState';
import { DEFAULT_FORM, rectGeometry } from './form';
import type { StoredGeometry } from '../types/geometry';

describe('toEngineState', () => {
  it('derives the engine input from the factory-default form', () => {
    const s = toEngineState(DEFAULT_FORM);
    expect(s.L).toBe(2200);
    expect(s.W).toBe(180);
    expect(s.uHoriz).toBe(true); // perp + bay 'E'
    expect(s.flipV).toBe(true); // wRow '1'
    expect(s.flipU).toBe(false); // wCol '0'
    expect(s.MIN).toBe(300);
    expect(s.step).toBe(Math.round(2200 * 0.3333));
    expect(s.U).toBe(3350 - 16);
    expect(s.V).toBe(3530 - 16);
  });

  it('swaps U/V and orientation for a bay on a horizontal wall', () => {
    const s = toEngineState({ ...DEFAULT_FORM, baie: 'N' });
    expect(s.uHoriz).toBe(false);
    expect(s.U).toBe(3530 - 16);
    expect(s.V).toBe(3350 - 16);
  });

  it('clamps MIN to a floor of 80 mm', () => {
    expect(toEngineState({ ...DEFAULT_FORM, minL: 10 }).MIN).toBe(80);
  });

  it('a rectangle geometry reproduces the form path (same U/V and polyLay)', () => {
    const geom = rectGeometry(DEFAULT_FORM.lar, DEFAULT_FORM.pro);
    const withGeo = toEngineState(DEFAULT_FORM, geom);
    const fromForm = toEngineState(DEFAULT_FORM);
    expect(withGeo.U).toBeCloseTo(fromForm.U, 6);
    expect(withGeo.V).toBeCloseTo(fromForm.V, 6);
    expect(withGeo.polyLay).toEqual(fromForm.polyLay);
  });

  it('an L-shaped geometry carves a band into two intervals', () => {
    // A "U" notch open at the top so a high band splits in two.
    const geom: StoredGeometry = {
      vertices: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 3000, y: 0 },
        { id: 3, x: 3000, y: 3000 },
        { id: 4, x: 2000, y: 3000 },
        { id: 5, x: 2000, y: 1400 },
        { id: 6, x: 1000, y: 1400 },
        { id: 7, x: 1000, y: 3000 },
        { id: 8, x: 0, y: 3000 },
      ],
      openings: [],
      lay: { angle: 0, ox: 0, oy: 0, startWall: 0 },
    };
    const s = toEngineState({ ...DEFAULT_FORM, jeu: 0 }, geom);
    expect(s.lar).toBeCloseTo(3000, 6);
    expect(s.pro).toBeCloseTo(3000, 6);
    // polyLay is not a plain rectangle (it has the notch): more than 4 vertices.
    expect(s.polyLay.length).toBeGreaterThan(4);
  });
});
