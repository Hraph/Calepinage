import type { StoreApi } from 'zustand';
import type { Block, Row, RowOverrides, StockCut, StockEnd } from './engine';
import type { PlanForm } from './form';
import type { Opening, OpeningKind, StoredGeometry, Vertex } from './geometry';
import type { Snapshot } from './snapshot';

/** Active tool in the plan editor. */
export type PlanTool = 'select' | 'draw' | 'walls' | 'start' | 'obstacle' | 'door' | 'window' | 'move' | 'measure';
/** The active wizard step: draw the room, set the pose, or view the result. */
export type PlanMode = 'plan' | 'pose' | 'result';

export interface PlanState {
  form: PlanForm;
  blocks: Block[];
  /** Free-form room shape (polygon, openings, laying frame). */
  geometry: StoredGeometry;
  rowOv: RowOverrides;
  /** Frozen geometry of laid ("posé") rows, keyed by row name (e.g. "R08"). */
  laid: Record<string, Row>;
  /**
   * Rows validated as already laid by hand but stock-neutral (e.g. "R03"):
   * their planks count as fresh, but they neither consume nor produce reuse
   * off-cuts (chutes / Sxx). Mutually exclusive with `laid` for a given name.
   */
  validated: string[];
  /** Selected row name, or null. */
  sel: string | null;
  /** Active wizard step: 'plan' (walls), 'pose' (settings) or 'result' (planks). */
  mode: PlanMode;
  /** Active plan-editor tool. */
  tool: PlanTool;
  /** Background grid shown. */
  grid: boolean;
  /** Snap to grid / vertices while editing. */
  magnet: boolean;
  /** Grid step (mm). */
  gridStep: number;
  /** Show row index labels on the plan. */
  rowNums: boolean;
  /** Multi-point selection active (pick several vertices to move together). */
  multi: boolean;
  /** Ids of the vertices currently selected in multi-point mode. */
  selectedVertices: number[];
  /** Id of the obstacle (block) currently selected on the canvas, or null. */
  selObstacle: number | null;
  /** Id of the opening (door/window) currently selected on the canvas, or null. */
  selOpening: number | null;
  /** Transient error shown when an edit would break a locked angle. */
  planError: string | null;
  /** Next block id. */
  seq: number;
  /** Physical off-cuts the user owns, reused first in unlocked rows. */
  stock: StockCut[];
  /** Next stock code counter (monotone, for stable codes). */
  stockSeq: number;
  /** True while restoring from storage (suppresses auto-save). */
  loading: boolean;
  /** Human label of the last save/restore event. */
  saveStatus: string;
  /** Undo stack: past business-state slices (most recent last). */
  past: Tracked[];
  /** Redo stack: undone slices (most recent last). */
  future: Tracked[];

  setField: <K extends keyof PlanForm>(key: K, value: PlanForm[K]) => void;
  addBlock: (patch?: Partial<Block>) => void;
  updateBlock: (id: number, patch: Partial<Block>) => void;
  removeBlock: (id: number) => void;
  /** Add a physical stock off-cut with the next auto code (S01, S02, …). */
  addStock: (patch?: { len?: number; end?: StockEnd }) => void;
  updateStock: (id: number, patch: Partial<Pick<StockCut, 'len' | 'end'>>) => void;
  removeStock: (id: number) => void;
  clearStock: () => void;
  /**
   * Set plank `index` of interval `ivKey` to `len` (mm), materialising the
   * interval from `baselineLens` on first touch. An untouched sibling reflows to
   * keep filling; a shortfall shows as a red void, an excess overflows the wall.
   */
  setPieceLength: (
    ivKey: string,
    index: number,
    len: number,
    baselineLens: number[],
    total: number,
    min: number,
  ) => void;
  /** Return plank `index` of `ivKey` to auto (untouched); drop the override when all-auto. */
  resetPiece: (ivKey: string, index: number, baselineLens: number[], total: number, min: number) => void;
  /** Drop a whole interval's override, back to the computed trame. */
  resetInterval: (ivKey: string) => void;
  resetOverrides: () => void;
  /** Toggle a row's "laid" state, freezing (or releasing) its full geometry. */
  toggleLock: (row: Row) => void;
  /** Toggle a row's stock-neutral "validated" state (laid by hand, stock-neutral). */
  toggleValidated: (name: string) => void;
  unlockAll: () => void;
  setSel: (name: string | null) => void;
  applySnapshot: (snapshot: Snapshot) => void;
  setLoading: (v: boolean) => void;
  setSaveStatus: (s: string) => void;
  /** Revert to the previous history entry. No-op when the undo stack is empty. */
  undo: () => void;
  /** Re-apply the last undone entry. No-op when the redo stack is empty. */
  redo: () => void;
  /** Apply an optimizer result as a single undoable step (revert = one undo). */
  applyOptimization: (patch: Partial<PlanForm>) => void;

  // ── Plan editor (geometry + UI) ──────────────────────────────────────────
  setMode: (mode: PlanMode) => void;
  setTool: (tool: PlanTool) => void;
  toggleGrid: () => void;
  toggleMagnet: () => void;
  setGridStep: (step: number) => void;
  setRowNums: (v: boolean) => void;
  /** Select an obstacle on the canvas (clears any opening selection). */
  setSelObstacle: (id: number | null) => void;
  /** Select an opening on the canvas (clears any obstacle selection). */
  setSelOpening: (id: number | null) => void;
  /** True when any deletable entity (opening, obstacle, vertices) is selected. */
  hasSelection: () => boolean;
  /** Delete the current selection (opening → obstacle → vertices); true if any was removed. */
  deleteSelection: () => boolean;
  /** Move a polygon vertex (coalesced per vertex while dragging). */
  moveVertex: (id: number, x: number, y: number) => void;
  /** Insert a vertex after wall `wallIndex` (edge vertices[wallIndex] → next). */
  insertVertex: (wallIndex: number, x: number, y: number) => void;
  /** Remove a vertex (no-op below 3 vertices). */
  removeVertex: (id: number) => void;
  /**
   * Choose the starting wall (edge index) the first row starts against, and the
   * corner the pose starts from (its end corner when `fromEnd`).
   */
  setStartWall: (wallIndex: number, fromEnd?: boolean) => void;
  /** Add a door/window on a wall (visual only — no effect on the layout). */
  addOpening: (kind: OpeningKind, wallIndex: number, offset: number, width: number) => void;
  updateOpening: (id: number, patch: Partial<Opening>) => void;
  removeOpening: (id: number) => void;
  /** Replace the room outline with a freshly drawn one (openings dropped, obstacles kept). */
  setOutline: (vertices: Vertex[]) => void;
  /** Turn a door into a passage to a new adjoining room (one continuous polygon). */
  addRoomThroughOpening: (id: number) => void;
  /** Set a wall's length by moving its end vertex along the wall direction. */
  setWallLength: (wallIndex: number, len: number) => void;
  /** Rotate the whole polygon rigidly so `wallIndex` becomes horizontal. */
  makeWallHorizontal: (wallIndex: number) => void;
  /** Impose an interior angle at a vertex (reprojects the next vertex) and lock it. */
  setVertexAngle: (id: number, deg: number) => void;
  /** Toggle a vertex's angle lock (captures the current angle when locking). */
  toggleAngleLock: (id: number) => void;
  /** Toggle a wall's length lock (captures the current length when locking). */
  toggleWallLock: (wallIndex: number) => void;
  /** Toggle multi-point mode (turns on → select mode, empty selection). */
  toggleMulti: () => void;
  /** Add/remove a vertex from the multi-point selection. */
  toggleVertexSelection: (id: number) => void;
  /** Select a single vertex (replaces the current selection). */
  selectVertex: (id: number) => void;
  /** Clear the multi-point selection. */
  clearSelection: () => void;
  /** Remove the selected vertices (keeps at least 3). */
  deleteSelected: () => void;
  /** Translate the selected vertices (or all when none selected) by (dx, dy). */
  moveSelectedBy: (dx: number, dy: number) => void;
  /** Reset the room to the default demo rectangle ("Tout effacer"). */
  clearAll: () => void;
}

/** The business-state slice tracked by the undo/redo history (same as persisted). */
export type Tracked = Pick<
  PlanState,
  'form' | 'blocks' | 'geometry' | 'rowOv' | 'laid' | 'validated' | 'seq' | 'stock' | 'stockSeq'
>;

/** Zustand store setter, shared by every slice. */
export type StoreSet = StoreApi<PlanState>['setState'];
/** Zustand store getter, shared by every slice. */
export type StoreGet = StoreApi<PlanState>['getState'];
