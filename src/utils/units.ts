import { fmt } from './format';

/** Display unit for all lengths. The engine always stores millimetres. */
export type Unit = 'mm' | 'cm';

/** mm per one display unit. */
const FACTOR: Record<Unit, number> = { mm: 1, cm: 10 };

/** Coerce an unknown value into a valid `Unit` (defaults to mm). */
export const asUnit = (u: unknown): Unit => (u === 'cm' ? 'cm' : 'mm');

/** Convert an internal millimetre value to the display unit. */
export const toDisplay = (mm: number, unit: Unit): number => mm / FACTOR[unit];

/** Convert a display-unit value back to internal millimetres (rounded to the mm). */
export const fromDisplay = (value: number, unit: Unit): number => Math.round(value * FACTOR[unit]);

/** Same as `fromDisplay` but keeps sub-millimetre decimals (no rounding). */
export const fromDisplayExact = (value: number, unit: Unit): number => value * FACTOR[unit];

/** Scale a millimetre bound/step into the display unit (no rounding). */
export const scale = (mm: number, unit: Unit): number => mm / FACTOR[unit];

/**
 * Format an internal millimetre length for display in the chosen unit.
 * - mm: integer, French locale, e.g. 3350 → "3 350 mm".
 * - cm: value ÷10 rounded to 1 decimal, trailing ",0" stripped, e.g.
 *   3350 → "335 cm", 3355 → "335,5 cm", 8 → "0,8 cm".
 */
export function fmtLen(mm: number, unit: Unit, opts: { suffix?: boolean } = {}): string {
  const { suffix = true } = opts;
  const num =
    unit === 'cm'
      ? (mm / 10).toLocaleString('fr-FR', { maximumFractionDigits: 1 })
      : fmt(mm);
  return suffix ? `${num} ${unit}` : num;
}
