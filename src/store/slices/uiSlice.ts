import type { PlanMode, PlanTool, StoreSet, StoreGet } from '../../types/plan';

export const uiSlice = (set: StoreSet, _get: StoreGet) => ({
  mode: 'calepinage' as PlanMode,
  tool: 'select' as PlanTool,
  grid: true,
  magnet: true,
  gridStep: 50,
  rowNums: false,
  loading: true,
  saveStatus: '—',

  setMode: (mode: PlanMode) => set({ mode }),
  setTool: (tool: PlanTool) => set({ tool }),
  toggleGrid: () => set((s) => ({ grid: !s.grid })),
  toggleMagnet: () => set((s) => ({ magnet: !s.magnet })),
  setGridStep: (gridStep: number) => set({ gridStep }),
  setRowNums: (rowNums: boolean) => set({ rowNums }),
  setLoading: (v: boolean) => set({ loading: v }),
  setSaveStatus: (s: string) => set({ saveStatus: s }),
});
