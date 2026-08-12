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

/** The value in `arr` nearest to `x` (returns `x` when `arr` is empty). */
export function nearU(arr: number[], x: number): number {
  return arr.length ? arr.reduce((b, u) => (Math.abs(u - x) < Math.abs(b - x) ? u : b), arr[0]) : x;
}
