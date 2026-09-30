import { describe, expect, it } from 'vitest';
import { outlineFromDrawing, snapDrawPoint } from './draw';
import { locksSatisfied } from './angles';

const opts = { closeTol: 150, tol: 80, angleTolDeg: 6 };

describe('snapDrawPoint', () => {
  it('snaps a nearly horizontal segment flat and rounds its length', () => {
    expect(snapDrawPoint([{ x: 0, y: 0 }], { x: 3787, y: 150 }, opts)).toEqual({
      pt: { x: 3790, y: 0 },
      closing: false,
    });
  });

  it('uses the typed length along the snapped direction', () => {
    expect(snapDrawPoint([{ x: 0, y: 0 }], { x: 40, y: 1000 }, { ...opts, fixedLen: 5470 }).pt).toEqual({
      x: 0,
      y: 5470,
    });
  });

  it('snaps perpendicular to an oblique previous segment', () => {
    const pts = [
      { x: 0, y: 0 },
      { x: 1000, y: 200 }, // ≈ 11.3°, not a 15° multiple
    ];
    const { pt } = snapDrawPoint(pts, { x: 830, y: 1200 }, opts);
    const dot = (pt.x - 1000) * 1000 + (pt.y - 200) * 200;
    expect(Math.abs(dot) / Math.hypot(pt.x - 1000, pt.y - 200) / Math.hypot(1000, 200)).toBeLessThan(0.002);
  });

  it('keeps a free direction outside the snap window (length rounded to 10 mm)', () => {
    const { pt } = snapDrawPoint([{ x: 0, y: 0 }], { x: 1000, y: 400 }, opts);
    expect(Math.hypot(pt.x, pt.y)).toBeCloseTo(1080, -1);
    expect(Math.atan2(pt.y, pt.x)).toBeCloseTo(Math.atan2(400, 1000), 2);
  });

  it('aligns a vertical segment end with the first point to close square', () => {
    const pts = [
      { x: 0, y: 0 },
      { x: 3790, y: 0 },
      { x: 3790, y: 5470 },
      { x: 20, y: 5470 },
    ];
    // Heading up from (20, 5470): no snap on x (off by 20) — but aim at y ≈ 0.
    const { pt } = snapDrawPoint(pts.slice(0, 3), { x: 30, y: 5480 }, opts);
    expect(pt).toEqual({ x: 0, y: 5470 }); // x aligned on the first point
  });

  it('closes on the first point when close enough', () => {
    const pts = [
      { x: 0, y: 0 },
      { x: 3000, y: 0 },
      { x: 3000, y: 2000 },
      { x: 0, y: 2000 },
    ];
    expect(snapDrawPoint(pts, { x: 60, y: 90 }, opts)).toEqual({ pt: { x: 0, y: 0 }, closing: true });
  });

  it('closes when the snapped end lands next to the first point', () => {
    const pts = [
      { x: 0, y: 0 },
      { x: 2000, y: 0 },
      { x: 2000, y: 3000 },
      { x: 0, y: 3000 },
    ];
    // Pointer ~172 mm off the first point, but the vertical snap brings the end 100 mm from it.
    expect(snapDrawPoint(pts, { x: 140, y: 100 }, { ...opts, tol: 50 })).toEqual({ pt: { x: 0, y: 0 }, closing: true });
  });
});

describe('outlineFromDrawing', () => {
  it('locks typed lengths and drawn corners; the closing wall stays free', () => {
    const pts = [
      { x: 0, y: 0 },
      { x: 3790, y: 0 },
      { x: 3790, y: 5480 },
      { x: 0, y: 5470 },
    ];
    const vs = outlineFromDrawing(pts, [3790, null, 3790])!;
    expect(vs.map((v) => v.lenLock)).toEqual([3790, null, 3790, null]);
    expect(vs[1].angleLock).toBe(90);
    expect(vs[2].angleLock).not.toBeNull();
    // Closing corners: square at the start (kept), skewed at the end (left free).
    expect(vs[0].angleLock).toBe(90);
    expect(vs[3].angleLock).toBeNull();
    expect(locksSatisfied(vs)).toBe(true);
  });

  it('locks square closing corners', () => {
    const vs = outlineFromDrawing(
      [
        { x: 0, y: 0 },
        { x: 3000, y: 0 },
        { x: 3000, y: 2000 },
        { x: 0, y: 2000 },
      ],
      [null, null, null],
    )!;
    expect(vs.map((v) => v.angleLock)).toEqual([90, 90, 90, 90]);
  });

  it('needs at least 3 points', () => {
    expect(outlineFromDrawing([{ x: 0, y: 0 }, { x: 1, y: 0 }], [null])).toBeNull();
  });
});
