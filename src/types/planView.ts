import type { Pt } from './geometry';

/** Projects a laying-frame point (u, v) to plan coordinates (x, y). */
export type Px = (u: number, v: number) => [number, number];

/** A resize handle corner of a block. */
export type Corner = 'nw' | 'ne' | 'se' | 'sw';

/** An inline numeric edit target: a wall length, an interior angle or an opening's width. */
export type Edit = { kind: 'wall' | 'angle' | 'opening'; ref: number; wx: number; wy: number };

/** Which plan-screen side a plank edge sits on. */
export type Side = 'top' | 'bottom' | 'left' | 'right';

/** A plain axis-aligned rectangle (SVG user units). */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Pixel size of a canvas viewport. */
export interface Size {
  w: number;
  h: number;
}

/** Screen geometry of a wall segment carrying an opening. */
export interface Seg {
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  mx: number;
  my: number;
  ux: number;
  uy: number;
}

/** What lies under the pointer, from the canvas geometric hit-test. */
export type Hit =
  | { kind: 'vertex'; id: number }
  | { kind: 'angle'; id: number }
  | { kind: 'lock'; id: number }
  | { kind: 'wallLock'; wall: number }
  | { kind: 'obstacleHandle'; id: number; corner: Corner }
  | { kind: 'obstacle'; id: number }
  | { kind: 'opening'; id: number }
  | { kind: 'wall'; wall: number; foot: Pt }
  | { kind: 'empty' };

/** Down-press state, used to distinguish a click from a drag. */
export interface Down {
  hit: Hit;
  wx: number;
  wy: number;
  sx: number;
  sy: number;
  moved: boolean;
}

/** Only the trame joint handle is draggable in the SVG; obstacles are edited in "mode plan". */
export type Drag = {
  kind: 'handle';
  key: string;
  a: number;
  /** Interval baseline lengths + fill inputs, captured at drag start. */
  baselineLens: number[];
  total: number;
  min: number;
};

/** A run of consecutive equal-width rows, grouped for a single cote. */
export interface Group {
  w: number;
  n: number;
  v0: number;
  v1: number;
}
