import { useMemo } from 'react';
import { LayoutEngine } from '../services/LayoutEngine';
import { toEngineState } from '../domain/engineState';
import { seedCuts } from '../domain/stock';
import { usePlanStore } from '../store/usePlanStore';
import type { LayoutResult } from '../types/engine';

const engine = new LayoutEngine();

/** Run the engine on the current form/blocks/overrides/stock, memoized. */
export function useLayout(): LayoutResult {
  const form = usePlanStore((s) => s.form);
  const blocks = usePlanStore((s) => s.blocks);
  const rowOv = usePlanStore((s) => s.rowOv);
  const stock = usePlanStore((s) => s.stock);
  const locked = usePlanStore((s) => s.locked);
  return useMemo(
    () => engine.compute(toEngineState(form), blocks, rowOv, seedCuts(stock), locked),
    [form, blocks, rowOv, stock, locked],
  );
}
