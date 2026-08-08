import type { Baie, Mode, Sens } from './engine';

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
  /** Minimum cut length (mm). */
  minL: number;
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
}

/** Numeric form fields (used by generic number inputs). */
export type NumericField = 'lar' | 'pro' | 'skew' | 'jeu' | 'lameL' | 'lameW' | 'minL' | 'amo';
