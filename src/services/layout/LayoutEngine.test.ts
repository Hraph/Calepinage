import { describe, expect, it } from 'vitest';
import { LayoutEngine } from './LayoutEngine';
import { BEVEL_MIN } from '../../domain/constants';
import { toEngineState } from '../../domain/engineState';
import { DEFAULT_FORM, DEFAULT_ROOM } from '../../domain/form';
import { seedCuts } from '../../domain/stock';
import type { Block, EngineState, LayoutResult, Row, StockCut } from '../../types/engine';
import type { StoredGeometry } from '../../types/geometry';

const engine = new LayoutEngine();

/** The two default blocks. */
const defaultBlocks = (): Block[] => [
  { id: 1, x: 0, y: 1280, w: 600, h: 2250, nm: 'Retrait 1' },
  { id: 2, x: 600, y: 2570, w: 300, h: 960, nm: 'Retrait 2' },
];

/** Engine state for the factory-default form, with optional overrides. */
const st = (over: Partial<EngineState> = {}): EngineState => ({ ...toEngineState(DEFAULT_FORM), ...over });

/** First interval key of every row that carries a trame (`f !== null`). */
const trameKeys = (rows: LayoutResult['rows']): string[] =>
  rows.map((r) => r.ivs.find((o) => o.f !== null)?.key).filter((k): k is string => Boolean(k));

describe('LayoutEngine — golden values (factory defaults)', () => {
  it('reproduces the reference computation', () => {
    // Pin MIN to the historical 300 mm so this golden reference is independent
    // of the minLAuto default (which derives MIN from the plank width).
    const d = engine.compute(st({ MIN: 300 }), defaultBlocks(), {});
    expect(d.rows).toHaveLength(20);
    expect(d.widths[0]).toBeCloseTo(137, 3);
    expect(d.widths[d.widths.length - 1]).toBeCloseTo(137, 3);
    expect(d.planks).toBe(30);
    expect(d.reused).toBe(13);
    expect(d.notched).toBe(2);
    expect(d.forced).toBe(0);
    expect(d.stock).toHaveLength(10);
    expect(d.cuts).toHaveLength(23);
    expect(d.minBout).toBeCloseTo(300, 3);
    expect(d.minGap).toBeCloseTo(720, 3);
    expect(d.posed).toBeCloseTo(10.2053, 3);
    expect(d.edge).toBeCloseTo(137, 3);
    expect(d.surf).toBeCloseTo(10.1875, 3);
    expect(d.lost).toBeCloseTo(1878, 0);
  });
});

describe('LayoutEngine — width distribution', () => {
  it('splits a symmetric plain room into equal edges and full middle rows', () => {
    const d = engine.compute(st(), [], {});
    const { widths, W } = d;
    expect(widths[0]).toBeCloseTo(widths[widths.length - 1], 6);
    for (let i = 1; i < widths.length - 1; i++) expect(widths[i]).toBeCloseTo(W, 6);
  });

  it('keeps a single leftover row at the end when not symmetric', () => {
    const d = engine.compute(st({ sym: false }), [], {});
    const { widths, W } = d;
    for (let i = 0; i < widths.length - 1; i++) expect(widths[i]).toBeCloseTo(W, 6);
    expect(widths[widths.length - 1]).toBeLessThan(W);
  });
});

describe('LayoutEngine — Σ rows invariant', () => {
  it('rows fill the full usable depth (rows tile V, no skew narrowing)', () => {
    const d = engine.compute(st(), defaultBlocks(), {});
    const S = d.rows.reduce((a, r) => a + r.w, 0);
    expect(S + 2 * d.gap).toBeCloseTo(d.roomD, 3);
  });
});

/**
 * A default-sized room whose far wall (y = pro) slants inward on the x = 0 side
 * by `mm` — the geometry equivalent of the old `skew` shortcut. Replaces the
 * removed `skew` form field for the out-of-square/bevel tests.
 */
const skewedGeo = (mm: number): StoredGeometry => ({
  vertices: [
    { id: 1, x: 0, y: 0 },
    { id: 2, x: DEFAULT_ROOM.width, y: 0 },
    { id: 3, x: DEFAULT_ROOM.width, y: DEFAULT_ROOM.depth },
    { id: 4, x: 0, y: DEFAULT_ROOM.depth - Math.abs(mm) },
  ],
  openings: [],
  lay: { angle: 0, ox: 0, oy: 0, startWall: 0 },
});

describe('LayoutEngine — out-of-square (skew via clipping)', () => {
  it('clips the far rows so a skewed room poses less than a square one', () => {
    const skewed = engine.compute(toEngineState(DEFAULT_FORM, skewedGeo(200)), defaultBlocks(), {});
    const square = engine.compute(toEngineState(DEFAULT_FORM), defaultBlocks(), {});
    // Rows still tile the full depth; only their covered length shrinks.
    expect(skewed.rows.length).toBe(square.rows.length);
    expect(skewed.posed).toBeLessThan(square.posed);
  });

  it('bevels boundary planks reaching a slanted wall', () => {
    // A square room never bevels a boundary plank.
    const square = engine.compute(toEngineState(DEFAULT_FORM), [], {});
    expect(square.rows.flatMap((r) => r.pieces).some((p) => p.bevel)).toBe(false);

    const skewed = engine.compute(toEngineState(DEFAULT_FORM, skewedGeo(600)), [], {});
    const bevels = skewed.rows.flatMap((r) => r.pieces).filter((p) => p.bevel);
    expect(bevels.length).toBeGreaterThan(0);
    // The bevel carries the wall crossings; a steep slant shifts an end edge from
    // the row's v0 to its v1 border by more than the miter threshold.
    const startShift = (p: (typeof bevels)[number]): number => Math.abs(p.bevel!.s1 - p.bevel!.s0);
    expect(bevels.some((p) => startShift(p) > BEVEL_MIN)).toBe(true);
  });

  it('fills to a barely out-of-square wall but keeps the edges within tolerance', () => {
    // Right wall ~50 mm out over the full 3530 mm depth → a few mm per row. The
    // boundary planks still reach the wall (bevel geometry, no gap), but the slant
    // is within tolerance so no plank is a genuine miter.
    const near: StoredGeometry = {
      vertices: [
        { id: 1, x: 0, y: 0 },
        { id: 2, x: 3350, y: 0 },
        { id: 3, x: 3300, y: 3530 },
        { id: 4, x: 0, y: 3530 },
      ],
      openings: [],
      lay: { angle: 0, ox: 0, oy: 0, startWall: 0 },
    };
    const d = engine.compute(toEngineState(DEFAULT_FORM, near), [], {});
    const pieces = d.rows.flatMap((r) => r.pieces);
    expect(pieces.some((p) => p.bevel)).toBe(true); // geometry still fills the wall
    expect(pieces.every((p) => !p.bevel || Math.abs(p.bevel.s1 - p.bevel.s0) <= BEVEL_MIN)).toBe(
      true,
    );
  });
});

describe('LayoutEngine — forced cuts', () => {
  it('flags a strip narrower than MIN between a wall and a block', () => {
    const blocks: Block[] = [{ id: 1, x: 0, y: 0, w: 3150, h: 400, nm: 'B' }];
    const d = engine.compute(st({ flipV: false, step: 733 }), blocks, {});
    expect(d.forced).toBe(2);
    // `notched` counts planks (not rows): the near-full-width block bites every
    // plank of the one row it doesn't fully span.
    expect(d.notched).toBe(3);
  });
});

describe('LayoutEngine — off-cut reuse', () => {
  it('reuses off-cuts in balanced mode and logs valid types', () => {
    const d = engine.compute(st(), defaultBlocks(), {});
    expect(d.reused).toBeGreaterThan(0);
    for (const c of d.cuts) expect(['R', 'L', 'X']).toContain(c.type);
    expect(d.stock.every((o) => o.usedBy === null)).toBe(true);
  });

  it('coupe de pierre (1/2) aligns joints and reuses nothing', () => {
    const d = engine.compute(st({ mode: 'const', step: 1100 }), [], {});
    expect(d.reused).toBe(0);
    expect(d.planks).toBe(40);
    expect(d.minGap).toBeCloseTo(1010, 3);
  });
});

/** A `laid` map freezing every row of a computed layout, keyed by row name. */
const laidAll = (d: LayoutResult): Record<string, Row> =>
  Object.fromEntries(d.rows.map((r) => [r.name, r]));

describe('LayoutEngine — physical stock reuse', () => {
  const anyFromStock = (d: LayoutResult): boolean =>
    d.rows.some((r) => r.pieces.some((p) => p.fromStock));

  it('consumes a stock off-cut in an unlaid row and tags the piece', () => {
    const base = engine.compute(st(), defaultBlocks(), {});
    const seed = seedCuts([{ id: 1, code: 'S01', len: 2000, end: 'male' }]);
    const d = engine.compute(st(), defaultBlocks(), {}, seed);
    expect(anyFromStock(d)).toBe(true);
    expect(d.cuts.find((c) => c.code === 'S01')?.usedBy).toBeTruthy();
    expect(d.reused).toBeGreaterThanOrEqual(base.reused);
    expect(d.planks).toBeLessThanOrEqual(base.planks);
  });

  it('never touches stock when every row is already laid (frozen)', () => {
    const base = engine.compute(st(), defaultBlocks(), {});
    const seed = seedCuts([{ id: 1, code: 'S01', len: 2000, end: 'male' }]);
    const d = engine.compute(st(), defaultBlocks(), {}, seed, laidAll(base));
    expect(anyFromStock(d)).toBe(false);
    expect(d.cuts.find((c) => c.code === 'S01')?.usedBy).toBeNull();
  });

  it('prefers physical stock over generated off-cuts when both fit', () => {
    const base = engine.compute(st(), defaultBlocks(), {});
    // Abundant stock of every end type, each a full plank length: every reuse
    // need can be met from stock, so stock priority must claim them all —
    // except on refendu edge rows, which never rip a stock piece down.
    const stock: StockCut[] = [];
    let id = 0;
    for (const end of ['male', 'female', 'none'] as const)
      for (let k = 0; k < 30; k++) stock.push({ id: ++id, code: `S${id}`, len: 2200, end });
    const d = engine.compute(st(), defaultBlocks(), {}, seedCuts(stock));
    const fullWidthReused = d.rows
      .filter((r) => !r.ripped)
      .flatMap((r) => r.pieces)
      .filter((p) => p.src === 'offcut');
    expect(fullWidthReused.length).toBeGreaterThan(0);
    expect(fullWidthReused.every((p) => p.fromStock)).toBe(true);
    // Refendu rows fall back to generated off-cuts / fresh planks, never stock.
    const rippedReused = d.rows
      .filter((r) => r.ripped)
      .flatMap((r) => r.pieces)
      .filter((p) => p.src === 'offcut');
    expect(rippedReused.every((p) => !p.fromStock)).toBe(true);
    expect(d.planks).toBeLessThanOrEqual(base.planks);
  });
});

describe('LayoutEngine — stock-neutral validated rows', () => {
  const seed = (): ReturnType<typeof seedCuts> =>
    seedCuts([{ id: 1, code: 'S01', len: 2000, end: 'male' }]);

  it('counts a validated row as fresh but neither consumes nor produces reuse', () => {
    const base = engine.compute(st(), defaultBlocks(), {}, seed());
    // Validate every row → the whole layout is stock-neutral.
    const validated = new Set(base.rows.map((r) => r.name));
    const d = engine.compute(st(), defaultBlocks(), {}, seed(), {}, validated);

    const pieces = d.rows.flatMap((r) => r.pieces);
    expect(d.reused).toBe(0);
    expect(pieces.every((p) => p.src === 'new')).toBe(true);
    expect(pieces.every((p) => p.from === null)).toBe(true);
    expect(pieces.every((p) => p.prod === null)).toBe(true);
    expect(pieces.some((p) => p.fromStock)).toBe(false);
    // Physical stock S01 is never touched.
    expect(d.cuts.find((c) => c.code === 'S01')?.usedBy ?? null).toBeNull();
    // Every plank of a validated row counts as fresh to buy.
    expect(d.planks).toBe(pieces.length);
    // Area is still posed (geometry unchanged by validation).
    expect(d.posed).toBeCloseTo(base.posed, 6);
  });

  it('leaves the stock intact for the still-computed rows', () => {
    const base = engine.compute(st(), defaultBlocks(), {}, seed());
    const consumer = base.cuts.find((c) => c.code === 'S01')?.usedBy;
    expect(consumer).toBeTruthy();
    // Validating a DIFFERENT row must not rob the stock: S01 is still consumed.
    const other = base.rows.find((r) => r.name !== consumer)!.name;
    const d = engine.compute(st(), defaultBlocks(), {}, seed(), {}, new Set([other]));
    expect(d.cuts.find((c) => c.code === 'S01')?.usedBy).toBeTruthy();
    // The validated row itself carries no stock piece.
    const orow = d.rows.find((r) => r.name === other)!;
    expect(orow.pieces.some((p) => p.fromStock)).toBe(false);
  });
});

describe('LayoutEngine — fixed end-joint convention', () => {
  const bigStock = (end: 'male' | 'female' | 'none'): StockCut[] =>
    Array.from({ length: 30 }, (_, k) => ({ id: k + 1, code: `S${k}`, len: 2200, end }));

  it('a mâle off-cut finishes a row (donneur upstream), never starts one', () => {
    // Fixed orientation: mâle donneur upstream (toward the starting wall), so a mâle (R)
    // off-cut only fills a last/single piece, a femelle (L) only a first/single.
    const d = engine.compute(st(), defaultBlocks(), {}, seedCuts(bigStock('male')));
    const stockPieces = d.rows.flatMap((r) => r.pieces).filter((p) => p.fromStock);
    expect(stockPieces.length).toBeGreaterThan(0);
    expect(stockPieces.some((p) => p.last)).toBe(true);
    expect(stockPieces.every((p) => !(p.first && !p.last))).toBe(true); // never a pure first
  });

  it('a femelle off-cut starts a row (receveur downstream), never finishes one', () => {
    const d = engine.compute(st(), defaultBlocks(), {}, seedCuts(bigStock('female')));
    const stockPieces = d.rows.flatMap((r) => r.pieces).filter((p) => p.fromStock);
    expect(stockPieces.length).toBeGreaterThan(0);
    expect(stockPieces.every((p) => !(p.last && !p.first))).toBe(true); // never a pure last
  });
});

describe('LayoutEngine — laid rows frozen', () => {
  // Block that fully spans some middle rows, carving them into intervals.
  const splitBlocks = (x: number): Block[] => [{ id: 1, x, y: 800, w: 500, h: 1600, nm: 'B' }];

  it('keeps a laid row identical after a placard moves', () => {
    const base = engine.compute(st(), splitBlocks(900), {});
    const rIdx = base.rows.findIndex((r) => r.ivs.length > 1);
    const name = base.rows[rIdx].name;
    const before = base.rows[rIdx].pieces.map((p) => Math.round(p.len));
    const laid: Record<string, Row> = { [name]: base.rows[rIdx] };

    const after = engine.compute(st(), splitBlocks(1700), {}, [], laid);
    const arow = after.rows.find((r) => r.name === name)!;
    expect(arow.pieces.map((p) => Math.round(p.len))).toEqual(before); // frozen, unchanged
  });

  it('reports a void where a moved placard uncovers a frozen row', () => {
    const base = engine.compute(st(), splitBlocks(900), {});
    const rIdx = base.rows.findIndex((r) => r.ivs.length > 1);
    const name = base.rows[rIdx].name;
    const laid: Record<string, Row> = { [name]: base.rows[rIdx] };

    const after = engine.compute(st(), splitBlocks(2200), {}, [], laid);
    expect(after.voids.some((z) => z.name === name && z.len > 0)).toBe(true);
  });

  it('leaves no void when nothing changes around a frozen row', () => {
    const base = engine.compute(st(), defaultBlocks(), {});
    const name = base.rows[0].name;
    const laid: Record<string, Row> = { [name]: base.rows[0] };
    const d = engine.compute(st(), defaultBlocks(), {}, [], laid);
    expect(d.voids.filter((z) => z.name === name)).toHaveLength(0);
  });
});

describe('LayoutEngine — per-plank overrides', () => {
  /** First trame interval carrying an adjustable joint: its key, row name, geometry. */
  const pickIv = (d: LayoutResult): { key: string; name: string; ivx: number; c: number; total: number } => {
    const key = trameKeys(d.rows)[0];
    const row = d.rows.find((r) => r.ivs.some((o) => o.key === key))!;
    const iv = row.ivs.find((o) => o.key === key)!;
    return { key, name: row.name, ivx: Number(key.split(':')[1]), c: iv.c, total: iv.total };
  };

  it('lays explicit per-plank lengths verbatim and marks the interval manual', () => {
    const base = engine.compute(st(), defaultBlocks(), {});
    const { key, name, ivx, total } = pickIv(base);
    const d = engine.compute(st(), defaultBlocks(), {
      [key]: [
        { len: 800, touched: true },
        { len: total - 800, touched: false },
      ],
    });
    const drow = d.rows.find((r) => r.name === name)!;
    const pcs = drow.pieces.filter((p) => p.iv === ivx);
    expect(pcs.map((p) => Math.round(p.len))).toEqual([800, Math.round(total - 800)]);
    expect(drow.ivs.find((o) => o.key === key)?.manual).toBe(true);
  });

  it('under-filled pieces expose a trailing red void of the shortfall', () => {
    const base = engine.compute(st(), defaultBlocks(), {});
    const { key, name, total } = pickIv(base);
    const d = engine.compute(st(), defaultBlocks(), {
      [key]: [
        { len: 300, touched: true },
        { len: 300, touched: true },
      ],
    });
    expect(d.voids.some((z) => z.name === name && Math.abs(z.len - (total - 600)) < 1)).toBe(true);
  });

  it('over-filled pieces overflow past the wall without inflating posed area', () => {
    const base = engine.compute(st(), defaultBlocks(), {});
    const { key, name, ivx, c, total } = pickIv(base);
    const d = engine.compute(st(), defaultBlocks(), {
      [key]: [
        { len: total, touched: true },
        { len: total, touched: true },
      ],
    });
    const pcs = d.rows.find((r) => r.name === name)!.pieces.filter((p) => p.iv === ivx);
    expect(pcs.some((p) => p.u + p.len > c + 1)).toBe(true); // extends past the wall
    expect(d.posed).toBeLessThanOrEqual(base.posed + 1e-6); // overflow not counted as floor
  });

  it('a shortened single-plank override exposes a red void', () => {
    const base = engine.compute(st(), defaultBlocks(), {});
    const { key, name } = pickIv(base);
    const d = engine.compute(st(), defaultBlocks(), { [key]: [{ len: 500, touched: true }] });
    expect(d.voids.some((z) => z.name === name && z.len > 0)).toBe(true);
  });
});
