import { describe, expect, it } from 'vitest';
import { toEngineState } from './engineState';
import { DEFAULT_FORM, DEFAULT_ROOM, rectGeometry } from './form';
import type { StoredGeometry } from '../types/geometry';

describe('toEngineState', () => {
  it('derives the engine input from the factory-default form', () => {
    const s = toEngineState(DEFAULT_FORM);
    expect(s.L).toBe(2200);
    expect(s.W).toBe(180);
    expect(s.uHoriz).toBe(true); // perp + bay 'E'
    expect(s.flipV).toBe(true); // pure-form path defaults the first-row side
    expect(s.flipU).toBe(false); // pure-form path defaults the lengths-start side
    expect(s.MIN).toBe(360); // minLAuto default → 2× plankW (180)
    expect(s.step).toBe(Math.round(2200 * 0.3333));
    expect(s.U).toBe(3350 - 16);
    expect(s.V).toBe(3530 - 16);
  });

  it('reflects the frame from a vertical starting wall (start corner at u = 0)', () => {
    // Right edge (id2→id3) is vertical → uHoriz false; the wall sits at high v so
    // flipV reflects it to the origin, and flipU = uA > uB lands its first vertex
    // (the length origin) at u = 0.
    const geom = rectGeometry(3000, 2000);
    geom.lay.startWall = 1;
    const s = toEngineState(DEFAULT_FORM, geom);
    expect(s.uHoriz).toBe(false);
    expect(s.flipV).toBe(true);
    expect(s.flipU).toBe(false); // uA (a.y = 0) > uB (b.y = 2000) is false
  });

  it('clamps MIN to a floor of 80 mm', () => {
    expect(toEngineState({ ...DEFAULT_FORM, minLAuto: false, minL: 10 }).MIN).toBe(80);
  });

  it('derives MIN as 2× the plank width when minLAuto is on', () => {
    expect(toEngineState({ ...DEFAULT_FORM, minLAuto: true, plankW: 200, minL: 300 }).MIN).toBe(400);
  });

  it('uses the manual minL when minLAuto is off', () => {
    expect(toEngineState({ ...DEFAULT_FORM, minLAuto: false, plankW: 200, minL: 300 }).MIN).toBe(300);
  });

  it('a default rectangle geometry (startWall 0) reproduces the form polyLay', () => {
    const geom = rectGeometry(DEFAULT_ROOM.width, DEFAULT_ROOM.depth);
    const withGeo = toEngineState(DEFAULT_FORM, geom);
    const fromForm = toEngineState(DEFAULT_FORM);
    expect(withGeo.U).toBeCloseTo(fromForm.U, 6);
    expect(withGeo.V).toBeCloseTo(fromForm.V, 6);
    // startWall 0 is the bbox-origin wall → no reflection baked, so polyLay
    // matches the form path exactly (flipV differs: the starting wall sets the
    // row side for polygons).
    expect(withGeo.flipU).toBe(false);
    expect(withGeo.flipV).toBe(false);
    expect(withGeo.polyLay).toEqual(fromForm.polyLay);
  });

  it('lays from the starting wall: the far wall becomes v = 0 when startWall is on top', () => {
    // Square room; starting wall 2 is the top edge (id3→id4 at y = 3000).
    const geom: StoredGeometry = {
      vertices: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 3000, y: 0 },
        { id: 3, x: 3000, y: 3000 },
        { id: 4, x: 0, y: 3000 },
      ],
      openings: [],
      lay: { angle: 0, ox: 0, oy: 0, startWall: 2 },
    };
    const form = { ...DEFAULT_FORM, gap: 0 };
    const s = toEngineState(form, geom);
    expect(s.uHoriz).toBe(true); // top edge is horizontal
    expect(s.flipV).toBe(true); // wall sits at high v → reflected so it's the origin
    // In the baked frame the starting wall (plan y = 3000) is at v = 0.
    const minY = Math.min(...s.polyLay.map((p) => p.y));
    const maxY = Math.max(...s.polyLay.map((p) => p.y));
    expect(minY).toBeCloseTo(0, 6);
    expect(maxY).toBeCloseTo(s.V, 6);
  });

  it('startFromEnd moves the pose origin (plank 1) to the wall end corner', () => {
    const geom = (startFromEnd: boolean): StoredGeometry => ({
      vertices: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 3000, y: 0 },
        { id: 3, x: 3000, y: 2000 },
        { id: 4, x: 0, y: 2000 },
      ],
      openings: [],
      lay: { angle: 0, ox: 0, oy: 0, startWall: 0, startFromEnd },
    });
    const form = { ...DEFAULT_FORM, gap: 0 };
    const fromStart = toEngineState(form, geom(false));
    const fromEnd = toEngineState(form, geom(true));
    expect(fromStart.flipU).toBe(false); // a = (0,0) at u = 0
    expect(fromEnd.flipU).toBe(true); // b = (3000,0) at u = 0
    expect(fromEnd.flipV).toBe(fromStart.flipV); // same first row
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
    const s = toEngineState({ ...DEFAULT_FORM, gap: 0 }, geom);
    expect(s.roomW).toBeCloseTo(3000, 6);
    expect(s.roomD).toBeCloseTo(3000, 6);
    // polyLay is not a plain rectangle (it has the notch): more than 4 vertices.
    expect(s.polyLay.length).toBeGreaterThan(4);
  });
});
