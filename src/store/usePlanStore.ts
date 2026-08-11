import { create } from 'zustand';
import { constrainDrag, interiorAngle, locksSatisfied, signedArea, solveConstraints } from '../domain/geometry';
import {
  DEFAULT_BLOCKS,
  DEFAULT_FORM,
  DEFAULT_GEOMETRY,
  DEFAULT_SEQ,
  DEFAULT_STOCK,
  DEFAULT_STOCK_SEQ,
  readSnapshot,
  rectGeometry,
  type StoredGeometry,
} from '../domain/form';
import { materialize, resetPiece as resetPieceOv, setPiece as setPieceOv } from '../domain/ivOverride';
import type { Block, Row, RowOverrides, StockCut, StockEnd } from '../types/engine';
import type { PlanForm } from '../types/form';
import type { Opening, OpeningKind } from '../types/geometry';
import type { Snapshot } from '../types/snapshot';

/** Active tool in the plan editor. */
export type PlanTool = 'select' | 'walls' | 'start' | 'pillar' | 'door' | 'window' | 'move' | 'measure';
/** Which surface the canvas shows. */
export type PlanMode = 'plan' | 'calepinage';

export interface PlanState {
  form: PlanForm;
  blocks: Block[];
  /** Free-form room shape (polygon, openings, laying frame). */
  geometry: StoredGeometry;
  rowOv: RowOverrides;
  /** Frozen geometry of laid ("posé") rows, keyed by row name (e.g. "R08"). */
  laid: Record<string, Row>;
  /**
   * Rows validated as already laid by hand but stock-neutral (e.g. "R03"):
   * their planks count as fresh, but they neither consume nor produce reuse
   * off-cuts (chutes / Sxx). Mutually exclusive with `laid` for a given name.
   */
  validated: string[];
  /** Selected row name, or null. */
  sel: string | null;
  /** Canvas mode: edit the plan (walls) or view the calepinage (planks). */
  mode: PlanMode;
  /** Active plan-editor tool. */
  tool: PlanTool;
  /** Background grid shown. */
  grid: boolean;
  /** Snap to grid / vertices while editing. */
  magnet: boolean;
  /** Grid step (mm). */
  gridStep: number;
  /** Show row index labels on the plan. */
  rowNums: boolean;
  /** Multi-point selection active (pick several vertices to move together). */
  multi: boolean;
  /** Ids of the vertices currently selected in multi-point mode. */
  selectedVertices: number[];
  /** Transient error shown when an edit would break a locked angle. */
  planError: string | null;
  /** Next block id. */
  seq: number;
  /** Physical off-cuts the user owns, reused first in unlocked rows. */
  stock: StockCut[];
  /** Next stock code counter (monotone, for stable codes). */
  stockSeq: number;
  /** True while restoring from storage (suppresses auto-save). */
  loading: boolean;
  /** Human label of the last save/restore event. */
  saveStatus: string;
  /** Undo stack: past business-state slices (most recent last). */
  past: Tracked[];
  /** Redo stack: undone slices (most recent last). */
  future: Tracked[];

  setField: <K extends keyof PlanForm>(key: K, value: PlanForm[K]) => void;
  addBlock: (patch?: Partial<Block>) => void;
  updateBlock: (id: number, patch: Partial<Block>) => void;
  removeBlock: (id: number) => void;
  /** Add a physical stock off-cut with the next auto code (S01, S02, …). */
  addStock: (patch?: { len?: number; end?: StockEnd }) => void;
  updateStock: (id: number, patch: Partial<Pick<StockCut, 'len' | 'end'>>) => void;
  removeStock: (id: number) => void;
  clearStock: () => void;
  /**
   * Set plank `index` of interval `ivKey` to `len` (mm), materialising the
   * interval from `baselineLens` on first touch. An untouched sibling reflows to
   * keep filling; a shortfall shows as a red void, an excess overflows the wall.
   */
  setPieceLength: (
    ivKey: string,
    index: number,
    len: number,
    baselineLens: number[],
    total: number,
    min: number,
  ) => void;
  /** Return plank `index` of `ivKey` to auto (untouched); drop the override when all-auto. */
  resetPiece: (ivKey: string, index: number, baselineLens: number[], total: number, min: number) => void;
  /** Drop a whole interval's override, back to the computed trame. */
  resetInterval: (ivKey: string) => void;
  resetOverrides: () => void;
  /** Toggle a row's "laid" state, freezing (or releasing) its full geometry. */
  toggleLock: (row: Row) => void;
  /** Toggle a row's stock-neutral "validated" state (posé à la main, hors stock). */
  toggleValidated: (name: string) => void;
  unlockAll: () => void;
  setSel: (name: string | null) => void;
  applySnapshot: (snapshot: Snapshot) => void;
  setLoading: (v: boolean) => void;
  setSaveStatus: (s: string) => void;
  /** Revert to the previous history entry. No-op when the undo stack is empty. */
  undo: () => void;
  /** Re-apply the last undone entry. No-op when the redo stack is empty. */
  redo: () => void;
  /** Apply an optimizer result as a single undoable step (revert = one undo). */
  applyOptimization: (patch: Partial<PlanForm>) => void;

  // ── Plan editor (geometry + UI) ──────────────────────────────────────────
  setMode: (mode: PlanMode) => void;
  setTool: (tool: PlanTool) => void;
  toggleGrid: () => void;
  toggleMagnet: () => void;
  setGridStep: (step: number) => void;
  setRowNums: (v: boolean) => void;
  /** Move a polygon vertex (coalesced per vertex while dragging). */
  moveVertex: (id: number, x: number, y: number) => void;
  /** Insert a vertex after wall `wallIndex` (edge vertices[wallIndex] → next). */
  insertVertex: (wallIndex: number, x: number, y: number) => void;
  /** Remove a vertex (no-op below 3 vertices). */
  removeVertex: (id: number) => void;
  /** Choose the départ wall (edge index) the first row starts against. */
  setStartWall: (wallIndex: number) => void;
  /** Add a door/window on a wall (visual only — no effect on the layout). */
  addOpening: (kind: OpeningKind, wallIndex: number, offset: number, width: number) => void;
  updateOpening: (id: number, patch: Partial<Opening>) => void;
  removeOpening: (id: number) => void;
  /** Set a wall's length by moving its end vertex along the wall direction. */
  setWallLength: (wallIndex: number, len: number) => void;
  /** Rotate the whole polygon rigidly so `wallIndex` becomes horizontal. */
  makeWallHorizontal: (wallIndex: number) => void;
  /** Impose an interior angle at a vertex (reprojects the next vertex) and lock it. */
  setVertexAngle: (id: number, deg: number) => void;
  /** Toggle a vertex's angle lock (captures the current angle when locking). */
  toggleAngleLock: (id: number) => void;
  /** Toggle a wall's length lock (captures the current length when locking). */
  toggleWallLock: (wallIndex: number) => void;
  /** Toggle multi-point mode (turns on → select mode, empty selection). */
  toggleMulti: () => void;
  /** Add/remove a vertex from the multi-point selection. */
  toggleVertexSelection: (id: number) => void;
  /** Select a single vertex (replaces the current selection). */
  selectVertex: (id: number) => void;
  /** Clear the multi-point selection. */
  clearSelection: () => void;
  /** Remove the selected vertices (keeps at least 3). */
  deleteSelected: () => void;
  /** Translate the selected vertices (or all when none selected) by (dx, dy). */
  moveSelectedBy: (dx: number, dy: number) => void;
  /** Reset the room to a rectangle of the current form size ("Tout effacer"). */
  clearAll: () => void;
}

/** The business-state slice tracked by the undo/redo history (same as persisted). */
type Tracked = Pick<
  PlanState,
  'form' | 'blocks' | 'geometry' | 'rowOv' | 'laid' | 'validated' | 'seq' | 'stock' | 'stockSeq'
>;

/** Changing these inputs must NOT reset manual row overrides. */
const KEEP_OVERRIDES: ReadonlySet<keyof PlanForm> = new Set(['pas', 'lbls']);

/** Same room outline (vertex-by-vertex)? Used to detect an untouched auto-rectangle. */
const sameGeometry = (a: StoredGeometry, b: StoredGeometry): boolean =>
  a.vertices.length === b.vertices.length &&
  a.vertices.every((v, i) => v.x === b.vertices[i].x && v.y === b.vertices[i].y);

/** Cap on remembered history entries; older ones are dropped. */
const HISTORY_LIMIT = 100;
/** Same-tagged changes within this window collapse into one undo step. */
const COALESCE_MS = 500;

/** Capture the tracked slice by reference — updates are immutable, so this is safe & cheap. */
const snapshot = (s: PlanState): Tracked => ({
  form: s.form,
  blocks: s.blocks,
  geometry: s.geometry,
  rowOv: s.rowOv,
  laid: s.laid,
  validated: s.validated,
  seq: s.seq,
  stock: s.stock,
  stockSeq: s.stockSeq,
});

// Gesture coalescing: consecutive commits sharing a tag within COALESCE_MS
// (e.g. dragging a handle, typing in a field) count as a single undo step.
let runTag: string | null = null;
let runTime = 0;

/**
 * Wrap a mutating update so it also records history. When `tag` matches the
 * previous commit's tag within COALESCE_MS, the pre-gesture entry already on
 * `past` is kept (no new step). Any commit clears the redo stack.
 */
const commit = (s: PlanState, partial: Partial<PlanState>, tag?: string): Partial<PlanState> => {
  const now = Date.now();
  // Never coalesce into a non-existent baseline: an empty stack must push first.
  const sameRun = tag != null && tag === runTag && now - runTime < COALESCE_MS && s.past.length > 0;
  runTag = tag ?? null;
  runTime = now;
  return {
    ...partial,
    past: sameRun ? s.past : [...s.past, snapshot(s)].slice(-HISTORY_LIMIT),
    future: [],
  };
};

/**
 * Release locks made stale by removing `removedIds`: a surviving vertex whose
 * next neighbour is removed had its edge extended (its `lenLock` no longer
 * matches), and one whose prev/next neighbour is removed had its corner geometry
 * changed (its `angleLock` no longer matches). Returns the survivors.
 */
const releaseAdjacentLocks = (
  vertices: PlanState['geometry']['vertices'],
  removedIds: ReadonlySet<number>,
): PlanState['geometry']['vertices'] => {
  const n = vertices.length;
  return vertices
    .map((v, i) => {
      if (removedIds.has(v.id)) return v;
      const nextGone = removedIds.has(vertices[(i + 1) % n].id);
      const prevGone = removedIds.has(vertices[(i - 1 + n) % n].id);
      let nv = v;
      if (nextGone && v.lenLock != null) nv = { ...nv, lenLock: null };
      if ((nextGone || prevGone) && v.angleLock != null) nv = { ...nv, angleLock: null };
      return nv;
    })
    .filter((v) => !removedIds.has(v.id));
};

/** Commit a validated vertex set; reject (error or silent) if a lock is broken. */
const commitVerts = (
  s: PlanState,
  vertices: PlanState['geometry']['vertices'],
  tag: string | undefined,
  reportError: boolean,
): Partial<PlanState> => {
  if (!locksSatisfied(vertices)) {
    return reportError ? { planError: 'Verrou actif : modification impossible.' } : {};
  }
  return {
    ...commit(s, { geometry: { ...s.geometry, vertices }, rowOv: {} }, tag),
    planError: null,
  };
};

export const usePlanStore = create<PlanState>((set) => ({
  form: DEFAULT_FORM,
  blocks: DEFAULT_BLOCKS,
  geometry: DEFAULT_GEOMETRY,
  rowOv: {},
  laid: {},
  validated: [],
  sel: null,
  mode: 'calepinage',
  tool: 'select',
  grid: true,
  magnet: true,
  gridStep: 50,
  rowNums: false,
  multi: false,
  selectedVertices: [],
  planError: null,
  seq: DEFAULT_SEQ,
  stock: DEFAULT_STOCK,
  stockSeq: DEFAULT_STOCK_SEQ,
  loading: true,
  saveStatus: '—',
  past: [],
  future: [],

  setField: (key, value) =>
    set((s) => {
      const form = { ...s.form, [key]: value };
      const patch: Partial<PlanState> = {
        form,
        // Joint overrides only concern still-open rows; a layout-changing field
        // re-flows them. Laid rows are frozen separately (`laid`), untouched.
        rowOv: KEEP_OVERRIDES.has(key) ? s.rowOv : {},
      };
      // The numeric room-size fields re-shape the auto-rectangle — but only when
      // the polygon still IS that auto-rectangle. Once the user has hand-edited
      // the shape in the plan editor, lar/pro leave the geometry untouched (never
      // clobber a custom polygon).
      if (key === 'lar' || key === 'pro') {
        if (sameGeometry(s.geometry, rectGeometry(s.form.lar, s.form.pro))) {
          patch.geometry = rectGeometry(form.lar, form.pro);
        }
      }
      return commit(s, patch, `field:${key}`);
    }),

  addBlock: (patch) =>
    set((s) =>
      commit(s, {
        blocks: [
          ...s.blocks,
          { id: s.seq, x: 0, y: 0, w: 800, h: 800, nm: 'Pilier ' + s.seq, ...patch },
        ],
        seq: s.seq + 1,
      }),
    ),

  updateBlock: (id, patch) =>
    set((s) =>
      commit(
        s,
        { blocks: s.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)) },
        `block:${id}`,
      ),
    ),

  removeBlock: (id) => set((s) => commit(s, { blocks: s.blocks.filter((b) => b.id !== id) })),

  addStock: (patch) =>
    set((s) =>
      commit(s, {
        stock: [
          ...s.stock,
          {
            id: s.stockSeq,
            code: 'S' + String(s.stockSeq).padStart(2, '0'),
            len: patch?.len ?? 800,
            end: patch?.end ?? 'male',
          },
        ],
        stockSeq: s.stockSeq + 1,
      }),
    ),

  updateStock: (id, patch) =>
    set((s) =>
      commit(
        s,
        { stock: s.stock.map((c) => (c.id === id ? { ...c, ...patch } : c)) },
        `stock:${id}`,
      ),
    ),

  removeStock: (id) => set((s) => commit(s, { stock: s.stock.filter((c) => c.id !== id) })),

  clearStock: () => set((s) => commit(s, { stock: [] })),

  setPieceLength: (ivKey, index, len, baselineLens, total, min) =>
    set((s) => {
      const cur = s.rowOv[ivKey] ?? materialize(baselineLens);
      const next = setPieceOv(cur, index, len, total, min);
      // Tag per piece so typing/dragging one plank coalesces into a single undo.
      return commit(s, { rowOv: { ...s.rowOv, [ivKey]: next } }, `iv:${ivKey}:${index}`);
    }),

  resetPiece: (ivKey, index, baselineLens, total, min) =>
    set((s) => {
      const cur = s.rowOv[ivKey] ?? materialize(baselineLens);
      const next = resetPieceOv(cur, index, total, min);
      const rowOv = { ...s.rowOv };
      if (next.every((p) => !p.touched)) delete rowOv[ivKey];
      else rowOv[ivKey] = next;
      return commit(s, { rowOv });
    }),

  resetInterval: (ivKey) =>
    set((s) => {
      const rowOv = { ...s.rowOv };
      delete rowOv[ivKey];
      return commit(s, { rowOv });
    }),

  resetOverrides: () => set((s) => commit(s, { rowOv: {} })),

  toggleLock: (row) =>
    set((s) => {
      const laid = { ...s.laid };
      if (laid[row.name]) delete laid[row.name];
      // Freeze the full computed geometry so nothing can resize a laid row.
      else laid[row.name] = structuredClone(row);
      // A row is never both laid and validated: freezing clears its neutral flag.
      const validated = s.validated.filter((n) => n !== row.name);
      return commit(s, { laid, validated });
    }),

  toggleValidated: (name) =>
    set((s) => {
      const has = s.validated.includes(name);
      const validated = has ? s.validated.filter((n) => n !== name) : [...s.validated, name];
      // Mutually exclusive with `laid`: validating a row releases its frozen geometry.
      const laid = { ...s.laid };
      if (!has && laid[name]) delete laid[name];
      return commit(s, { validated, laid }, 'validated');
    }),

  unlockAll: () => set((s) => commit(s, { laid: {}, validated: [] })),

  setSel: (key) => set({ sel: key }),

  applySnapshot: (snapshot) =>
    set(() => {
      const { form, blocks, geometry, rowOv, laid, validated, seq, stock, stockSeq } = readSnapshot(snapshot);
      // Full replacement (load or import): start history fresh.
      runTag = null;
      return {
        form,
        blocks,
        geometry,
        rowOv,
        laid,
        validated,
        seq,
        stock,
        stockSeq,
        sel: null,
        past: [],
        future: [],
      };
    }),

  setLoading: (v) => set({ loading: v }),
  setSaveStatus: (s) => set({ saveStatus: s }),

  undo: () =>
    set((s) => {
      const prev = s.past[s.past.length - 1];
      if (!prev) return {};
      runTag = null;
      return { ...prev, past: s.past.slice(0, -1), future: [...s.future, snapshot(s)], sel: null };
    }),

  redo: () =>
    set((s) => {
      const next = s.future[s.future.length - 1];
      if (!next) return {};
      runTag = null;
      return { ...next, future: s.future.slice(0, -1), past: [...s.past, snapshot(s)], sel: null };
    }),

  applyOptimization: (patch) =>
    set((s) =>
      commit(s, {
        form: { ...s.form, ...patch },
        // Same semantics as setField: the motif re-flows the still-open rows.
        rowOv: {},
      }),
    ),

  // ── Plan editor (geometry + UI) ────────────────────────────────────────────
  setMode: (mode) => set({ mode }),
  setTool: (tool) => set({ tool }),
  toggleGrid: () => set((s) => ({ grid: !s.grid })),
  toggleMagnet: () => set((s) => ({ magnet: !s.magnet })),
  setGridStep: (gridStep) => set({ gridStep }),
  setRowNums: (rowNums) => set({ rowNums }),

  moveVertex: (id, x, y) =>
    set((s) => {
      const vs = s.geometry.vertices;
      let vertices: typeof vs;
      if (vs.some((v) => v.angleLock != null || v.lenLock != null)) {
        // Locks present: solve the whole linkage. The dragged vertex is pinned;
        // free corners flex to keep every lock. Always accept a drag frame, but
        // never persist one that broke a lock (keep the last valid pose instead).
        const r = solveConstraints(vs, [{ kind: 'pin', id, x, y }], { iterations: 16 });
        if (!r.ok && !locksSatisfied(r.vertices)) return {};
        vertices = r.vertices;
      } else {
        // No-lock fast path: only the dragged vertex moves (pixel-identical).
        const p = constrainDrag(vs, id, x, y);
        vertices = vs.map((v) => (v.id === id ? { ...v, x: p.x, y: p.y } : v));
      }
      return {
        ...commit(s, { geometry: { ...s.geometry, vertices }, rowOv: {} }, `vertex:${id}`),
        planError: null,
      };
    }),

  insertVertex: (wallIndex, x, y) =>
    set((s) => {
      const vs = s.geometry.vertices;
      const id = vs.reduce((m, v) => Math.max(m, v.id), 0) + 1;
      // Splitting a length-locked wall makes its lock stale (it now spans only the
      // first sub-edge) → release it so the solver doesn't enforce a wrong length.
      const split = wallIndex % vs.length;
      const base = vs.map((v, i) => (i === split && v.lenLock != null ? { ...v, lenLock: null } : v));
      const vertices = [...base.slice(0, wallIndex + 1), { id, x, y }, ...base.slice(wallIndex + 1)];
      return commit(s, { geometry: { ...s.geometry, vertices }, rowOv: {} });
    }),

  removeVertex: (id) =>
    set((s) => {
      if (s.geometry.vertices.length <= 3) return {};
      const vertices = releaseAdjacentLocks(s.geometry.vertices, new Set([id]));
      return commit(s, { geometry: { ...s.geometry, vertices }, rowOv: {} });
    }),

  setStartWall: (wallIndex) =>
    set((s) =>
      commit(s, {
        geometry: { ...s.geometry, lay: { ...s.geometry.lay, startWall: wallIndex } },
        rowOv: {},
      }),
    ),

  // Openings are visual only → they never reset the trame (`rowOv`).
  addOpening: (kind, wallIndex, offset, width) =>
    set((s) => {
      const id = s.geometry.openings.reduce((m, o) => Math.max(m, o.id), 0) + 1;
      return commit(s, {
        geometry: { ...s.geometry, openings: [...s.geometry.openings, { id, kind, wallIndex, offset, width }] },
      });
    }),
  updateOpening: (id, patch) =>
    set((s) =>
      commit(
        s,
        { geometry: { ...s.geometry, openings: s.geometry.openings.map((o) => (o.id === id ? { ...o, ...patch } : o)) } },
        `opening:${id}`,
      ),
    ),
  removeOpening: (id) =>
    set((s) =>
      commit(s, { geometry: { ...s.geometry, openings: s.geometry.openings.filter((o) => o.id !== id) } }),
    ),

  setWallLength: (wallIndex, len) =>
    set((s) => {
      const vs = s.geometry.vertices;
      const idx = wallIndex % vs.length;
      const fromId = vs[idx].id;
      // Editing a wall's own locked length updates the lock in place (no need to
      // unlock → change → relock); the other locks still constrain the linkage.
      const base = vs.map((v, i) => (i === idx && v.lenLock != null ? { ...v, lenLock: len } : v));
      // Anchor the wall's start and drive its length; the linkage flexes the free
      // corners to keep the other locks. Over-constrained → commitVerts rejects.
      const { vertices } = solveConstraints(base, [{ kind: 'length', fromId, len }], { iterations: 64 });
      return commitVerts(s, vertices, `wall:${wallIndex}`, true);
    }),

  makeWallHorizontal: (wallIndex) =>
    set((s) => {
      const vs = s.geometry.vertices;
      const nn = vs.length;
      const a = vs[wallIndex % nn];
      const b = vs[(wallIndex + 1) % nn];
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      // Smallest rotation that lays the wall's line flat (either direction).
      let rot = Math.atan2(Math.sin(-ang), Math.cos(-ang));
      if (rot > Math.PI / 2) rot -= Math.PI;
      else if (rot < -Math.PI / 2) rot += Math.PI;
      if (Math.abs(rot) < 1e-9) return {}; // already horizontal
      const cos = Math.cos(rot);
      const sin = Math.sin(rot);
      // Rigid rotation about the wall's start → every length and angle (and lock)
      // is preserved; only the room's orientation changes.
      const vertices = vs.map((v) => {
        const dx = v.x - a.x;
        const dy = v.y - a.y;
        return { ...v, x: Math.round(a.x + dx * cos - dy * sin), y: Math.round(a.y + dx * sin + dy * cos) };
      });
      return commit(s, { geometry: { ...s.geometry, vertices }, rowOv: {} }, `horiz:${wallIndex}`);
    }),

  setVertexAngle: (id, deg) =>
    set((s) => {
      const vs = s.geometry.vertices;
      if (vs.findIndex((v) => v.id === id) < 0) return {};
      // Lock the value, then let the solver swing the arms (and flex the free
      // corners) to realise it while keeping every other lock.
      const locked = vs.map((v) => (v.id === id ? { ...v, angleLock: deg } : v));
      const { vertices } = solveConstraints(locked, [{ kind: 'angle', id, deg }], { iterations: 64 });
      return commitVerts(s, vertices, `angle:${id}`, true);
    }),

  toggleAngleLock: (id) =>
    set((s) => {
      const vs = s.geometry.vertices;
      const idx = vs.findIndex((v) => v.id === id);
      if (idx < 0) return {};
      const nn = vs.length;
      const ccw = signedArea(vs) > 0;
      const angleLock =
        vs[idx].angleLock != null
          ? null
          : Math.round(interiorAngle(vs[(idx - 1 + nn) % nn], vs[idx], vs[(idx + 1) % nn], ccw) * 10) / 10;
      const vertices = vs.map((v) => (v.id === id ? { ...v, angleLock } : v));
      return { ...commit(s, { geometry: { ...s.geometry, vertices } }), planError: null };
    }),

  toggleWallLock: (wallIndex) =>
    set((s) => {
      const vs = s.geometry.vertices;
      const nn = vs.length;
      const aIdx = wallIndex % nn;
      const a = vs[aIdx];
      const b = vs[(wallIndex + 1) % nn];
      const lenLock = a.lenLock != null ? null : Math.round(Math.hypot(b.x - a.x, b.y - a.y));
      const vertices = vs.map((v, i) => (i === aIdx ? { ...v, lenLock } : v));
      return { ...commit(s, { geometry: { ...s.geometry, vertices } }), planError: null };
    }),

  // ── Multi-point selection ──────────────────────────────────────────────────
  toggleMulti: () =>
    set((s) =>
      s.multi
        ? { multi: false, selectedVertices: [] }
        : { multi: true, tool: 'select', selectedVertices: [] },
    ),

  toggleVertexSelection: (id) =>
    set((s) => ({
      selectedVertices: s.selectedVertices.includes(id)
        ? s.selectedVertices.filter((x) => x !== id)
        : [...s.selectedVertices, id],
    })),

  selectVertex: (id) => set({ selectedVertices: [id] }),

  clearSelection: () => set({ selectedVertices: [] }),

  deleteSelected: () =>
    set((s) => {
      if (!s.selectedVertices.length) return {};
      const keep = releaseAdjacentLocks(s.geometry.vertices, new Set(s.selectedVertices));
      if (keep.length < 3) return {};
      return {
        ...commit(s, { geometry: { ...s.geometry, vertices: keep }, rowOv: {} }),
        selectedVertices: [],
      };
    }),

  moveSelectedBy: (dx, dy) =>
    set((s) => {
      const sel = s.selectedVertices;
      const vs = s.geometry.vertices;
      const all = sel.length === 0;
      const hasLocks = vs.some((v) => v.angleLock != null || v.lenLock != null);
      // Whole-polygon move (rigid — locks trivially preserved) or a lock-free
      // subset → plain translation. A subset that breaks a lock is silent-rejected.
      if (all || !hasLocks) {
        const vertices = vs.map((v) =>
          all || sel.includes(v.id) ? { ...v, x: Math.round(v.x + dx), y: Math.round(v.y + dy) } : v,
        );
        return commitVerts(s, vertices, 'group', false);
      }
      // Locked subset: pin the selected vertices at their translated positions and
      // let the free corners flex to keep every lock (same linkage as moveVertex).
      const drivers = sel
        .map((id) => vs.find((v) => v.id === id))
        .filter((v): v is (typeof vs)[number] => v != null)
        .map((v) => ({ kind: 'pin' as const, id: v.id, x: Math.round(v.x + dx), y: Math.round(v.y + dy) }));
      const { vertices, ok } = solveConstraints(vs, drivers, { iterations: 16 });
      if (!ok && !locksSatisfied(vertices)) return {};
      return { ...commit(s, { geometry: { ...s.geometry, vertices }, rowOv: {} }, 'group'), planError: null };
    }),

  clearAll: () =>
    set((s) => ({
      ...commit(s, { geometry: rectGeometry(s.form.lar, s.form.pro), rowOv: {} }),
      selectedVertices: [],
      multi: false,
    })),
}));
