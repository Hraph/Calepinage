/** Typed `getElementById` shortcut. Default: `HTMLInputElement` (covers
 * `.value` / `.checked` for most controls). Pass the type parameter for other
 * elements, e.g. `$<HTMLSelectElement>('wRow')`. */
export const $ = <T extends HTMLElement = HTMLInputElement>(id: string): T =>
  document.getElementById(id) as T;

/** Format a number in French, rounded to the nearest integer. */
export const fmt = (n: number): string => Math.round(n).toLocaleString('fr-FR');

/** Current adjustment step (mm), read from the "pas" selector. */
export const PAS = (): number => +$('pas').value || 5;
