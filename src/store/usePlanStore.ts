import { create } from 'zustand';
import { DEFAULT_BLOCKS, DEFAULT_FORM, DEFAULT_SEQ, readSnapshot } from '../domain/form';
import type { Block, RowOverrides } from '../types/engine';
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
  /** True while restoring from storage (suppresses auto-save). */
  loading: boolean;
  /** Human label of the last save/restore event. */
  saveStatus: string;

  setField: <K extends keyof PlanForm>(key: K, value: PlanForm[K]) => void;
  addBlock: () => void;
  updateBlock: (id: number, patch: Partial<Block>) => void;
  removeBlock: (id: number) => void;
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
}

/** Changing these inputs must NOT reset manual row overrides. */
const KEEP_OVERRIDES: ReadonlySet<keyof PlanForm> = new Set(['pas', 'lbls']);

/** Keep only the overrides whose row is locked (pinned) — drop the rest. */
const keepLocked = (rowOv: RowOverrides, locked: Record<string, boolean>): RowOverrides => {
  const out: RowOverrides = {};
  for (const key of Object.keys(rowOv)) if (locked[key]) out[key] = rowOv[key];
  return out;
};

export const usePlanStore = create<PlanState>((set) => ({
  form: DEFAULT_FORM,
  blocks: DEFAULT_BLOCKS,
  rowOv: {},
  locked: {},
  sel: null,
  seq: DEFAULT_SEQ,
  loading: true,
  saveStatus: '—',

  setField: (key, value) =>
    set((s) => ({
      form: { ...s.form, [key]: value },
      // Keep pinned (locked) overrides; drop the auto-adjusted ones.
      rowOv: KEEP_OVERRIDES.has(key) ? s.rowOv : keepLocked(s.rowOv, s.locked),
    })),

  addBlock: () =>
    set((s) => ({
      blocks: [...s.blocks, { id: s.seq, x: 0, y: 0, w: 1800, h: 600, nm: 'Placard ' + s.seq }],
      seq: s.seq + 1,
    })),

  updateBlock: (id, patch) =>
    set((s) => ({ blocks: s.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)) })),

  removeBlock: (id) => set((s) => ({ blocks: s.blocks.filter((b) => b.id !== id) })),

  setRowOverride: (key, value) => set((s) => ({ rowOv: { ...s.rowOv, [key]: value } })),

  clearOverride: (key) =>
    set((s) => {
      const rowOv = { ...s.rowOv };
      delete rowOv[key];
      return { rowOv };
    }),

  resetOverrides: () => set((s) => ({ rowOv: keepLocked(s.rowOv, s.locked) })),

  toggleLock: (key, f) =>
    set((s) => {
      const locked = { ...s.locked };
      if (locked[key]) {
        delete locked[key];
        return { locked };
      }
      locked[key] = true;
      // Pin the current first-piece length so global changes leave it alone.
      return { locked, rowOv: { ...s.rowOv, [key]: f } };
    }),

  unlockAll: () => set({ locked: {} }),

  setSel: (key) => set({ sel: key }),

  applySnapshot: (snapshot) =>
    set(() => {
      const { form, blocks, rowOv, locked, seq } = readSnapshot(snapshot);
      return { form, blocks, rowOv, locked, seq, sel: null };
    }),

  setLoading: (v) => set({ loading: v }),
  setSaveStatus: (s) => set({ saveStatus: s }),
}));
