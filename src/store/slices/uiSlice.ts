import type { PlanMode, PlanTool, StoreSet, StoreGet } from '../../types/plan';

export const uiSlice = (set: StoreSet, get: StoreGet) => ({
  mode: 'plan' as PlanMode,
  tool: 'select' as PlanTool,
  grid: true,
  magnet: true,
  gridStep: 50,
  rowNums: false,
  loading: true,
  saveStatus: '—',
  selObstacle: null as number | null,
  selOpening: null as number | null,

  setMode: (mode: PlanMode) => set({ mode }),
  setTool: (tool: PlanTool) => set({ tool }),
  toggleGrid: () => set((s) => ({ grid: !s.grid })),
  toggleMagnet: () => set((s) => ({ magnet: !s.magnet })),
  setGridStep: (gridStep: number) => set({ gridStep }),
  setRowNums: (rowNums: boolean) => set({ rowNums }),
  // Obstacle and opening selections are mutually exclusive.
  setSelObstacle: (selObstacle: number | null) => set({ selObstacle, selOpening: null }),
  setSelOpening: (selOpening: number | null) => set({ selOpening, selObstacle: null }),
  // Whether any deletable entity is currently selected on the canvas.
  hasSelection: () => {
    const s = get();
    return s.selOpening != null || s.selObstacle != null || s.selectedVertices.length > 0;
  },
  // Delete whatever is currently selected — opening → obstacle → vertices.
  // Returns true if something was removed (lets callers fall back to clearAll).
  deleteSelection: () => {
    const s = get();
    if (s.selOpening != null) {
      s.removeOpening(s.selOpening);
      s.setSelOpening(null);
      return true;
    }
    if (s.selObstacle != null) {
      s.removeBlock(s.selObstacle);
      s.setSelObstacle(null);
      return true;
    }
    if (s.selectedVertices.length) {
      s.deleteSelected();
      return true;
    }
    return false;
  },
  setLoading: (v: boolean) => set({ loading: v }),
  setSaveStatus: (s: string) => set({ saveStatus: s }),
});
