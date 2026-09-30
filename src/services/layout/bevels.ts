import { EPS } from '../../domain/constants';
import { bandIntervals } from '../../domain/geometry';
import type { RowEnds } from '../../types/layout';

/**
 * Wall coverage at the row's v0 and v1 borders (not just the centreline), so a
 * boundary plank's end edge shift top-to-bottom gives the bevel (miter) angle.
 *
 * Pure: reads `polyLay` at the two border v-lines.
 */
export function rowEnds(
  polyLay: Parameters<typeof bandIntervals>[0],
  v0: number,
  v1: number,
  U: number,
): RowEnds {
  return {
    ends0: bandIntervals(polyLay, v0, v0, U).flat(),
    ends1: bandIntervals(polyLay, v1, v1, U).flat(),
  };
}

/**
 * Whether `x` sits on a real wall span end (block edges excluded — pass the
 * pre-carving `wallSpans`).
 */
export function onWall(wallSpans: Array<[number, number]>, x: number): boolean {
  return wallSpans.some(([a, c]) => Math.abs(a - x) < EPS || Math.abs(c - x) < EPS);
}

/**
 * The value in `arr` nearest to `x`, among those within `[lo, hi]` (returns `x`
 * when none qualifies). The bounds keep a plank end's wall crossing on its own
 * wall: a border line that misses the plank's floor (a wall running ALONG the
 * row) must not pick a crossing from another room past a partition.
 */
export function nearU(arr: number[], x: number, lo = -Infinity, hi = Infinity): number {
  let best = x;
  let bd = Infinity;
  for (const u of arr)
    if (u >= lo && u <= hi && Math.abs(u - x) < bd) {
      bd = Math.abs(u - x);
      best = u;
    }
  return best;
}
