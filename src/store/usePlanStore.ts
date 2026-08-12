import { create } from 'zustand';
import type { PlanState } from '../types/plan';
import { blocksSlice } from './slices/blocksSlice';
import { formSlice } from './slices/formSlice';
import { geometrySlice } from './slices/geometrySlice';
import { historySlice } from './slices/historySlice';
import { rowsSlice } from './slices/rowsSlice';
import { snapshotSlice } from './slices/snapshotSlice';
import { stockSlice } from './slices/stockSlice';
import { uiSlice } from './slices/uiSlice';

export type { PlanMode, PlanTool } from '../types/plan';

export const usePlanStore = create<PlanState>((set, get) => ({
  ...geometrySlice(set, get),
  ...blocksSlice(set, get),
  ...stockSlice(set, get),
  ...formSlice(set, get),
  ...rowsSlice(set, get),
  ...uiSlice(set, get),
  ...historySlice(set, get),
  ...snapshotSlice(set, get),
}));
