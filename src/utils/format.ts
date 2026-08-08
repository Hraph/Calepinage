/** Format a number in French, rounded to the nearest integer. */
export const fmt = (n: number): string => Math.round(n).toLocaleString('fr-FR');
