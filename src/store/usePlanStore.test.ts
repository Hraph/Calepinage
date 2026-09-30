import { beforeEach, describe, expect, it } from 'vitest';
import { usePlanStore } from './usePlanStore';
import { DEFAULT_BLOCKS, DEFAULT_FORM, DEFAULT_SEQ, DEFAULT_STOCK_SEQ } from '../domain/form';
import type { Row } from '../types/engine';
import { interiorAngle, locksSatisfied, signedArea } from '../domain/geometry';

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
    usePlanStore.getState().setField('gap', 12);
    expect(usePlanStore.getState().form.gap).toBe(12);
    expect(usePlanStore.getState().rowOv).toEqual({});
  });

  it('keeps joint overrides for a non-layout field (adjustStep)', () => {
    usePlanStore.setState({ rowOv: { '0:0': ov(640) } });
    usePlanStore.getState().setField('adjustStep', 10);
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
    usePlanStore.getState().setField('gap', 12);
    expect(usePlanStore.getState().past).toHaveLength(1);
    expect(usePlanStore.getState().future).toHaveLength(0);
  });

  it('undo restores the previous state and fills the redo stack', () => {
    usePlanStore.getState().setField('gap', 12);
    usePlanStore.getState().undo();
    expect(usePlanStore.getState().form.gap).toBe(DEFAULT_FORM.gap);
    expect(usePlanStore.getState().past).toHaveLength(0);
    expect(usePlanStore.getState().future).toHaveLength(1);
  });

  it('redo re-applies the undone state', () => {
    usePlanStore.getState().setField('gap', 12);
    usePlanStore.getState().undo();
    usePlanStore.getState().redo();
    expect(usePlanStore.getState().form.gap).toBe(12);
    expect(usePlanStore.getState().future).toHaveLength(0);
  });

  it('coalesces consecutive edits of the same field into one step', () => {
    usePlanStore.getState().setField('gap', 12);
    usePlanStore.getState().setField('gap', 14);
    expect(usePlanStore.getState().past).toHaveLength(1);
    usePlanStore.getState().undo();
    expect(usePlanStore.getState().form.gap).toBe(DEFAULT_FORM.gap);
  });

  it('keeps edits of different fields as separate steps', () => {
    usePlanStore.getState().setField('gap', 12);
    usePlanStore.getState().setField('plankW', 200);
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
    expect(usePlanStore.getState().form.gap).toBe(DEFAULT_FORM.gap);
  });

  it('a new mutation after undo drops the redo stack', () => {
    usePlanStore.getState().setField('gap', 12);
    usePlanStore.getState().undo();
    usePlanStore.getState().setField('plankW', 200);
    expect(usePlanStore.getState().future).toHaveLength(0);
  });

  it('applyOptimization merges the patch in a single history step and reverts via undo', () => {
    usePlanStore.getState().applyOptimization({ seed: 400, gap: 12 });
    expect(usePlanStore.getState().form.seed).toBe(400);
    expect(usePlanStore.getState().form.gap).toBe(12);
    expect(usePlanStore.getState().past).toHaveLength(1);
    usePlanStore.getState().undo();
    expect(usePlanStore.getState().form.seed).toBe(DEFAULT_FORM.seed);
    expect(usePlanStore.getState().form.gap).toBe(DEFAULT_FORM.gap);
  });

  it('applySnapshot resets the history', () => {
    usePlanStore.getState().setField('gap', 12);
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
    s.addStock({ len: 500, end: 'female' });
    const stock = usePlanStore.getState().stock;
    expect(stock.map((c) => c.code)).toEqual(['S01', 'S02']);
    expect(stock[0]).toMatchObject({ len: 800, end: 'male' });
    expect(usePlanStore.getState().stockSeq).toBe(DEFAULT_STOCK_SEQ + 2);
  });

  it('updates and removes a stock entry by id', () => {
    usePlanStore.getState().addStock({ len: 800, end: 'male' });
    const { id } = usePlanStore.getState().stock[0];
    usePlanStore.getState().updateStock(id, { len: 950, end: 'none' });
    expect(usePlanStore.getState().stock[0]).toMatchObject({ len: 950, end: 'none' });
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

  it('sets the starting wall', () => {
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

  it('makeWallHorizontal rotates the whole polygon so the wall is flat, keeping lengths', () => {
    // A tilted quad; wall 0 (id1→id2) runs up-right at ~45°.
    usePlanStore.setState({
      geometry: {
        vertices: [
          { id: 1, x: 0, y: 0 },
          { id: 2, x: 1000, y: 1000 },
          { id: 3, x: 0, y: 2000 },
          { id: 4, x: -1000, y: 1000 },
        ],
        openings: [],
        lay: { angle: 0, ox: 0, oy: 0, startWall: 0 },
      },
    });
    const g0 = usePlanStore.getState().geometry.vertices;
    const wall0 = Math.hypot(g0[1].x - g0[0].x, g0[1].y - g0[0].y);
    usePlanStore.getState().makeWallHorizontal(0);
    const vs = usePlanStore.getState().geometry.vertices;
    expect(vs[0].y).toBe(vs[1].y); // wall 0 is now horizontal
    expect(Math.hypot(vs[1].x - vs[0].x, vs[1].y - vs[0].y)).toBeCloseTo(wall0, 0); // rigid
  });

  it('toggleAngleLock captures the current angle then releases', () => {
    usePlanStore.getState().toggleAngleLock(2);
    expect(usePlanStore.getState().geometry.vertices[1].angleLock).toBe(90);
    usePlanStore.getState().toggleAngleLock(2);
    expect(usePlanStore.getState().geometry.vertices[1].angleLock).toBeNull();
  });

  it('keeps a locked 90° corner while a neighbour is dragged (linkage flexes)', () => {
    usePlanStore.getState().toggleAngleLock(2); // lock corner id2 (3000,0)
    usePlanStore.getState().moveVertex(3, 2500, 2000); // drag its neighbour id3
    const vs = usePlanStore.getState().geometry.vertices;
    // The dragged vertex reaches the cursor; the free corners flex to hold the lock.
    expect(vs[2]).toMatchObject({ id: 3, x: 2500, y: 2000 });
    expect(interiorAngle(vs[0], vs[1], vs[2], signedArea(vs) > 0)).toBeCloseTo(90, 0);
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

  it('moveSelectedBy flexes the linkage so a selected group moves despite a lock', () => {
    usePlanStore.getState().toggleWallLock(1); // lock wall id2→id3 length
    usePlanStore.setState({ selectedVertices: [3, 4] });
    usePlanStore.getState().moveSelectedBy(0, -200); // drag the far wall up
    const vs = usePlanStore.getState().geometry.vertices;
    expect(vs.find((v) => v.id === 3)).toMatchObject({ x: 3000, y: 1800 }); // pinned at target
    expect(vs.find((v) => v.id === 4)).toMatchObject({ x: 0, y: 1800 });
    expect(locksSatisfied(vs)).toBe(true); // the locked wall still holds (id2 flexed)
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

  it('a dragged vertex reaches the cursor while the linkage keeps the locked angle', () => {
    usePlanStore.getState().toggleAngleLock(2); // lock corner id2 (3000,0) at 90°
    usePlanStore.getState().moveVertex(3, 2500, 2000); // drag its neighbour id3
    const vs = usePlanStore.getState().geometry.vertices;
    expect(vs[2]).toMatchObject({ id: 3, x: 2500, y: 2000 }); // pinned at the cursor
    const ang = interiorAngle(vs[0], vs[1], vs[2], signedArea(vs) > 0);
    expect(ang).toBeCloseTo(90, 0); // free corner flexed to hold the lock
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

  it('applies a new wall length while a locked end angle is preserved', () => {
    usePlanStore.getState().toggleAngleLock(2); // lock the wall's end corner id2
    usePlanStore.getState().setWallLength(0, 2000); // wall 1→2, end angle locked
    expect(usePlanStore.getState().planError).toBeNull();
    const vs = usePlanStore.getState().geometry.vertices;
    const a = vs.find((v) => v.id === 1)!;
    const b = vs.find((v) => v.id === 2)!;
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(2000, 0); // new length applied
    const i = vs.findIndex((v) => v.id === 2);
    const nn = vs.length;
    const ang = interiorAngle(vs[(i - 1 + nn) % nn], vs[i], vs[(i + 1) % nn], signedArea(vs) > 0);
    expect(ang).toBeCloseTo(90, 0); // locked corner preserved
  });

  it('flexes a wall length when both endpoints are angle-locked (linkage)', () => {
    usePlanStore.getState().toggleAngleLock(1); // lock the wall's start corner id1
    usePlanStore.getState().toggleAngleLock(2); // and its end corner id2
    usePlanStore.getState().setWallLength(0, 2000); // free corners absorb the change
    expect(usePlanStore.getState().planError).toBeNull();
    const vs = usePlanStore.getState().geometry.vertices;
    const a = vs.find((v) => v.id === 1)!;
    const b = vs.find((v) => v.id === 2)!;
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(2000, 0); // new length applied
    const ccw = signedArea(vs) > 0;
    const at = (id: number): number => {
      const i = vs.findIndex((v) => v.id === id);
      const nn = vs.length;
      return interiorAngle(vs[(i - 1 + nn) % nn], vs[i], vs[(i + 1) % nn], ccw);
    };
    expect(at(1)).toBeCloseTo(90, 0);
    expect(at(2)).toBeCloseTo(90, 0);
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

  it('lengthens a free wall while other locks are held (linkage flex)', () => {
    usePlanStore.getState().toggleWallLock(1); // lock wall id2→id3 length
    usePlanStore.getState().toggleAngleLock(3); // lock corner id3 at 90°
    usePlanStore.getState().setWallLength(0, 3500); // stretch the free starting wall id1→id2
    expect(usePlanStore.getState().planError).toBeNull();
    const vs = usePlanStore.getState().geometry.vertices;
    expect(locksSatisfied(vs)).toBe(true); // the locked wall + angle still hold
    const a = vs.find((v) => v.id === 1)!;
    const b = vs.find((v) => v.id === 2)!;
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(3500, 0); // new length applied
  });

  it('editing a length-locked wall updates the lock in place', () => {
    usePlanStore.getState().toggleWallLock(0); // lock wall id1→id2 at 3000
    usePlanStore.getState().setWallLength(0, 2000); // edit the locked length directly
    expect(usePlanStore.getState().planError).toBeNull();
    const vs = usePlanStore.getState().geometry.vertices;
    expect(vs[0].lenLock).toBe(2000); // lock followed the new value
    const a = vs.find((v) => v.id === 1)!;
    const b = vs.find((v) => v.id === 2)!;
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(2000, 0);
  });

  it('editing a locked angle updates the lock in place', () => {
    usePlanStore.getState().toggleAngleLock(2); // lock corner id2 at 90°
    usePlanStore.getState().setVertexAngle(2, 100); // edit the locked angle directly
    expect(usePlanStore.getState().planError).toBeNull();
    const vs = usePlanStore.getState().geometry.vertices;
    expect(vs[1].angleLock).toBe(100); // lock followed the new value
    expect(interiorAngle(vs[0], vs[1], vs[2], signedArea(vs) > 0)).toBeCloseTo(100, 0);
  });

  it('releases a split wall length lock when a vertex is inserted on it', () => {
    usePlanStore.getState().toggleWallLock(0); // lock wall id1→id2
    usePlanStore.getState().insertVertex(0, 1500, 0); // add a point on that wall
    const vs = usePlanStore.getState().geometry.vertices;
    expect(vs).toHaveLength(5);
    expect(vs[0].lenLock).toBeNull(); // stale lock released, not enforcing a wrong length
  });

  it('releases stale locks around a removed vertex', () => {
    usePlanStore.getState().toggleWallLock(0); // lenLock on id1 (edge id1→id2)
    usePlanStore.getState().toggleAngleLock(3); // angleLock on id3 (neighbour of id2)
    usePlanStore.getState().removeVertex(2); // remove id2: merges id1→id3
    const vs = usePlanStore.getState().geometry.vertices;
    expect(vs).toHaveLength(3);
    expect(vs.find((v) => v.id === 1)!.lenLock).toBeNull(); // predecessor's edge extended
    expect(vs.find((v) => v.id === 3)!.angleLock).toBeNull(); // neighbour's corner changed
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

describe('usePlanStore — obstacles & openings', () => {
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

  it('addBlock places a named obstacle at a position', () => {
    usePlanStore.getState().addBlock({ x: 500, y: 600, w: 400, h: 400 });
    const list = usePlanStore.getState().blocks;
    const b = list[list.length - 1];
    expect(b).toMatchObject({ x: 500, y: 600, w: 400, h: 400 });
    expect(b.nm).toContain('Obstacle');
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

describe('usePlanStore — room behind a door', () => {
  beforeEach(() => {
    reset();
    usePlanStore.setState({
      geometry: {
        vertices: [
          { id: 1, x: 0, y: 0 },
          { id: 2, x: 3350, y: 0 },
          { id: 3, x: 3350, y: 3530 },
          { id: 4, x: 0, y: 3530 },
        ],
        openings: [{ id: 1, kind: 'door', wallIndex: 2, offset: 2000, width: 830 }],
        lay: { angle: 0, ox: 0, oy: 0, startWall: 0 },
      },
      rowOv: { 'R01:0': [{ len: 500, touched: true }] },
      selOpening: 1,
    });
  });

  it('extends the polygon through the door as one undoable step', () => {
    const before = usePlanStore.getState().geometry;
    usePlanStore.getState().addRoomThroughOpening(1);
    const s = usePlanStore.getState();
    expect(s.geometry.vertices).toHaveLength(12);
    expect(s.geometry.openings).toEqual([]);
    expect(s.selOpening).toBeNull();
    expect(s.rowOv).toEqual({});
    s.undo();
    expect(usePlanStore.getState().geometry).toEqual(before);
  });

  it.each([
    ['far wall', 6, 3900],
    ['depth', 5, 3460],
  ])('keeps the new room square when its %s length is edited', (_n, wall, len) => {
    usePlanStore.getState().addRoomThroughOpening(1);
    usePlanStore.getState().setWallLength(wall, len);
    const vs = usePlanStore.getState().geometry.vertices;
    const a = vs[wall];
    const b = vs[wall + 1];
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(len, -1);
    expect(locksSatisfied(vs)).toBe(true);
    const ccw = signedArea(vs) > 0;
    for (let j = 3; j <= 10; j++) {
      const deg = interiorAngle(vs[j - 1], vs[j], vs[(j + 1) % vs.length], ccw);
      expect(Math.abs(deg - 90) < 1.5 || Math.abs(deg - 270) < 1.5).toBe(true);
    }
    // The first room is untouched.
    expect(vs.slice(0, 3).map((v) => [v.x, v.y])).toEqual([
      [0, 0],
      [3350, 0],
      [3350, 3530],
    ]);
  });
});

describe('usePlanStore — drawn outline', () => {
  beforeEach(reset);

  it('replaces the room with the drawn outline as one undoable step', () => {
    const before = usePlanStore.getState().geometry;
    const vertices = [
      { id: 1, x: 0, y: 0, angleLock: 90, lenLock: 2000 },
      { id: 2, x: 2000, y: 0, angleLock: 90, lenLock: 3000 },
      { id: 3, x: 2000, y: 3000, angleLock: 90, lenLock: null },
      { id: 4, x: 0, y: 3000, angleLock: 90, lenLock: null },
    ];
    usePlanStore.setState({ rowOv: { 'R01:0': [{ len: 500, touched: true }] } });
    usePlanStore.getState().setOutline(vertices);
    const s = usePlanStore.getState();
    expect(s.geometry.vertices).toEqual(vertices);
    expect(s.geometry.openings).toEqual([]);
    expect(s.geometry.lay.startWall).toBe(0);
    expect(s.rowOv).toEqual({});
    s.undo();
    expect(usePlanStore.getState().geometry).toEqual(before);
  });

  it('ignores an outline under 3 points', () => {
    const before = usePlanStore.getState().geometry;
    usePlanStore.getState().setOutline([{ id: 1, x: 0, y: 0 }]);
    expect(usePlanStore.getState().geometry).toBe(before);
  });
});

describe('usePlanStore — starting corner', () => {
  beforeEach(reset);

  it('setStartWall records the wall and the corner the pose starts from', () => {
    usePlanStore.getState().setStartWall(1, true);
    expect(usePlanStore.getState().geometry.lay).toMatchObject({ startWall: 1, startFromEnd: true });
    usePlanStore.getState().setStartWall(1);
    expect(usePlanStore.getState().geometry.lay.startFromEnd).toBe(false);
  });
});
