import type { LayoutResult } from '../../types/engine';

/** Base stroke unit of the plan, in SVG user units. */
export const SC = 3;

/** Projects a laying-frame point (u, v) to plan coordinates (x, y). */
export type Px = (u: number, v: number) => [number, number];

export function makePx(d: LayoutResult): Px {
  return (u, v) => {
    const a = d.flipU ? d.U - u : u;
    const b = d.flipV ? d.V - v : v;
    return d.uHoriz ? [d.jeu + a, d.jeu + b] : [d.jeu + b, d.jeu + a];
  };
}

/** Inverse of the u-axis projection, for pointer-driven trame drags. */
export function uFromMM(pt: { x: number; y: number }, d: LayoutResult): number {
  const ax = (d.uHoriz ? pt.x : pt.y) - d.jeu;
  return d.flipU ? d.U - ax : ax;
}

/** Room outline path (the tapered quadrilateral when out-of-square). */
export function outlinePath(d: LayoutResult, px: Px): string {
  const SK = Math.abs(d.skew || 0);
  const poly = ([[0, 0], [d.U, 0], [d.U, d.V], [0, d.V - SK]] as Array<[number, number]>).map(([u, v]) =>
    px(u, v),
  );
  return 'M' + poly.map((q) => q.join(' ')).join(' L') + ' Z';
}

/** Viewbox string sized to the plan orientation. */
export function viewBox(d: LayoutResult, M = 680): string {
  const Wm = d.lar;
  const Pm = d.pro;
  return d.uHoriz
    ? `${-M} ${-M * 0.55} ${Wm + M * 2.5} ${Pm + M * 1.7}`
    : `${-M} ${-M * 1.15} ${Wm + M * 1.8} ${Pm + M * 2.3}`;
}
