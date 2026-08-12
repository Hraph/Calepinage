import type { PlanForm } from './form';
import type { CutMetrics } from './cut';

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
