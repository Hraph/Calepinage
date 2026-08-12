import type { LayoutResult } from '../../../types/engine';
import type { Px } from '../../../types/planView';

/** Base stroke unit of the plan, in SVG user units. */
export const SC = 3;

export function makePx(d: LayoutResult): Px {
  return (u, v) => {
    const a = d.flipU ? d.U - u : u;
    const b = d.flipV ? d.V - v : v;
    return d.uHoriz ? [d.gap + a, d.gap + b] : [d.gap + b, d.gap + a];
  };
}

/** Maps a client (screen) point to the SVG's user-space coordinates. */
export function screenToMM(svg: SVGSVGElement, e: { clientX: number; clientY: number }): DOMPoint {
  const p = svg.createSVGPoint();
  p.x = e.clientX;
  p.y = e.clientY;
  return p.matrixTransform(svg.getScreenCTM()!.inverse());
}

/** Inverse of the u-axis projection, for pointer-driven trame drags. */
export function uFromMM(pt: { x: number; y: number }, d: LayoutResult): number {
  const ax = (d.uHoriz ? pt.x : pt.y) - d.gap;
  return d.flipU ? d.U - ax : ax;
}

/** Room outline path (the tapered quadrilateral when out-of-square). */
export function outlinePath(d: LayoutResult, px: Px): string {
  const poly = d.polyLay.map((p) => px(p.x, p.y));
  return 'M' + poly.map((q) => q.join(' ')).join(' L') + ' Z';
}

/** Viewbox string sized to the plan orientation. */
export function viewBox(d: LayoutResult, M = 680): string {
  const Wm = d.roomW;
  const Pm = d.roomD;
  return d.uHoriz
    ? `${-M} ${-M * 0.55} ${Wm + M * 2.5} ${Pm + M * 1.7}`
    : `${-M} ${-M * 1.15} ${Wm + M * 1.8} ${Pm + M * 2.3}`;
}
