import { LayoutEngine } from '../services/layout/LayoutEngine';
import { analyzeCuts } from './cutQuality';
import { toEngineState } from './engineState';
import type { Block, Row, RowOverrides } from '../types/engine';
import type { PlanForm } from '../types/form';
import type { CutMetrics } from '../types/cut';
import type { GeometryInput } from '../types/engineState';
import type { OptPatch, OptReport } from '../types/optimize';

const engine = new LayoutEngine();
/** Constant-offset fractions offered by the UI (see PoseControls). */
const OFFSET_FRACS = [0.3333, 0.5, 0.25];

/** Lexicographic score: fewer problematic cuts first, then less loss. */
export const problemCount = (m: CutMetrics): number => m.smallCuts + m.narrowCuts;
export const better = (a: CutMetrics, b: CutMetrics): boolean =>
  problemCount(a) < problemCount(b) ||
  (problemCount(a) === problemCount(b) && a.lossPct < b.lossPct - 1e-6);

/** Evaluate one candidate patch, keeping laid rows frozen and validated rows neutral. */
function evaluate(
  form: PlanForm,
  geometry: GeometryInput | undefined,
  patch: OptPatch,
  blocks: Block[],
  ov: RowOverrides,
  laid: Record<string, Row>,
  validated: Set<string>,
): CutMetrics {
  return analyzeCuts(
    engine.compute(toEngineState({ ...form, ...patch }, geometry), blocks, ov, [], laid, validated),
  );
}

/**
 * Build the candidate patches by sliding the pattern only (walls fixed):
 * - the balanced placement (auto joints — seed/offsetFrac have no effect);
 * - constant-offset placements across every offsetFrac fraction and the full seed
 *   range. This lets the optimizer switch mode when a cleaner placement exists.
 *
 * With `lockMode`, the joint mode (and the chosen offsetFrac in constant mode)
 * are kept as-is: only the seed is slid, so the user's motif choice is preserved.
 */
function candidates(form: PlanForm, lockMode: boolean): OptPatch[] {
  const step = Math.max(form.adjustStep, 10);
  const seedValues = Array.from({ length: Math.floor((form.plankL - 100) / step) + 1 }, (_, i) => i * step);
  if (lockMode) {
    if (form.mode === 'bal') return [{ mode: 'bal', offsetFrac: form.offsetFrac, seed: form.seed }];
    return seedValues.map((seed) => ({ mode: 'const' as const, offsetFrac: form.offsetFrac, seed }));
  }
  const out: OptPatch[] = [{ mode: 'bal', offsetFrac: form.offsetFrac, seed: form.seed }];
  for (const offsetFrac of OFFSET_FRACS) for (const seed of seedValues) out.push({ mode: 'const', offsetFrac, seed });
  return out;
}

/**
 * Search for the best placement by sliding the pattern (seed + wall mirrors)
 * without changing plank size, angle or joint mode. Compares every candidate
 * against the current layout and keeps the strictly-better best.
 *
 * Runs in ~32-candidate batches, yielding between batches so `onProgress`
 * (0..1) drives a visible loader.
 */
export async function optimize(
  form: PlanForm,
  geometry: GeometryInput | undefined,
  blocks: Block[],
  _rowOv: RowOverrides,
  laid: Record<string, Row>,
  validated: Set<string>,
  onProgress?: (fraction: number) => void,
  lockMode = false,
): Promise<OptReport> {
  // Laid rows stay frozen and validated rows stay neutral (passed to the engine);
  // slide the free pattern only.
  const ov: RowOverrides = {};
  const before = analyzeCuts(engine.compute(toEngineState(form, geometry), blocks, ov, [], laid, validated));

  const cands = candidates(form, lockMode);
  let best = before;
  let bestPatch: OptPatch | null = null;
  const BATCH = 32;

  for (let i = 0; i < cands.length; i++) {
    const m = evaluate(form, geometry, cands[i], blocks, ov, laid, validated);
    if (better(m, best)) {
      best = m;
      bestPatch = cands[i];
    }
    if ((i + 1) % BATCH === 0) {
      onProgress?.((i + 1) / cands.length);
      await new Promise((r) => setTimeout(r));
    }
  }
  onProgress?.(1);

  return {
    before,
    after: best,
    improved: bestPatch !== null,
    patch: bestPatch,
    evaluated: cands.length,
  };
}
