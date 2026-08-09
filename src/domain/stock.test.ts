import { describe, expect, it } from 'vitest';
import { endToCutType, seedCuts } from './stock';
import type { StockCut } from '../types/engine';

describe('endToCutType', () => {
  it('maps male → R, femelle → L, rien → X', () => {
    expect(endToCutType('male')).toBe('R');
    expect(endToCutType('femelle')).toBe('L');
    expect(endToCutType('rien')).toBe('X');
  });
});

describe('seedCuts', () => {
  it('converts stock into in-stock seed off-cuts tagged with their code', () => {
    const stock: StockCut[] = [
      { id: 1, code: 'S01', len: 800, end: 'male' },
      { id: 2, code: 'S02', len: 500, end: 'rien' },
    ];
    expect(seedCuts(stock)).toEqual([
      { len: 800, type: 'R', fromRow: 'S01', usedBy: null, stock: true, code: 'S01' },
      { len: 500, type: 'X', fromRow: 'S02', usedBy: null, stock: true, code: 'S02' },
    ]);
  });

  it('returns an empty array for empty stock', () => {
    expect(seedCuts([])).toEqual([]);
  });
});
