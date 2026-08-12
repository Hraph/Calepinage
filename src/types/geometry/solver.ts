import type { Vertex } from './Vertex';

/** How the current edit constrains the linkage. */
export type Driver =
  | { kind: 'pin'; id: number; x: number; y: number }
  | { kind: 'length'; fromId: number; len: number }
  | { kind: 'angle'; id: number; deg: number };

export interface SolveOpts {
  /** Max Gauss-Seidel sweeps (default 32). */
  iterations?: number;
  /** Angle convergence tolerance in degrees (default 1, matches locksSatisfied). */
  angleTolDeg?: number;
  /** Length convergence tolerance in mm (default 1, matches locksSatisfied). */
  lenTolMm?: number;
  /** Round output coordinates to integers (default true — the store commits ints). */
  round?: boolean;
}

export interface SolveResult {
  vertices: Vertex[];
  /** True iff every constraint is within tolerance after iteration. */
  ok: boolean;
}

export interface DistC {
  a: number;
  b: number;
  L: number;
}

export interface AngleC {
  c: number;
  a: number;
  b: number;
  deg: number;
}
