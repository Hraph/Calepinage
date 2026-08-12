import { DEFAULT_STOCK, DEFAULT_STOCK_SEQ } from '../../domain/form';
import type { StockCut, StockEnd } from '../../types/engine';
import { commit } from '../history';
import type { StoreSet, StoreGet } from '../../types/plan';

export const stockSlice = (set: StoreSet, _get: StoreGet) => ({
  stock: DEFAULT_STOCK,
  stockSeq: DEFAULT_STOCK_SEQ,

  addStock: (patch?: { len?: number; end?: StockEnd }) =>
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

  updateStock: (id: number, patch: Partial<Pick<StockCut, 'len' | 'end'>>) =>
    set((s) =>
      commit(
        s,
        { stock: s.stock.map((c) => (c.id === id ? { ...c, ...patch } : c)) },
        `stock:${id}`,
      ),
    ),

  removeStock: (id: number) => set((s) => commit(s, { stock: s.stock.filter((c) => c.id !== id) })),

  clearStock: () => set((s) => commit(s, { stock: [] })),
});
