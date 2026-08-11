import { LayoutEngine } from '../services/layout/LayoutEngine';
import { analyzeCuts, type CutMetrics } from './cutQuality';
import { toEngineState, type GeometryInput } from './engineState';
import type { Block, Row, RowOverrides } from '../types/engine';
import type { PlanForm } from '../types/form';

/**
 * The subset of the form the optimizer may change: it only *slides* the pattern
 * (joint mode, offset fraction, seed). The starting wall — which fixes the
 * first/ripped row side and the plank orientation — is left untouched.
 */
export type OptPatch = Pick<PlanForm, 'mode' | 'offsetFrac' | 'seed'>;

export interface OptReport {
  /** Metrics of the current (baseline) placement. */
  before: CutMetrics;
  /** Metrics of the best placement found (equals `before` when none improves). */
  after: CutMetrics;
  /** True when a strictly better placement than the baseline was found. */
  improved: boolean;
  /** Form patch to apply for the best placement, or null when none improves. */
  patch: OptPatch | null;
  /** Number of candidate placements compared. */
  evaluated: number;
}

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
 */
function candidates(form: PlanForm): OptPatch[] {
  const step = Math.max(form.adjustStep, 10);
  const seedValues = Array.from({ length: Math.floor((form.plankL - 100) / step) + 1 }, (_, i) => i * step);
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
): Promise<OptReport> {
  // Laid rows stay frozen and validated rows stay neutral (passed to the engine);
  // slide the free pattern only.
  const ov: RowOverrides = {};
  const before = analyzeCuts(engine.compute(toEngineState(form, geometry), blocks, ov, [], laid, validated));

  const cands = candidates(form);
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
