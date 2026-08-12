import { EPS } from '../../domain/constants';

/**
 * Row widths tiling the full laying span `Vw`.
 *
 * Pure: `n` full rows of width `W` plus the remainder `rest`. When `sym`, the
 * remainder is split evenly onto the two edge rows; otherwise it becomes a
 * trailing edge row. An exact fit (`rest < EPS`) yields `n` equal rows.
 */
export function rowWidths(Vw: number, W: number, sym: boolean): number[] {
  const n = Math.floor(Vw / W);
  const rest = Vw - n * W;
  return rest < EPS
    ? Array(n).fill(W)
    : sym
      ? [(W + rest) / 2, ...Array(Math.max(n - 1, 0)).fill(W), (W + rest) / 2]
      : [...Array(n).fill(W), rest];
}
