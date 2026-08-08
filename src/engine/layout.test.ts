import { describe, expect, it } from 'vitest';
import { layout } from './layout';
import type { Block, EngineState } from './types';

/** The two default blocks shipped in index.html. */
const defaultBlocks = (): Block[] => [
  { id: 1, x: 0, y: 1280, w: 600, h: 2250, nm: 'Retrait 1' },
  { id: 2, x: 600, y: 2570, w: 300, h: 960, nm: 'Retrait 2' },
];

/**
 * Engine state matching the factory defaults in index.html, as `state()` would
 * produce them. Kept here so the golden values below stay meaningful.
 */
const defaultState = (over: Partial<EngineState> = {}): EngineState => {
  const L = 2200;
  const W = 180;
  const lar = 3350;
  const pro = 3530;
  const jeu = 8;
  const uHoriz = true; // sens 'perp' + baie 'E'
  return {
    L,
    W,
    lar,
    pro,
    jeu,
    baie: 'E',
    sens: 'perp',
    uHoriz,
    mode: 'bal',
    MIN: 300,
    flipV: true, // wRow = 1
    flipU: false, // wCol = 0
    step: Math.round(L * 0.3333),
    amorce: 0,
    sym: true,
    skew: 27,
    U: (uHoriz ? lar : pro) - 2 * jeu,
    V: (uHoriz ? pro : lar) - 2 * jeu,
    ...over,
  };
};

/** First interval key of every row that carries a trame (`f !== null`). */
const trameKeys = (rows: ReturnType<typeof layout>['rows']): string[] =>
  rows.map((r) => r.ivs.find((o) => o.f !== null)?.key).filter((k): k is string => Boolean(k));

describe('layout — golden values (factory defaults)', () => {
  it('reproduces the reference computation', () => {
    const d = layout(defaultState(), defaultBlocks(), {});
    expect(d.rows).toHaveLength(20);
    expect(d.widths[0]).toBeCloseTo(123.5, 3);
    expect(d.widths[d.widths.length - 1]).toBeCloseTo(123.5, 3);
    expect(d.planks).toBe(30);
    expect(d.reused).toBe(13);
    expect(d.notched).toBe(2);
    expect(d.forced).toBe(0);
    expect(d.stock).toHaveLength(10);
    expect(d.cuts).toHaveLength(23);
    expect(d.minBout).toBeCloseTo(300, 3);
    expect(d.minGap).toBeCloseTo(720, 3);
    expect(d.posed).toBeCloseTo(10.1273, 3);
    expect(d.edge).toBeCloseTo(123.5, 3);
    expect(d.surf).toBeCloseTo(10.1875, 3);
    expect(d.lost).toBeCloseTo(1778, 0);
  });
});

describe('layout — width distribution', () => {
  it('splits a symmetric plain room into equal edges and full middle rows', () => {
    const d = layout(defaultState({ skew: 0 }), [], {});
    const { widths, W } = d;
    // symmetric: both edge rows share the leftover width equally
    expect(widths[0]).toBeCloseTo(widths[widths.length - 1], 6);
    // every interior row is a full plank
    for (let i = 1; i < widths.length - 1; i++) expect(widths[i]).toBeCloseTo(W, 6);
  });

  it('keeps a single leftover row at the end when not symmetric', () => {
    const d = layout(defaultState({ skew: 0, sym: false }), [], {});
    const { widths, W } = d;
    for (let i = 0; i < widths.length - 1; i++) expect(widths[i]).toBeCloseTo(W, 6);
    expect(widths[widths.length - 1]).toBeLessThan(W);
  });
});

describe('layout — Σ rows invariant', () => {
  it('rows + gap + skew equals the measured dimension', () => {
    const d = layout(defaultState(), defaultBlocks(), {});
    const S = d.rows.reduce((a, r) => a + r.w, 0);
    const total = S + 2 * d.jeu + Math.abs(d.skew);
    expect(total).toBeCloseTo(d.pro, 3); // uHoriz => reference is depth
  });
});

describe('layout — skew (out-of-square)', () => {
  it('taps only the last row and shrinks the covered width', () => {
    const skewed = layout(defaultState({ skew: 27 }), defaultBlocks(), {});
    const square = layout(defaultState({ skew: 0 }), defaultBlocks(), {});
    // skew narrows the width band, so the edge rows are thinner
    expect(skewed.widths[0]).toBeLessThan(square.widths[0]);
  });
});

describe('layout — forced cuts', () => {
  it('flags a strip narrower than MIN between a wall and a block', () => {
    const st = defaultState({ skew: 0, flipV: false, step: 733 });
    const blocks: Block[] = [{ id: 1, x: 0, y: 0, w: 3150, h: 400, nm: 'B' }];
    const d = layout(st, blocks, {});
    expect(d.forced).toBe(2);
    expect(d.notched).toBe(1);
  });
});

describe('layout — off-cut reuse', () => {
  it('reuses off-cuts in balanced mode and logs their types', () => {
    const d = layout(defaultState(), defaultBlocks(), {});
    expect(d.reused).toBeGreaterThan(0);
    // every logged off-cut carries a valid tongue/groove/raw type
    for (const c of d.cuts) expect(['R', 'L', 'X']).toContain(c.type);
    // stock = off-cuts never consumed
    expect(d.stock.every((o) => o.usedBy === null)).toBe(true);
  });

  it('coupe de pierre (1/2) aligns joints and reuses nothing', () => {
    const d = layout(defaultState({ skew: 0, mode: 'const', step: 1100 }), [], {});
    expect(d.reused).toBe(0);
    expect(d.planks).toBe(40);
    expect(d.minGap).toBeCloseTo(1060, 3);
  });
});

describe('layout — manual overrides (OV)', () => {
  it('snaps an override onto a valid phase and marks the row manual', () => {
    const base = layout(defaultState(), defaultBlocks(), {});
    const key = trameKeys(base.rows)[0];
    const d = layout(defaultState(), defaultBlocks(), { [key]: 900 });
    const iv = d.rows.map((r) => r.ivs.find((o) => o.key === key)).find(Boolean);
    expect(iv?.manual).toBe(true);
    expect(iv?.f).toBe(900); // 900 is already a valid phase here
  });

  it('clamps an out-of-range override back into [MIN, min(L,total)]', () => {
    const base = layout(defaultState(), defaultBlocks(), {});
    const key = trameKeys(base.rows)[0];
    const d = layout(defaultState(), defaultBlocks(), { [key]: 999999 });
    const iv = d.rows.map((r) => r.ivs.find((o) => o.key === key)).find(Boolean);
    expect(iv?.f).not.toBeNull();
    expect(iv!.f!).toBeGreaterThanOrEqual(d.MIN);
    expect(iv!.f!).toBeLessThanOrEqual(Math.min(d.L, iv!.total));
  });
});
