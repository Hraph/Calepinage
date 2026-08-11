import type { Baie, Mode, Sens } from './engine';
import type { Unit } from '../utils/units';

/** First-row / lengths-start toggle values (mirror the original selects). */
export type WallFlip = '0' | '1';

/**
 * Typed form state held in the store — every user-facing input of the plan.
 * Mirrors the fields the original vanilla app read from the DOM.
 */
export interface PlanForm {
  /** Room width (mm). */
  lar: number;
  /** Room depth (mm). */
  pro: number;
  /** Opposite wall out-of-square (mm). */
  skew: number;
  /** Perimeter expansion gap (mm). */
  jeu: number;
  baie: Baie;
  /** Plank length (mm). */
  lameL: number;
  /** Plank width (mm). */
  lameW: number;
  /** Minimum cut length (mm), used when `minLAuto` is off. */
  minL: number;
  /** Derive the minimum cut length automatically as 2× the plank width. Default true. */
  minLAuto: boolean;
  sens: Sens;
  mode: Mode;
  /** Constant-offset fraction of a plank (0.3333 | 0.5 | 0.25). */
  dec: number;
  /** First-row recalibration (mm). */
  amo: number;
  /** Adjustment step (mm): 1 | 5 | 10 | 25. */
  pas: number;
  /** First row against the wall. */
  wRow: WallFlip;
  /** Lengths start side. */
  wCol: WallFlip;
  /** Symmetric width distribution. */
  sym: boolean;
  /** Label each plank + show the cut list. */
  lbls: boolean;
  /**
   * Never recut a row's own off-cut inside that same row — its chute only feeds
   * a LATER row (avoids two pieces of the same board in one row). Default true.
   */
  avoidSelfReuse: boolean;
  /** Display/entry unit for lengths (engine stays mm). Default 'mm'. */
  unit: Unit;
}

/** Numeric form fields (used by generic number inputs). */
export type NumericField = 'lar' | 'pro' | 'skew' | 'jeu' | 'lameL' | 'lameW' | 'minL' | 'amo';
