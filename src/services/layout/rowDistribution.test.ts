import { describe, expect, it } from 'vitest';
import { rowWidths } from './rowDistribution';

describe('rowWidths', () => {
  it('fills full rows then the remainder', () => {
    expect(rowWidths(1000, 190, false)).toEqual([190, 190, 190, 190, 190, 50]);
  });

  it('splits the remainder onto both edge rows when symmetric', () => {
    expect(rowWidths(1000, 190, true)).toEqual([120, 190, 190, 190, 190, 120]);
  });

  it('shifts the whole row grid: first row ripped by the shift', () => {
    const w = rowWidths(1000, 190, false, 40);
    expect(w).toEqual([150, 190, 190, 190, 190, 90]);
    expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1000, 6);
  });

  it('overrides the symmetric split when shifted', () => {
    expect(rowWidths(1000, 190, true, 40)).toEqual([150, 190, 190, 190, 190, 90]);
  });

  it('ignores a zero or out-of-range shift', () => {
    expect(rowWidths(1000, 190, false, 0)).toEqual(rowWidths(1000, 190, false));
    expect(rowWidths(1000, 190, false, 190)).toEqual(rowWidths(1000, 190, false));
  });

  it('a span narrower than the first row is a single row', () => {
    expect(rowWidths(100, 190, false, 40)).toEqual([100]);
  });
});
