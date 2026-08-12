/** A constraint the dragged vertex must lie on: an infinite line, or a circle. */
export type Constraint =
  | { kind: 'line'; ax: number; ay: number; dx: number; dy: number } // through (ax,ay), unit dir (dx,dy)
  | { kind: 'circle'; cx: number; cy: number; r: number };
