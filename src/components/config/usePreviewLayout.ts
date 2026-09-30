import { useMemo } from 'react';
import { usePlanStore } from '../../store/usePlanStore';
import { toEngineState } from '../../domain/engineState';
import { LayoutEngine } from '../../services/layout/LayoutEngine';
import type { LayoutResult } from '../../types/engine';
import type { GeometryInput } from '../../types/engineState';

const engine = new LayoutEngine();

/**
 * A cheap, synthetic sample layout used by the config preview: a small
 * rectangular room sized off the current plank (≈2–3 planks wide × ~6 rows) so
 * the chosen format and joint motif read clearly, independent of the real room.
 */
export function usePreviewLayout(): LayoutResult {
  const form = usePlanStore((s) => s.form);
  const { plankL, plankW, gap, mode, offsetFrac, seed, minL, minLAuto, sym, rowShift, avoidSelfReuse } = form;

  return useMemo(() => {
    // Fixed sample room so the preview box keeps a constant size/shape; only the
    // number of planks that fit changes with the format.
    const w = 3080 + 2 * gap;
    const d = 2520 + 2 * gap;
    const geo: GeometryInput = {
      vertices: [
        { id: 0, x: 0, y: 0 },
        { id: 1, x: w, y: 0 },
        { id: 2, x: w, y: d },
        { id: 3, x: 0, y: d },
      ],
      lay: { startWall: 0 },
    };
    return engine.compute(toEngineState(form, geo), [], {});
    // form is rebuilt from primitives below; listing them keeps the memo precise.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plankL, plankW, gap, mode, offsetFrac, seed, minL, minLAuto, sym, rowShift, avoidSelfReuse]);
}
