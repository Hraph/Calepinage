import type { PlanState, Tracked } from '../types/plan';

/** Cap on remembered history entries; older ones are dropped. */
export const HISTORY_LIMIT = 100;
/** Same-tagged changes within this window collapse into one undo step. */
export const COALESCE_MS = 500;

/** Capture the tracked slice by reference — updates are immutable, so this is safe & cheap. */
export const snapshot = (s: PlanState): Tracked => ({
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
 * Reset the coalescing baseline so the next commit starts a fresh undo step.
 * Used by full-replacement / history-clearing actions (load, import, undo, redo).
 */
export const resetRunTag = (): void => {
  runTag = null;
};

/**
 * Wrap a mutating update so it also records history. When `tag` matches the
 * previous commit's tag within COALESCE_MS, the pre-gesture entry already on
 * `past` is kept (no new step). Any commit clears the redo stack.
 */
export const commit = (s: PlanState, partial: Partial<PlanState>, tag?: string): Partial<PlanState> => {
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
