import type { Block, RowOverrides } from './engine/types';

/** In-flight drag gesture. `ph` set => phase-handle drag; `b` set => block drag. */
export interface Drag {
  /** Phase handle key being dragged ("row:iv"). */
  ph?: string;
  /** Interval start offset for the dragged phase handle. */
  a?: number;
  /** Block being dragged. */
  b?: Block;
  /** 'move' or 'size'. */
  mode?: string;
  /** Pointer position at drag start, in SVG mm coordinates. */
  p0?: DOMPoint;
  /** Block snapshot at drag start. */
  o?: Block;
}

/** Mutable application state, replacing the original script-level globals. */
export interface Store {
  /** Manual per-row trame overrides. */
  rowOv: RowOverrides;
  /** Selected phase-handle key, or null. */
  sel: string | null;
  /** True while restoring from storage (suppresses auto-save). */
  loading: boolean;
  /** Placards and setbacks. */
  blocks: Block[];
  /** Next block id. */
  seq: number;
  /** Active drag gesture, or null. */
  drag: Drag | null;
}

export const store: Store = {
  rowOv: {},
  sel: null,
  loading: true,
  blocks: [
    { id: 1, x: 0, y: 1280, w: 600, h: 2250, nm: 'Retrait 1' },
    { id: 2, x: 600, y: 2570, w: 300, h: 960, nm: 'Retrait 2' },
  ],
  seq: 3,
  drag: null,
};
