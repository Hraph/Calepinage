import { materialize, resetPiece as resetPieceOv, setPiece as setPieceOv } from '../../domain/ivOverride';
import type { Row } from '../../types/engine';
import { commit } from '../history';
import type { StoreSet, StoreGet } from '../../types/plan';

export const rowsSlice = (set: StoreSet, _get: StoreGet) => ({
  rowOv: {},
  laid: {} as Record<string, Row>,
  validated: [] as string[],
  sel: null as string | null,

  setPieceLength: (
    ivKey: string,
    index: number,
    len: number,
    baselineLens: number[],
    total: number,
    min: number,
  ) =>
    set((s) => {
      const cur = s.rowOv[ivKey] ?? materialize(baselineLens);
      const next = setPieceOv(cur, index, len, total, min);
      // Tag per piece so typing/dragging one plank coalesces into a single undo.
      return commit(s, { rowOv: { ...s.rowOv, [ivKey]: next } }, `iv:${ivKey}:${index}`);
    }),

  resetPiece: (ivKey: string, index: number, baselineLens: number[], total: number, min: number) =>
    set((s) => {
      const cur = s.rowOv[ivKey] ?? materialize(baselineLens);
      const next = resetPieceOv(cur, index, total, min);
      const rowOv = { ...s.rowOv };
      if (next.every((p) => !p.touched)) delete rowOv[ivKey];
      else rowOv[ivKey] = next;
      return commit(s, { rowOv });
    }),

  resetInterval: (ivKey: string) =>
    set((s) => {
      const rowOv = { ...s.rowOv };
      delete rowOv[ivKey];
      return commit(s, { rowOv });
    }),

  resetOverrides: () => set((s) => commit(s, { rowOv: {} })),

  toggleLock: (row: Row) =>
    set((s) => {
      const laid = { ...s.laid };
      if (laid[row.name]) delete laid[row.name];
      // Freeze the full computed geometry so nothing can resize a laid row.
      else laid[row.name] = structuredClone(row);
      // A row is never both laid and validated: freezing clears its neutral flag.
      const validated = s.validated.filter((n) => n !== row.name);
      return commit(s, { laid, validated });
    }),

  toggleValidated: (name: string) =>
    set((s) => {
      const has = s.validated.includes(name);
      const validated = has ? s.validated.filter((n) => n !== name) : [...s.validated, name];
      // Mutually exclusive with `laid`: validating a row releases its frozen geometry.
      const laid = { ...s.laid };
      if (!has && laid[name]) delete laid[name];
      return commit(s, { validated, laid }, 'validated');
    }),

  unlockAll: () => set((s) => commit(s, { laid: {}, validated: [] })),

  setSel: (key: string | null) => set({ sel: key }),
});
