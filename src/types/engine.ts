import type { PlankCut } from './plankCut';

/** End-joint handling mode. */
export type Mode = 'bal' | 'const';

/**
 * Reusable off-cut type:
 * - `R`: intact downstream tongue — can start a row;
 * - `L`: intact upstream groove — can finish a row;
 * - `X`: two raw ends — only usable for an isolated strip.
 */
export type CutType = 'R' | 'L' | 'X';

/**
 * Intact end of a user-supplied physical off-cut, mapped onto `CutType`:
 * `male → R` (starts a row), `female → L` (finishes a row), `none → X`.
 */
export type StockEnd = 'male' | 'female' | 'none';

/** A physical off-cut the user already owns, entered by hand and reused first. */
export interface StockCut {
  /** Stable internal id. */
  id: number;
  /** Human code shown everywhere (e.g. "S01"), stable across edits. */
  code: string;
  /** Length (mm). */
  len: number;
  /** Intact end — mapped onto a `CutType`. */
  end: StockEnd;
}

/** Placard or setback on the plan (dimensions in mm, room frame). */
export interface Block {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  nm: string;
}

/** One user-edited plank inside an interval override. */
export interface PieceOverride {
  /** User-set length (mm). */
  len: number;
  /** Manually set by the user (`true`) vs auto-filled flex piece (`false`). */
  touched: boolean;
}

/**
 * Manual per-interval override: the ordered pieces of one "row:interval". When
 * present, the engine lays these lengths verbatim instead of computing the trame
 * from a single first-joint position. A trailing shortfall shows as a red void;
 * an excess overflows past the wall.
 */
export type IvOverride = PieceOverride[];

/** Manual per-row trame overrides, keyed by "row:interval". */
export type RowOverrides = Record<string, IvOverride>;

/**
 * Engine input state, derived from the form.
 * `LayoutEngine.compute` only needs these fields — no DOM access.
 */
export interface EngineState {
  /**
   * The room floor polygon expressed in the laying frame (u,v), normalised so
   * its bounding box starts at the origin and spans `U × V`. The engine carves
   * each row band against it. A rectangular room is `[0,0]→[U,0]→[U,V]→[0,V]`.
   */
  polyLay: import('./geometry/Pt').Pt[];
  /** Gross room floor area (mm²), before deducting obstacles — used for `surf`. */
  surfGross: number;
  /** Room polygon bbox min (mm): blocks are normalised by it to match `polyLay`. */
  originX: number;
  originY: number;
  /** Plank length (mm). */
  L: number;
  /** Plank width (mm). */
  W: number;
  /** Room width (mm). */
  roomW: number;
  /** Room depth (mm). */
  roomD: number;
  /** Perimeter expansion gap (mm). */
  gap: number;
  /** Do the planks run along the plan's horizontal axis? */
  uHoriz: boolean;
  mode: Mode;
  /** Minimum cut length (mm), configurable floor. */
  MIN: number;
  /** First row against the opposite wall (flip along V). */
  flipV: boolean;
  /** Lengths start flipped (along U). */
  flipU: boolean;
  /** Constant offset between rows (mm), `const` mode. */
  step: number;
  /** First-row recalibration (mm). */
  seed: number;
  /** Symmetric width distribution. */
  sym: boolean;
  /** Row grid shift across the width (mm): the first row is ripped by this amount. */
  rowShift: number;
  /** Never recut a row's own off-cut inside that same row (offcut feeds a later row). */
  avoidSelfReuse: boolean;
  /** Usable laying length (mm). */
  U: number;
  /** Total width to cover with rows (mm). */
  V: number;
}

/** Off-cut logged during the computation (produced or consumed). */
export interface Cut {
  len: number;
  type: CutType;
  /** Row the off-cut came from. */
  fromRow?: string;
  /** Row that reused the off-cut, or `null` if in stock. */
  usedBy?: string | null;
  /** Off-cut from a second re-cut. */
  reCut?: boolean;
  /** Off-cut too short, lost. */
  lostBit?: boolean;
  /** Physical off-cut supplied by the user (not produced by the computation). */
  stock?: boolean;
  /** Code of the originating stock off-cut (e.g. "S02"). */
  code?: string;
}

/** A short end (or long edge) as it appears once laid: a tongue, a groove, or a
 *  raw saw cut, tagged with the fixed compass letter of the physical edge there. */
export type EndFace = 'male' | 'female' | 'cut';

/** One edge of a laid plank, placed on a plan-screen side. */
export interface PlankEdge {
  /** `long` = a long edge (tongue/groove side), `short` = a short end. */
  kind: 'long' | 'short';
  /** Fixed compass letter of the physical edge there. */
  compass: 'N' | 'S' | 'E' | 'W';
  /** Joint gender; `cut` only for a raw-cut short end (long edges never cut). */
  face: EndFace;
}

/**
 * The four faces of a laid plank, placed on the plan's SCREEN sides (top/bottom/
 * left/right) — frozen by the engine so the schematic matches the plan with no
 * head-twisting. For a plank running horizontally in the plan the long edges are
 * top/bottom and the short ends left/right; for a vertical plank it is the
 * reverse (the view reads `left.kind` to know which way to draw it).
 */
export interface PlankFaces {
  top: PlankEdge;
  bottom: PlankEdge;
  left: PlankEdge;
  right: PlankEdge;
}

/** A piece (plank segment) laid within a row. */
export interface Piece {
  /** Start offset along the row (mm). */
  u: number;
  /** Piece length (mm). */
  len: number;
  src: 'new' | 'offcut';
  /** Origin row if taken from an off-cut, or stock code if from user stock. */
  from: string | null;
  /** Piece cut from a user-supplied stock off-cut. */
  fromStock?: boolean;
  first: boolean;
  last: boolean;
  segs: number;
  /** Plank faces (tongue/groove/cut per edge), oriented as laid — see `PlankFaces`. */
  faces: PlankFaces;
  /** Off-cut produced when cutting this piece, if any. */
  prod: Cut | null;
  /** Interval index the piece belongs to. */
  iv: number;
  /**
   * Bevel (angled/miter end) when a piece's start or end lands on a slanted wall:
   * the u of its start/end edges at the row's v0 (`s0`/`e0`) and v1 (`s1`/`e1`)
   * borders. Corners run (s0,v0)→(e0,v0)→(e1,v1)→(s1,v1). Absent ⇒ plain square
   * cut. The renderer overshoots these to fill any shape (clipped to the outline);
   * the popover reads the edge shift to draw the bevel and its cut angle.
   */
  bevel?: { s0: number; s1: number; e0: number; e1: number };
  /**
   * Render+measurement geometry, computed by the engine so the views stay thin
   * renderers (footprint clipped to the outline, end widths/lengths, cut angle).
   * Optional because pieces are persisted inside laid-row snapshots; it is ALWAYS
   * recomputed by `compute` (a post-pass over every row) and never trusted from
   * storage. See `domain/plankShape`.
   */
  cut?: PlankCut;
}

/**
 * A non-full piece awaiting a reuse decision (resolved by `resolveReuse`).
 * `role` drives which off-cut ends fit (and the tronçon's direction); `ivKey`
 * groups a tronçon's first & last together; `ripped` marks a rip-cut edge row.
 */
export interface Slot {
  piece: Piece;
  row: string;
  need: number;
  role: 'first' | 'last' | 'single';
  ivKey: string;
  ripped: boolean;
}

/** Reuse resolution outcome fed back into the engine's accounting. */
export interface ReuseResult {
  /** Full off-cut log (existing pool + every generated leftover). */
  cuts: Cut[];
  /** Pieces satisfied from an off-cut (phase-2 contribution). */
  reused: number;
  /** Fresh planks consumed by reuse slots (phase-2 contribution). */
  fresh: number;
  /** Length lost to too-short leftovers (phase-2 contribution), in mm. */
  lost: number;
}

/** Trame info for one interval of a row. */
export interface IvInfo {
  a: number;
  c: number;
  total: number;
  /** First-piece length (position of the first joint), or `null`. */
  f: number | null;
  key: string;
  manual: boolean;
  /** Actual per-piece lengths as laid (mm), in order. */
  lens: number[];
  /** Whether each piece was manually set by the user (parallel to `lens`). */
  touched: boolean[];
  /** Trailing under-fill length shown as a red void (mm); 0 if none. */
  gap: number;
  /** Amount the pieces overflow past the wall `c` (mm); 0 if none. */
  overflow: number;
}

/** A row of planks. */
export interface Row {
  v0: number;
  w: number;
  ripped: boolean;
  pieces: Piece[];
  ivs: IvInfo[];
  name: string;
}

/**
 * An uncovered strip on a laid (frozen) row: the current geometry (moved
 * placard, out-of-square wall) exposes floor the frozen planks no longer cover.
 */
export interface VoidRect {
  /** Name of the laid row this void belongs to. */
  name: string;
  /** Start offset along the row (mm). */
  u: number;
  /** Void length (mm). */
  len: number;
  /** Row start along V (mm). */
  v0: number;
  /** Row width (mm). */
  w: number;
}

/** Full engine result: the input state enriched with the computation. */
export interface LayoutResult extends EngineState {
  widths: number[];
  rows: Row[];
  /** Number of new planks to buy. */
  planks: number;
  /** Number of cuts taken from an off-cut. */
  reused: number;
  /** Laid surface (m²). */
  posed: number;
  /** Planks notched around a placard. */
  notched: number;
  /** Cuts forced by geometry (strip < MIN). */
  forced: number;
  /** Rip loss (m²). */
  ripLoss: number;
  /** Length of too-short off-cuts lost (mm). */
  lost: number;
  cuts: Cut[];
  /** Off-cuts still in stock at end of laying. */
  stock: Cut[];
  /** Uncovered strips on laid rows (moved placard / out-of-square wall). */
  voids: VoidRect[];
  /** Representative ripped-row width (mm). */
  edge: number;
  /** Room surface excluding blocks (m²). */
  surf: number;
  /** Smallest end cut (mm). */
  minBout: number;
  /** Smallest gap between neighbouring joints (mm). */
  minGap: number;
}
