import { layout } from './layout';
import type { Block, EngineState, Mode, RowOverrides } from './types';

/** One laying mode evaluated in the comparison. */
export interface BenchRun {
  nm: string;
  planks: number;
  /** Purchased surface (m²). */
  achat: number;
  /** Loss = purchased − laid (m²). */
  perte: number;
  /** Loss as a percentage of purchase. */
  pct: number;
  /** Smallest gap between neighbouring joints (mm). */
  gap: number;
  /** Smallest end cut (mm). */
  bout: number;
}

export interface BenchResult {
  runs: BenchRun[];
  /** Planks needed when flipping the lengths start. */
  flipPlanks: number;
}

/**
 * Compare end-joint modes at constant dimensions — pure function.
 */
export function bench(base: EngineState, blocks: Block[], rowOv: RowOverrides): BenchResult {
  const vars: Array<[string, Mode, number]> = [
    ['Bouts équilibrés', 'bal', 0],
    ['Décalage 1/3', 'const', Math.round(base.L / 3)],
    ['Coupe de pierre 1/2', 'const', Math.round(base.L / 2)],
    ['Décalage 1/4', 'const', Math.round(base.L / 4)],
  ];
  const runs = vars.map(([nm, mode, step]) => {
    const r = layout({ ...base, mode, step }, blocks, rowOv);
    const achat = (r.planks * base.L * base.W) / 1e6;
    return {
      nm,
      planks: r.planks,
      achat,
      perte: achat - r.posed,
      pct: (100 * (achat - r.posed)) / achat,
      gap: r.minGap,
      bout: r.minBout,
    };
  });
  const flip = layout({ ...base, flipU: !base.flipU }, blocks, rowOv);
  return { runs, flipPlanks: flip.planks };
}
