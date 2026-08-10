import { beforeEach, describe, expect, it } from 'vitest';
import { usePlanStore } from './usePlanStore';
import { DEFAULT_BLOCKS, DEFAULT_FORM, DEFAULT_SEQ, DEFAULT_STOCK_SEQ } from '../domain/form';
import type { Row } from '../types/engine';
import { interiorAngle, signedArea } from '../domain/geometry';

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

  const ov = (len: number): { len: number; touched: boolean }[] => [{ len, touched: true }];

  it('drops joint overrides when a layout field changes (laid rows are separate)', () => {
    usePlanStore.setState({ rowOv: { '0:0': ov(640), '1:0': ov(700) } });
    usePlanStore.getState().setField('lar', 4000);
    expect(usePlanStore.getState().form.lar).toBe(4000);
    expect(usePlanStore.getState().rowOv).toEqual({});
  });

  it('keeps joint overrides for a non-layout field (pas)', () => {
    usePlanStore.setState({ rowOv: { '0:0': ov(640) } });
    usePlanStore.getState().setField('pas', 10);
    expect(usePlanStore.getState().rowOv).toEqual({ '0:0': ov(640) });
  });

  it('resetOverrides clears every joint override', () => {
    usePlanStore.setState({ rowOv: { '0:0': ov(640), '1:0': ov(700) } });
    usePlanStore.getState().resetOverrides();
    expect(usePlanStore.getState().rowOv).toEqual({});
  });

  it('setPieceLength materialises the interval and reflows the untouched sibling', () => {
    usePlanStore.getState().setPieceLength('0:0', 0, 900, [700, 1300], 2000, 300);
    expect(usePlanStore.getState().rowOv['0:0']).toEqual([
      { len: 900, touched: true },
      { len: 1100, touched: false }, // 2000 - 900
    ]);
  });

  it('resetPiece drops the override once every plank is auto again', () => {
    usePlanStore.getState().setPieceLength('0:0', 0, 900, [700, 1300], 2000, 300);
    usePlanStore.getState().resetPiece('0:0', 0, [700, 1300], 2000, 300);
    expect(usePlanStore.getState().rowOv['0:0']).toBeUndefined();
  });

  it('resetInterval removes the override key', () => {
    usePlanStore.setState({ rowOv: { '0:0': ov(640) } });
    usePlanStore.getState().resetInterval('0:0');
    expect(usePlanStore.getState().rowOv['0:0']).toBeUndefined();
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

describe('usePlanStore — geometry (plan editor)', () => {
  beforeEach(() => {
    reset();
    usePlanStore.setState({
      geometry: {
        vertices: [
          { id: 1, x: 0, y: 0 },
          { id: 2, x: 3000, y: 0 },
          { id: 3, x: 3000, y: 2000 },
          { id: 4, x: 0, y: 2000 },
        ],
        openings: [],
        lay: { angle: 0, ox: 0, oy: 0, startWall: 0 },
      },
    });
  });

  it('moves a vertex and can undo it as one step', () => {
    usePlanStore.getState().moveVertex(3, 2500, 2000);
    expect(usePlanStore.getState().geometry.vertices[2]).toMatchObject({ id: 3, x: 2500 });
    usePlanStore.getState().undo();
    expect(usePlanStore.getState().geometry.vertices[2]).toMatchObject({ id: 3, x: 3000 });
  });

  it('inserts a vertex on a wall and removes it (guarding the 3-vertex floor)', () => {
    usePlanStore.getState().insertVertex(1, 3000, 1000);
    expect(usePlanStore.getState().geometry.vertices).toHaveLength(5);
    expect(usePlanStore.getState().geometry.vertices[2]).toMatchObject({ x: 3000, y: 1000 });
    const newId = usePlanStore.getState().geometry.vertices[2].id;
    usePlanStore.getState().removeVertex(newId);
    expect(usePlanStore.getState().geometry.vertices).toHaveLength(4);
  });

  it('never drops below 3 vertices', () => {
    const { removeVertex } = usePlanStore.getState();
    removeVertex(1);
    expect(usePlanStore.getState().geometry.vertices).toHaveLength(3);
    removeVertex(2);
    expect(usePlanStore.getState().geometry.vertices).toHaveLength(3);
  });

  it('sets the départ wall', () => {
    usePlanStore.getState().setStartWall(2);
    expect(usePlanStore.getState().geometry.lay.startWall).toBe(2);
  });
});

describe('usePlanStore — angles & wall length', () => {
  beforeEach(() => {
    reset();
    usePlanStore.setState({
      geometry: {
        vertices: [
          { id: 1, x: 0, y: 0 },
          { id: 2, x: 3000, y: 0 },
          { id: 3, x: 3000, y: 2000 },
          { id: 4, x: 0, y: 2000 },
        ],
        openings: [],
        lay: { angle: 0, ox: 0, oy: 0, startWall: 0 },
      },
    });
  });

  it('setWallLength moves the end vertex along the wall direction', () => {
    usePlanStore.getState().setWallLength(0, 2500); // wall 1→2 (horizontal)
    expect(usePlanStore.getState().geometry.vertices[1]).toMatchObject({ id: 2, x: 2500, y: 0 });
  });

  it('toggleAngleLock captures the current angle then releases', () => {
    usePlanStore.getState().toggleAngleLock(2);
    expect(usePlanStore.getState().geometry.vertices[1].angleLock).toBe(90);
    usePlanStore.getState().toggleAngleLock(2);
    expect(usePlanStore.getState().geometry.vertices[1].angleLock).toBeNull();
  });

  it('keeps a locked 90° corner square while a neighbour is dragged', () => {
    usePlanStore.getState().toggleAngleLock(2); // lock corner (3000,0)
    usePlanStore.getState().moveVertex(3, 2500, 2000); // drag its neighbour inward
    // Reprojected to keep the wall 2→3 vertical, so x stays 3000.
    expect(usePlanStore.getState().geometry.vertices[2].x).toBe(3000);
  });
});

describe('usePlanStore — multi-point selection', () => {
  const square = () => ({
    vertices: [
      { id: 1, x: 0, y: 0 },
      { id: 2, x: 3000, y: 0 },
      { id: 3, x: 3000, y: 2000 },
      { id: 4, x: 0, y: 2000 },
    ],
    openings: [],
    lay: { angle: 0, ox: 0, oy: 0, startWall: 0 },
  });
  beforeEach(() => {
    reset();
    usePlanStore.setState({ geometry: square(), multi: false, selectedVertices: [], tool: 'walls' });
  });

  it('toggleMulti turns on (select mode, empty) then off', () => {
    usePlanStore.getState().toggleMulti();
    expect(usePlanStore.getState().multi).toBe(true);
    expect(usePlanStore.getState().tool).toBe('select');
    usePlanStore.setState({ selectedVertices: [1, 2] });
    usePlanStore.getState().toggleMulti();
    expect(usePlanStore.getState().multi).toBe(false);
    expect(usePlanStore.getState().selectedVertices).toEqual([]);
  });

  it('toggles vertices in and out of the selection', () => {
    const { toggleVertexSelection } = usePlanStore.getState();
    toggleVertexSelection(2);
    toggleVertexSelection(4);
    expect(usePlanStore.getState().selectedVertices).toEqual([2, 4]);
    toggleVertexSelection(2);
    expect(usePlanStore.getState().selectedVertices).toEqual([4]);
  });

  it('moveSelectedBy translates only the selected vertices', () => {
    usePlanStore.setState({ selectedVertices: [2, 3] });
    usePlanStore.getState().moveSelectedBy(100, -50);
    const vs = usePlanStore.getState().geometry.vertices;
    expect(vs[1]).toMatchObject({ id: 2, x: 3100, y: -50 });
    expect(vs[2]).toMatchObject({ id: 3, x: 3100, y: 1950 });
    expect(vs[0]).toMatchObject({ id: 1, x: 0, y: 0 }); // untouched
  });

  it('moveSelectedBy moves the whole room when nothing is selected', () => {
    usePlanStore.getState().moveSelectedBy(10, 20);
    const vs = usePlanStore.getState().geometry.vertices;
    expect(vs[0]).toMatchObject({ x: 10, y: 20 });
    expect(vs[2]).toMatchObject({ x: 3010, y: 2020 });
  });

  it('deleteSelected removes points but keeps at least 3', () => {
    usePlanStore.setState({ selectedVertices: [1] });
    usePlanStore.getState().deleteSelected();
    expect(usePlanStore.getState().geometry.vertices).toHaveLength(3);
    expect(usePlanStore.getState().selectedVertices).toEqual([]);
    usePlanStore.setState({ selectedVertices: [2] });
    usePlanStore.getState().deleteSelected();
    expect(usePlanStore.getState().geometry.vertices).toHaveLength(3); // guarded
  });
});

describe('usePlanStore — locked angles hold', () => {
  const square = () => ({
    vertices: [
      { id: 1, x: 0, y: 0 },
      { id: 2, x: 3000, y: 0 },
      { id: 3, x: 3000, y: 2000 },
      { id: 4, x: 0, y: 2000 },
    ],
    openings: [],
    lay: { angle: 0, ox: 0, oy: 0, startWall: 0 },
  });
  beforeEach(() => {
    reset();
    usePlanStore.setState({ geometry: square(), planError: null });
  });

  it('a dragged vertex slides to keep a locked neighbour angle', () => {
    usePlanStore.getState().toggleAngleLock(2); // lock corner id2 (3000,0) at 90°
    usePlanStore.getState().moveVertex(3, 2500, 2000); // drag its neighbour id3
    const vs = usePlanStore.getState().geometry.vertices;
    expect(vs[2].x).toBe(3000); // reprojected onto id2's 90° ray
    const ang = interiorAngle(vs[0], vs[1], vs[2], signedArea(vs) > 0);
    expect(ang).toBeCloseTo(90, 0);
  });

  it('changing a non-adjacent wall keeps a locked angle (no error)', () => {
    usePlanStore.getState().toggleAngleLock(4); // lock BL id4 (0,2000)
    usePlanStore.getState().setWallLength(0, 2000); // moves id2 — does not touch id4
    expect(usePlanStore.getState().planError).toBeNull();
    const vs = usePlanStore.getState().geometry.vertices;
    const i = vs.findIndex((v) => v.id === 4);
    const nn = vs.length;
    const ang = interiorAngle(vs[(i - 1 + nn) % nn], vs[i], vs[(i + 1) % nn], signedArea(vs) > 0);
    expect(ang).toBeCloseTo(90, 0);
  });

  it('a locked end angle slides the start anchor to keep the length change', () => {
    usePlanStore.getState().toggleAngleLock(2); // lock the wall's end corner id2
    usePlanStore.getState().setWallLength(0, 2000); // wall 1→2: end is locked, move start
    expect(usePlanStore.getState().planError).toBeNull();
    const vs = usePlanStore.getState().geometry.vertices;
    const a = vs.find((v) => v.id === 1)!;
    const b = vs.find((v) => v.id === 2)!;
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(2000, 0); // new length applied
    expect(a).toMatchObject({ x: 1000, y: 0 }); // start anchor slid along the wall
    const i = vs.findIndex((v) => v.id === 2);
    const nn = vs.length;
    const ang = interiorAngle(vs[(i - 1 + nn) % nn], vs[i], vs[(i + 1) % nn], signedArea(vs) > 0);
    expect(ang).toBeCloseTo(90, 0); // locked corner preserved
  });

  it('rejects a wall length when both endpoints are angle-locked', () => {
    usePlanStore.getState().toggleAngleLock(1); // lock the wall's start corner id1
    usePlanStore.getState().toggleAngleLock(2); // and its end corner id2
    const before = usePlanStore.getState().geometry.vertices;
    usePlanStore.getState().setWallLength(0, 2000); // neither end can move without breaking a lock
    expect(usePlanStore.getState().planError).toBeTruthy();
    expect(usePlanStore.getState().geometry.vertices).toEqual(before);
  });

  it('toggleWallLock captures the wall length then releases', () => {
    usePlanStore.getState().toggleWallLock(0); // wall id1→id2, length 3000
    expect(usePlanStore.getState().geometry.vertices[0].lenLock).toBe(3000);
    usePlanStore.getState().toggleWallLock(0);
    expect(usePlanStore.getState().geometry.vertices[0].lenLock).toBeNull();
  });

  it('a locked wall length holds its distance while an endpoint is dragged', () => {
    usePlanStore.getState().toggleWallLock(0); // lock wall id1→id2 at 3000
    usePlanStore.getState().moveVertex(2, 2500, 400); // drag its end id2 inward
    const vs = usePlanStore.getState().geometry.vertices;
    const a = vs.find((v) => v.id === 1)!;
    const b = vs.find((v) => v.id === 2)!;
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(3000, 0); // length preserved
  });

  it('rejects editing a length-locked wall directly', () => {
    usePlanStore.getState().toggleWallLock(0); // lock wall id1→id2 at 3000
    const before = usePlanStore.getState().geometry.vertices;
    usePlanStore.getState().setWallLength(0, 2000); // its own length is locked
    expect(usePlanStore.getState().planError).toBeTruthy();
    expect(usePlanStore.getState().geometry.vertices).toEqual(before);
  });

  it('rejects an impossible locked angle with an error, leaving the shape intact', () => {
    usePlanStore.setState({
      geometry: {
        vertices: [
          { id: 1, x: 0, y: 0 },
          { id: 2, x: 3000, y: 0 },
          { id: 3, x: 1500, y: 2000 },
        ],
        openings: [],
        lay: { angle: 0, ox: 0, oy: 0, startWall: 0 },
      },
      planError: null,
    });
    // Two corners at 90° already forces the third to 0°; forcing it to 170° too
    // (sum ≫ 180°) is impossible → rejected.
    usePlanStore.getState().setVertexAngle(1, 90);
    const before = usePlanStore.getState().geometry.vertices;
    usePlanStore.getState().setVertexAngle(3, 170);
    expect(usePlanStore.getState().planError).toBeTruthy();
    expect(usePlanStore.getState().geometry.vertices).toEqual(before); // unchanged
  });
});

describe('usePlanStore — pillars & openings', () => {
  beforeEach(() => {
    reset();
    usePlanStore.setState({
      geometry: {
        vertices: [
          { id: 1, x: 0, y: 0 },
          { id: 2, x: 3000, y: 0 },
          { id: 3, x: 3000, y: 2000 },
          { id: 4, x: 0, y: 2000 },
        ],
        openings: [],
        lay: { angle: 0, ox: 0, oy: 0, startWall: 0 },
      },
      blocks: [],
    });
  });

  it('addBlock places a named pillar at a position', () => {
    usePlanStore.getState().addBlock({ x: 500, y: 600, w: 400, h: 400 });
    const list = usePlanStore.getState().blocks;
    const b = list[list.length - 1];
    expect(b).toMatchObject({ x: 500, y: 600, w: 400, h: 400 });
    expect(b.nm).toContain('Pilier');
  });

  it('adds, moves and removes an opening', () => {
    usePlanStore.getState().addOpening('door', 0, 100, 830);
    let ops = usePlanStore.getState().geometry.openings;
    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({ kind: 'door', wallIndex: 0, offset: 100, width: 830 });
    const id = ops[0].id;
    usePlanStore.getState().updateOpening(id, { offset: 250 });
    expect(usePlanStore.getState().geometry.openings[0].offset).toBe(250);
    usePlanStore.getState().removeOpening(id);
    expect(usePlanStore.getState().geometry.openings).toHaveLength(0);
  });
});
