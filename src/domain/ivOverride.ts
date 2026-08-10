import { EPS } from './constants';
import type { IvOverride } from '../types/engine';

/**
 * Per-plank length editing within one interval (a run of planks between walls or
 * placards). The layout normally has a single degree of freedom (the first-joint
 * position); these helpers let the user set every plank's real length instead.
 *
 * Model: an ordered list of `{ len, touched }`. Exactly one *flex* piece — the
 * last piece the user has NOT touched — absorbs the slack so the row keeps
 * filling the interval. Once every piece is touched there is no flex: a shortfall
 * then shows as a red void (under-fill) and an excess overflows past the wall.
 */

/** Snapshot the engine's computed piece lengths into an editable, all-auto override. */
export function materialize(lens: number[]): IvOverride {
  return lens.map((len) => ({ len, touched: false }));
}

/** Sum of every piece length except the one at `skip` (all if `skip < 0`). */
function sumExcept(ov: IvOverride, skip: number): number {
  return ov.reduce((a, p, i) => (i === skip ? a : a + p.len), 0);
}

/** Index of the last untouched piece other than `not`, or -1 when there is none. */
function flexIndex(ov: IvOverride, not: number): number {
  for (let i = ov.length - 1; i >= 0; i--) if (i !== not && !ov[i].touched) return i;
  return -1;
}

/**
 * Reflow the flex piece (last untouched, other than `edited`) so the pieces fill
 * `total`. The flex can grow past `L` (a physically longer board) but never drops
 * below `MIN`; a flex clamped at `MIN` means the other pieces already overflow.
 */
function reflow(ov: IvOverride, edited: number, total: number, MIN: number): IvOverride {
  const flex = flexIndex(ov, edited);
  if (flex < 0) return ov;
  const next = ov.map((p) => ({ ...p }));
  next[flex] = { len: Math.max(MIN, total - sumExcept(next, flex)), touched: false };
  return next;
}

/**
 * Set piece `index` to `len` (marks it touched) and reflow the flex piece. The
 * edited length is taken verbatim (only floored at 0) — a plank shorter than
 * `MIN` is the user's real board and simply leaves a red void, never blocked.
 */
export function setPiece(ov: IvOverride, index: number, len: number, total: number, MIN: number): IvOverride {
  const next = ov.map((p) => ({ ...p }));
  next[index] = { len: Math.max(0, len), touched: true };
  return reflow(next, index, total, MIN);
}

/** Untouch piece `index` (return it to auto) and reflow the flex piece. */
export function resetPiece(ov: IvOverride, index: number, total: number, MIN: number): IvOverride {
  const next = ov.map((p) => ({ ...p }));
  next[index] = { ...next[index], touched: false };
  return reflow(next, -1, total, MIN);
}

/** Under-fill (`gap`) / over-fill (`overflow`) of the pieces against the interval. */
export function evaluate(lens: number[], total: number): { gap: number; overflow: number } {
  const sum = lens.reduce((a, l) => a + l, 0);
  const diff = total - sum;
  return {
    gap: diff > EPS ? diff : 0,
    overflow: diff < -EPS ? -diff : 0,
  };
}
