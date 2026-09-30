import type { Mode } from './engine';
import type { Unit } from './units';

/**
 * Typed form state held in the store — every user-facing input of the plan.
 * Mirrors the fields the original vanilla app read from the DOM.
 */
export interface PlanForm {
  /** Perimeter expansion gap (mm). */
  gap: number;
  /** Plank length (mm). */
  plankL: number;
  /** Plank width (mm). */
  plankW: number;
  /** Minimum cut length (mm), used when `minLAuto` is off. */
  minL: number;
  /** Derive the minimum cut length automatically as 2× the plank width. Default true. */
  minLAuto: boolean;
  mode: Mode;
  /** Constant-offset fraction of a plank (0.3333 | 0.5 | 0.25). */
  offsetFrac: number;
  /** First-row recalibration (mm). */
  seed: number;
  /** Adjustment step (mm): 1 | 5 | 10 | 25. */
  adjustStep: number;
  /** Symmetric width distribution. */
  sym: boolean;
  /**
   * Row grid shift across the width (mm, 0 ≤ rowShift < plank width): the first
   * row is ripped by this amount so every row edge moves — e.g. to line a row up
   * with a door jamb. 0 = default distribution (overrides `sym` when set).
   */
  rowShift: number;
  /** Label each plank + show the cut list. */
  lbls: boolean;
  /**
   * Never recut a row's own off-cut inside that same row — its offcut only feeds
   * a LATER row (avoids two pieces of the same board in one row). Default true.
   */
  avoidSelfReuse: boolean;
  /** Display/entry unit for lengths (engine stays mm). Default 'mm'. */
  unit: Unit;
}

/** Numeric form fields (used by generic number inputs). */
export type NumericField = 'gap' | 'plankL' | 'plankW' | 'minL' | 'seed' | 'rowShift';
