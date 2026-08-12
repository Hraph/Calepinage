import { DEFAULT_GEOMETRY, readSnapshot } from '../../domain/form';
import type { Snapshot } from '../../types/snapshot';
import { commit, resetRunTag } from '../history';
import type { StoreSet, StoreGet } from '../../types/plan';

export const snapshotSlice = (set: StoreSet, _get: StoreGet) => ({
  applySnapshot: (snapshot: Snapshot) =>
    set(() => {
      const { form, blocks, geometry, rowOv, laid, validated, seq, stock, stockSeq } = readSnapshot(snapshot);
      // Full replacement (load or import): start history fresh.
      resetRunTag();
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

  clearAll: () =>
    set((s) => ({
      ...commit(s, { geometry: DEFAULT_GEOMETRY, rowOv: {} }),
      selectedVertices: [],
      multi: false,
    })),
});
