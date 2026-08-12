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
