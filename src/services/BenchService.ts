import { LayoutEngine } from './layout/LayoutEngine';
import type { Block, EngineState, Mode, RowOverrides } from '../types/engine';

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
    // "Other length-start" cost: flip the u-axis. `polyLay` is baked in the
    // laying frame, so reflect it too (a no-op for a u-symmetric room) to keep
    // it consistent with the toggled `flipU`.
    const flip = this.engine.compute(
      { ...base, flipU: !base.flipU, polyLay: base.polyLay.map((p) => ({ x: base.U - p.x, y: p.y })) },
      blocks,
      rowOv,
    );
    return { runs, flipPlanks: flip.planks };
  }
}
