import { describe, expect, it } from 'vitest';
import { computeProgress } from './progress';
import { trameKey } from './rowKey';
import { toEngineState } from './engineState';
import { DEFAULT_FORM } from './form';
import { LayoutEngine } from '../services/LayoutEngine';

const engine = new LayoutEngine();

describe('computeProgress', () => {
  it('splits laid vs remaining by locked rows', () => {
    const d = engine.compute(toEngineState(DEFAULT_FORM), [], {});
    const keys = d.rows.map(trameKey).filter((k): k is string => Boolean(k));
    const locked = { [keys[0]]: true, [keys[1]]: true };

    const p = computeProgress(d, locked);
    const laidRows = d.rows.filter((r) => locked[trameKey(r) ?? '']);
    const laidBoards = laidRows.reduce((a, r) => a + r.pieces.length, 0);

    expect(p.totalRows).toBe(d.rows.length);
    expect(p.posedRows).toBe(2);
    expect(p.laidBoards).toBe(laidBoards);
    expect(p.totalBoards).toBe(d.rows.reduce((a, r) => a + r.pieces.length, 0));
    expect(p.laidArea).toBeGreaterThan(0);
    expect(p.laidArea).toBeLessThan(p.totalArea);
    expect(p.totalArea).toBeCloseTo(d.posed, 6);
  });

  it('reports nothing laid when there are no locks', () => {
    const d = engine.compute(toEngineState(DEFAULT_FORM), [], {});
    const p = computeProgress(d, {});
    expect(p.posedRows).toBe(0);
    expect(p.laidArea).toBe(0);
    expect(p.laidBoards).toBe(0);
  });
});
