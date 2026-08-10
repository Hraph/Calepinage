import { describe, expect, it } from 'vitest';
import { computeProgress } from './progress';
import { toEngineState } from './engineState';
import { DEFAULT_FORM } from './form';
import { LayoutEngine } from '../services/layout/LayoutEngine';

const engine = new LayoutEngine();

describe('computeProgress', () => {
  it('splits laid vs remaining by laid rows (frozen geometry, by name)', () => {
    const d = engine.compute(toEngineState(DEFAULT_FORM), [], {});
    const laid = { [d.rows[0].name]: d.rows[0], [d.rows[1].name]: d.rows[1] };

    const p = computeProgress(d, laid);
    const laidBoards = d.rows[0].pieces.length + d.rows[1].pieces.length;

    expect(p.totalRows).toBe(d.rows.length);
    expect(p.posedRows).toBe(2);
    expect(p.laidBoards).toBe(laidBoards);
    expect(p.totalBoards).toBe(d.rows.reduce((a, r) => a + r.pieces.length, 0));
    expect(p.laidArea).toBeGreaterThan(0);
    expect(p.laidArea).toBeLessThan(p.totalArea);
    expect(p.totalArea).toBeCloseTo(d.posed, 6);
  });

  it('reports nothing laid when there are no laid rows', () => {
    const d = engine.compute(toEngineState(DEFAULT_FORM), [], {});
    const p = computeProgress(d, {});
    expect(p.posedRows).toBe(0);
    expect(p.laidArea).toBe(0);
    expect(p.laidBoards).toBe(0);
  });

  it('counts stock-neutral validated rows as posed too', () => {
    const d = engine.compute(toEngineState(DEFAULT_FORM), [], {});
    const laid = { [d.rows[0].name]: d.rows[0] };
    const validated = [d.rows[1].name];

    const p = computeProgress(d, laid, validated);
    const posedBoards = d.rows[0].pieces.length + d.rows[1].pieces.length;

    expect(p.posedRows).toBe(2); // one laid + one validated
    expect(p.laidBoards).toBe(posedBoards);
    expect(p.laidArea).toBeGreaterThan(0);
  });
});
