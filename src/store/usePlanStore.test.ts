import { beforeEach, describe, expect, it } from 'vitest';
import { usePlanStore } from './usePlanStore';
import { DEFAULT_BLOCKS, DEFAULT_FORM, DEFAULT_SEQ, DEFAULT_STOCK_SEQ } from '../domain/form';
import type { Row } from '../types/engine';

const reset = (): void =>
  usePlanStore.setState({
    form: DEFAULT_FORM,
    blocks: DEFAULT_BLOCKS,
    rowOv: {},
    laid: {},
    sel: null,
    seq: DEFAULT_SEQ,
    stock: [],
    stockSeq: DEFAULT_STOCK_SEQ,
    past: [],
    future: [],
  });

describe('usePlanStore — laying (lock)', () => {
  beforeEach(reset);
  const mkRow = (name: string): Row => ({ name, v0: 0, w: 180, ripped: false, pieces: [], ivs: [] });

  it('freezes a row geometry (deep-cloned) by name when laid', () => {
    const row = mkRow('R01');
    usePlanStore.getState().toggleLock(row);
    expect(usePlanStore.getState().laid.R01).toBeTruthy();
    expect(usePlanStore.getState().laid.R01).not.toBe(row); // stored copy, not the ref
  });

  it('toggling again releases the row', () => {
    const row = mkRow('R01');
    usePlanStore.getState().toggleLock(row);
    usePlanStore.getState().toggleLock(row);
    expect(usePlanStore.getState().laid.R01).toBeUndefined();
  });

  it('drops joint overrides when a layout field changes (laid rows are separate)', () => {
    usePlanStore.setState({ rowOv: { '0:0': 640, '1:0': 700 } });
    usePlanStore.getState().setField('lar', 4000);
    expect(usePlanStore.getState().form.lar).toBe(4000);
    expect(usePlanStore.getState().rowOv).toEqual({});
  });

  it('keeps joint overrides for a non-layout field (pas)', () => {
    usePlanStore.setState({ rowOv: { '0:0': 640 } });
    usePlanStore.getState().setField('pas', 10);
    expect(usePlanStore.getState().rowOv).toEqual({ '0:0': 640 });
  });

  it('resetOverrides clears every joint override', () => {
    usePlanStore.setState({ rowOv: { '0:0': 640, '1:0': 700 } });
    usePlanStore.getState().resetOverrides();
    expect(usePlanStore.getState().rowOv).toEqual({});
  });

  it('unlockAll clears every laid row', () => {
    usePlanStore.setState({ laid: { R01: mkRow('R01'), R02: mkRow('R02') } });
    usePlanStore.getState().unlockAll();
    expect(usePlanStore.getState().laid).toEqual({});
  });
});

describe('usePlanStore — undo/redo', () => {
  beforeEach(reset);

  it('records a step and clears the redo stack on a mutation', () => {
    usePlanStore.getState().setField('lar', 4000);
    expect(usePlanStore.getState().past).toHaveLength(1);
    expect(usePlanStore.getState().future).toHaveLength(0);
  });

  it('undo restores the previous state and fills the redo stack', () => {
    usePlanStore.getState().setField('lar', 4000);
    usePlanStore.getState().undo();
    expect(usePlanStore.getState().form.lar).toBe(DEFAULT_FORM.lar);
    expect(usePlanStore.getState().past).toHaveLength(0);
    expect(usePlanStore.getState().future).toHaveLength(1);
  });

  it('redo re-applies the undone state', () => {
    usePlanStore.getState().setField('lar', 4000);
    usePlanStore.getState().undo();
    usePlanStore.getState().redo();
    expect(usePlanStore.getState().form.lar).toBe(4000);
    expect(usePlanStore.getState().future).toHaveLength(0);
  });

  it('coalesces consecutive edits of the same field into one step', () => {
    usePlanStore.getState().setField('lar', 4000);
    usePlanStore.getState().setField('lar', 4200);
    expect(usePlanStore.getState().past).toHaveLength(1);
    usePlanStore.getState().undo();
    expect(usePlanStore.getState().form.lar).toBe(DEFAULT_FORM.lar);
  });

  it('keeps edits of different fields as separate steps', () => {
    usePlanStore.getState().setField('lar', 4000);
    usePlanStore.getState().setField('pro', 4000);
    expect(usePlanStore.getState().past).toHaveLength(2);
  });

  it('treats add then remove block as two distinct steps', () => {
    usePlanStore.getState().addBlock();
    const blocks = usePlanStore.getState().blocks;
    const id = blocks[blocks.length - 1].id;
    usePlanStore.getState().removeBlock(id);
    expect(usePlanStore.getState().past).toHaveLength(2);
    usePlanStore.getState().undo();
    expect(usePlanStore.getState().blocks.some((b) => b.id === id)).toBe(true);
  });

  it('undo on an empty history is a no-op', () => {
    usePlanStore.getState().undo();
    expect(usePlanStore.getState().past).toHaveLength(0);
    expect(usePlanStore.getState().future).toHaveLength(0);
    expect(usePlanStore.getState().form.lar).toBe(DEFAULT_FORM.lar);
  });

  it('a new mutation after undo drops the redo stack', () => {
    usePlanStore.getState().setField('lar', 4000);
    usePlanStore.getState().undo();
    usePlanStore.getState().setField('pro', 5000);
    expect(usePlanStore.getState().future).toHaveLength(0);
  });

  it('applyOptimization merges the patch in a single history step and reverts via undo', () => {
    usePlanStore.getState().applyOptimization({ amo: 400, wRow: '1', wCol: '1' });
    expect(usePlanStore.getState().form.amo).toBe(400);
    expect(usePlanStore.getState().form.wRow).toBe('1');
    expect(usePlanStore.getState().form.wCol).toBe('1');
    expect(usePlanStore.getState().past).toHaveLength(1);
    usePlanStore.getState().undo();
    expect(usePlanStore.getState().form.amo).toBe(DEFAULT_FORM.amo);
    expect(usePlanStore.getState().form.wRow).toBe(DEFAULT_FORM.wRow);
  });

  it('applySnapshot resets the history', () => {
    usePlanStore.getState().setField('lar', 4000);
    usePlanStore.getState().applySnapshot({
      v: 4,
      f: {},
      b: {},
      blocks: [],
      rowOv: {},
      laid: {},
      seq: DEFAULT_SEQ,
      stock: [],
      stockSeq: DEFAULT_STOCK_SEQ,
    });
    expect(usePlanStore.getState().past).toHaveLength(0);
    expect(usePlanStore.getState().future).toHaveLength(0);
  });
});

describe('usePlanStore — physical stock', () => {
  beforeEach(reset);

  it('adds stock with sequential, stable codes', () => {
    const s = usePlanStore.getState();
    s.addStock({ len: 800, end: 'male' });
    s.addStock({ len: 500, end: 'femelle' });
    const stock = usePlanStore.getState().stock;
    expect(stock.map((c) => c.code)).toEqual(['S01', 'S02']);
    expect(stock[0]).toMatchObject({ len: 800, end: 'male' });
    expect(usePlanStore.getState().stockSeq).toBe(DEFAULT_STOCK_SEQ + 2);
  });

  it('updates and removes a stock entry by id', () => {
    usePlanStore.getState().addStock({ len: 800, end: 'male' });
    const { id } = usePlanStore.getState().stock[0];
    usePlanStore.getState().updateStock(id, { len: 950, end: 'rien' });
    expect(usePlanStore.getState().stock[0]).toMatchObject({ len: 950, end: 'rien' });
    usePlanStore.getState().removeStock(id);
    expect(usePlanStore.getState().stock).toHaveLength(0);
  });

  it('does not reuse a removed code (monotone counter)', () => {
    usePlanStore.getState().addStock();
    usePlanStore.getState().removeStock(usePlanStore.getState().stock[0].id);
    usePlanStore.getState().addStock();
    expect(usePlanStore.getState().stock[0].code).toBe('S02');
  });

  it('undoes an add as a single step', () => {
    usePlanStore.getState().addStock();
    expect(usePlanStore.getState().stock).toHaveLength(1);
    usePlanStore.getState().undo();
    expect(usePlanStore.getState().stock).toHaveLength(0);
  });
});
