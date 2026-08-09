import { create } from 'zustand';
import {
  DEFAULT_BLOCKS,
  DEFAULT_FORM,
  DEFAULT_SEQ,
  DEFAULT_STOCK,
  DEFAULT_STOCK_SEQ,
  readSnapshot,
} from '../domain/form';
import { keepLocked } from '../domain/overrides';
import type { Block, RowOverrides, StockCut, StockEnd } from '../types/engine';
import type { PlanForm } from '../types/form';
import type { Snapshot } from '../types/snapshot';

export interface PlanState {
  form: PlanForm;
  blocks: Block[];
  rowOv: RowOverrides;
  /** Rows validated as laid ("posé"), keyed by trame key. */
  locked: Record<string, boolean>;
  /** Selected phase-handle key, or null. */
  sel: string | null;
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
  addBlock: () => void;
  updateBlock: (id: number, patch: Partial<Block>) => void;
  removeBlock: (id: number) => void;
  /** Add a physical stock off-cut with the next auto code (S01, S02, …). */
  addStock: (patch?: { len?: number; end?: StockEnd }) => void;
  updateStock: (id: number, patch: Partial<Pick<StockCut, 'len' | 'end'>>) => void;
  removeStock: (id: number) => void;
  clearStock: () => void;
  setRowOverride: (key: string, value: number) => void;
  clearOverride: (key: string) => void;
  resetOverrides: () => void;
  /** Toggle a row's "laid" state; locking pins its current first-piece length. */
  toggleLock: (key: string, f: number) => void;
  unlockAll: () => void;
  setSel: (key: string | null) => void;
  applySnapshot: (snapshot: Snapshot) => void;
  setLoading: (v: boolean) => void;
  setSaveStatus: (s: string) => void;
  /** Revert to the previous history entry. No-op when the undo stack is empty. */
  undo: () => void;
  /** Re-apply the last undone entry. No-op when the redo stack is empty. */
  redo: () => void;
  /** Apply an optimizer result as a single undoable step (revert = one undo). */
  applyOptimization: (patch: Partial<PlanForm>) => void;
}

/** The business-state slice tracked by the undo/redo history (same as persisted). */
type Tracked = Pick<PlanState, 'form' | 'blocks' | 'rowOv' | 'locked' | 'seq' | 'stock' | 'stockSeq'>;

/** Changing these inputs must NOT reset manual row overrides. */
const KEEP_OVERRIDES: ReadonlySet<keyof PlanForm> = new Set(['pas', 'lbls']);

/** Cap on remembered history entries; older ones are dropped. */
const HISTORY_LIMIT = 100;
/** Same-tagged changes within this window collapse into one undo step. */
const COALESCE_MS = 500;

/** Capture the tracked slice by reference — updates are immutable, so this is safe & cheap. */
const snapshot = (s: PlanState): Tracked => ({
  form: s.form,
  blocks: s.blocks,
  rowOv: s.rowOv,
  locked: s.locked,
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

export const usePlanStore = create<PlanState>((set) => ({
  form: DEFAULT_FORM,
  blocks: DEFAULT_BLOCKS,
  rowOv: {},
  locked: {},
  sel: null,
  seq: DEFAULT_SEQ,
  stock: DEFAULT_STOCK,
  stockSeq: DEFAULT_STOCK_SEQ,
  loading: true,
  saveStatus: '—',
  past: [],
  future: [],

  setField: (key, value) =>
    set((s) =>
      commit(
        s,
        {
          form: { ...s.form, [key]: value },
          // Keep pinned (locked) overrides; drop the auto-adjusted ones.
          rowOv: KEEP_OVERRIDES.has(key) ? s.rowOv : keepLocked(s.rowOv, s.locked),
        },
        `field:${key}`,
      ),
    ),

  addBlock: () =>
    set((s) =>
      commit(s, {
        blocks: [...s.blocks, { id: s.seq, x: 0, y: 0, w: 1800, h: 600, nm: 'Placard ' + s.seq }],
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

  setRowOverride: (key, value) =>
    set((s) => commit(s, { rowOv: { ...s.rowOv, [key]: value } }, `row:${key}`)),

  clearOverride: (key) =>
    set((s) => {
      const rowOv = { ...s.rowOv };
      delete rowOv[key];
      return commit(s, { rowOv });
    }),

  resetOverrides: () => set((s) => commit(s, { rowOv: keepLocked(s.rowOv, s.locked) })),

  toggleLock: (key, f) =>
    set((s) => {
      const locked = { ...s.locked };
      if (locked[key]) {
        delete locked[key];
        return commit(s, { locked });
      }
      locked[key] = true;
      // Pin the current first-piece length so global changes leave it alone.
      return commit(s, { locked, rowOv: { ...s.rowOv, [key]: f } });
    }),

  unlockAll: () => set((s) => commit(s, { locked: {} })),

  setSel: (key) => set({ sel: key }),

  applySnapshot: (snapshot) =>
    set(() => {
      const { form, blocks, rowOv, locked, seq, stock, stockSeq } = readSnapshot(snapshot);
      // Full replacement (load or import): start history fresh.
      runTag = null;
      return { form, blocks, rowOv, locked, seq, stock, stockSeq, sel: null, past: [], future: [] };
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
        // Same semantics as setField: drop auto-adjusted overrides, keep pinned.
        rowOv: keepLocked(s.rowOv, s.locked),
      }),
    ),
}));
