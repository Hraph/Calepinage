import { EPS } from '../../domain/constants';

/**
 * Row widths tiling the full laying span `Vw`.
 *
 * Pure: `n` full rows of width `W` plus the remainder `rest`. When `sym`, the
 * remainder is split evenly onto the two edge rows; otherwise it becomes a
 * trailing edge row. An exact fit (`rest < EPS`) yields `n` equal rows.
 *
 * A `shift` (0 < shift < W) moves the whole row grid instead: the first row is
 * ripped to `W − shift`, then full rows, then the remainder — so every row edge
 * slides by `shift` (e.g. to line a row up with a door jamb). It overrides `sym`.
 */
export function rowWidths(Vw: number, W: number, sym: boolean, shift = 0): number[] {
  if (shift > EPS && shift < W - EPS) {
    const first = W - shift;
    if (first >= Vw - EPS) return [Vw];
    return [first, ...rowWidths(Vw - first, W, false)];
  }
  const n = Math.floor(Vw / W);
  const rest = Vw - n * W;
  return rest < EPS
    ? Array(n).fill(W)
    : sym
      ? [(W + rest) / 2, ...Array(Math.max(n - 1, 0)).fill(W), (W + rest) / 2]
      : [...Array(n).fill(W), rest];
}
