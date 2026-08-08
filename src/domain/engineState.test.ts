import { describe, expect, it } from 'vitest';
import { toEngineState } from './engineState';
import { DEFAULT_FORM } from './form';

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
});
