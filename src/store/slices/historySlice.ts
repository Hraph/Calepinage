import { resetRunTag, snapshot } from '../history';
import type { Tracked, StoreSet, StoreGet } from '../../types/plan';

export const historySlice = (set: StoreSet, _get: StoreGet) => ({
  past: [] as Tracked[],
  future: [] as Tracked[],

  undo: () =>
    set((s) => {
      const prev = s.past[s.past.length - 1];
      if (!prev) return {};
      resetRunTag();
      return { ...prev, past: s.past.slice(0, -1), future: [...s.future, snapshot(s)], sel: null };
    }),

  redo: () =>
    set((s) => {
      const next = s.future[s.future.length - 1];
      if (!next) return {};
      resetRunTag();
      return { ...next, future: s.future.slice(0, -1), past: [...s.past, snapshot(s)], sel: null };
    }),
});
