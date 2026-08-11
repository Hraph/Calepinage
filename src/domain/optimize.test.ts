import { describe, expect, it } from 'vitest';
import { better, optimize, problemCount } from './optimize';
import { DEFAULT_BLOCKS, DEFAULT_FORM } from './form';
import type { PlanForm } from '../types/form';
import type { StoredGeometry } from '../types/geometry';

/**
 * A rectangular room whose départ wall is the FAR (top) edge, so the geometry
 * path reproduces the historical pure-form orientation (`flipV = true`). Used to
 * feed a custom room size now that `lar/pro` are no longer form fields.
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

describe('better (lexicographic score)', () => {
  it('prefers fewer problematic cuts regardless of loss', () => {
    const a = { smallCuts: 1, narrowCuts: 0, lossPct: 90 };
    const b = { smallCuts: 3, narrowCuts: 0, lossPct: 10 };
    expect(better(a, b)).toBe(true);
    expect(better(b, a)).toBe(false);
  });

  it('breaks ties by lower loss', () => {
    const a = { smallCuts: 2, narrowCuts: 0, lossPct: 20 };
    const b = { smallCuts: 1, narrowCuts: 1, lossPct: 25 };
    expect(better(a, b)).toBe(true); // same problem count (2), less loss
  });

  it('is false for an equal placement', () => {
    const a = { smallCuts: 2, narrowCuts: 1, lossPct: 20 };
    expect(better(a, { ...a })).toBe(false);
  });
});

describe('optimize', () => {
  const cst: PlanForm = { ...DEFAULT_FORM, mode: 'const' };

  it('never returns a strictly worse placement and stays consistent', async () => {
    const rep = await optimize(cst, undefined, DEFAULT_BLOCKS, {}, {}, new Set());
    expect(rep.evaluated).toBeGreaterThan(0);
    // after is never worse than before
    expect(problemCount(rep.after)).toBeLessThanOrEqual(problemCount(rep.before));
    if (problemCount(rep.after) === problemCount(rep.before)) {
      expect(rep.after.lossPct).toBeLessThanOrEqual(rep.before.lossPct + 1e-6);
    }
    if (rep.improved) {
      expect(rep.patch).not.toBeNull();
      expect(better(rep.after, rep.before)).toBe(true);
    } else {
      expect(rep.patch).toBeNull();
      expect(rep.after).toEqual(rep.before);
    }
  });

  it('reports progress reaching 1', async () => {
    const calls: number[] = [];
    await optimize(cst, undefined, DEFAULT_BLOCKS, {}, {}, new Set(), (f) => calls.push(f));
    expect(calls[calls.length - 1]).toBe(1);
    expect(calls.every((f) => f >= 0 && f <= 1)).toBe(true);
  });

  it('explores both joint modes even when starting balanced', async () => {
    const form: PlanForm = { ...DEFAULT_FORM, mode: 'bal' };
    const step = Math.max(form.pas, 10);
    const sweep = Math.floor((form.lameL - 100) / step) + 1;
    const expected = 1 + 3 * sweep; // balanced + 3 dec fractions × amorce sweep
    const rep = await optimize(form, undefined, DEFAULT_BLOCKS, {}, {}, new Set());
    expect(rep.evaluated).toBe(expected);
  });

  it('may switch to constant offset when it yields a cleaner placement', async () => {
    // A layout with a small end cut that a constant offset can avoid.
    const form: PlanForm = { ...DEFAULT_FORM, mode: 'bal' };
    const rep = await optimize(form, roomGeo(4550, 2400), [], {}, {}, new Set());
    if (rep.improved) expect(rep.patch).not.toBeNull();
    // Whatever the outcome, the result is never worse than the baseline.
    expect(problemCount(rep.after)).toBeLessThanOrEqual(problemCount(rep.before));
  });

  it('never changes the wall settings (only slides the motif)', async () => {
    // Try several starting configs; the patch must never carry wall fields.
    const cases: { form: PlanForm; geometry?: StoredGeometry }[] = [
      { form: { ...DEFAULT_FORM, mode: 'const', wCol: '1' } },
      { form: { ...DEFAULT_FORM, mode: 'bal', wCol: '1' }, geometry: roomGeo(4550, 2400) },
    ];
    for (const { form, geometry } of cases) {
      const rep = await optimize(form, geometry, [], {}, {}, new Set());
      if (rep.patch) {
        expect(Object.keys(rep.patch).sort()).toEqual(['amo', 'dec', 'mode']);
        expect(rep.patch).not.toHaveProperty('wCol');
      }
    }
  });
});
