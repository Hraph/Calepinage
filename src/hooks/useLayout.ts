import { useMemo } from 'react';
import { LayoutEngine } from '../services/LayoutEngine';
import { toEngineState } from '../domain/engineState';
import { usePlanStore } from '../store/usePlanStore';
import type { LayoutResult } from '../types/engine';

const engine = new LayoutEngine();

/** Run the engine on the current form/blocks/overrides, memoized. */
export function useLayout(): LayoutResult {
  const form = usePlanStore((s) => s.form);
  const blocks = usePlanStore((s) => s.blocks);
  const rowOv = usePlanStore((s) => s.rowOv);
  return useMemo(() => engine.compute(toEngineState(form), blocks, rowOv), [form, blocks, rowOv]);
}
