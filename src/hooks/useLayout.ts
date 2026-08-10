import { useMemo } from 'react';
import { LayoutEngine } from '../services/layout/LayoutEngine';
import { toEngineState } from '../domain/engineState';
import { seedCuts } from '../domain/stock';
import { usePlanStore } from '../store/usePlanStore';
import type { LayoutResult } from '../types/engine';

const engine = new LayoutEngine();

/** Run the engine on the current form/blocks/overrides/stock, memoized. */
export function useLayout(): LayoutResult {
  const form = usePlanStore((s) => s.form);
  const blocks = usePlanStore((s) => s.blocks);
  const geometry = usePlanStore((s) => s.geometry);
  const rowOv = usePlanStore((s) => s.rowOv);
  const stock = usePlanStore((s) => s.stock);
  const laid = usePlanStore((s) => s.laid);
  const validated = usePlanStore((s) => s.validated);
  return useMemo(
    () =>
      engine.compute(toEngineState(form, geometry), blocks, rowOv, seedCuts(stock), laid, new Set(validated)),
    [form, geometry, blocks, rowOv, stock, laid, validated],
  );
}
