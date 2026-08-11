import { LayoutEngine } from './layout/LayoutEngine';
import type { Block, EngineState, Mode, RowOverrides } from '../types/engine';

/** One laying mode evaluated in the comparison. */
export interface BenchRun {
  nm: string;
  planks: number;
  /** Purchased surface (m²). */
  purchased: number;
  /** Loss = purchased − laid (m²). */
  waste: number;
  /** Loss as a percentage of purchase. */
  pct: number;
  /** Smallest gap between neighbouring joints (mm). */
  gap: number;
  /** Smallest end cut (mm). */
  minEnd: number;
}

export interface BenchResult {
  runs: BenchRun[];
}

/** Compares end-joint modes at constant dimensions — pure domain service. */
export class BenchService {
  private readonly engine = new LayoutEngine();

  compare(base: EngineState, blocks: Block[], rowOv: RowOverrides): BenchResult {
    const vars: Array<[string, Mode, number]> = [
      ['Bouts équilibrés', 'bal', 0],
      ['Décalage 1/3', 'const', Math.round(base.L / 3)],
      ['Coupe de pierre 1/2', 'const', Math.round(base.L / 2)],
      ['Décalage 1/4', 'const', Math.round(base.L / 4)],
    ];
    const runs = vars.map(([nm, mode, step]) => {
      const r = this.engine.compute({ ...base, mode, step }, blocks, rowOv);
      const purchased = (r.planks * base.L * base.W) / 1e6;
      return {
        nm,
        planks: r.planks,
        purchased,
        waste: purchased - r.posed,
        pct: (100 * (purchased - r.posed)) / purchased,
        gap: r.minGap,
        minEnd: r.minBout,
      };
    });
    return { runs };
  }
}
