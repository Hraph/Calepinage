import type { CutType } from './engine';
import type { Snapshot } from './snapshot';

/** An untrusted snapshot payload (from storage or an imported file) being migrated. */
export type RawSnapshot = Record<string, unknown>;

export interface ExportRoomInfo {
  width: number;
  depth: number;
  perimeterGap: number;
}

export interface ExportPlankInfo {
  length: number;
  width: number;
  minCutLength: number;
}

export interface ExportLayingInfo {
  firstRowAgainst: string;
  lengthsStart: string;
  mode: string;
  /** Constant offset (mm), or null in balanced mode. */
  offset: number | null;
  symmetricDistribution: boolean;
  adjustmentStep: number;
}

export interface ExportBlock {
  name: string;
  x: number;
  y: number;
  width: number;
  depth: number;
}

/** Off-cut produced when cutting a segment. */
export interface ExportOffcut {
  length: number;
  type: CutType;
  destination: string;
}

export interface ExportSegment {
  length: number;
  origin: string;
  offcutProduced: ExportOffcut | null;
}

export interface ExportInterval {
  length: number;
  /** First-piece length (position of the first joint), or null. */
  firstPiece: number | null;
  pieces: ExportSegment[];
}

export interface ExportRow {
  name: string;
  width: number;
  ripped: boolean;
  manuallyAdjusted: boolean;
  intervals: ExportInterval[];
}

export interface ExportOffcutLog {
  origin: string | undefined;
  length: number;
  type: CutType;
  reCut: boolean;
  destination: string;
}

export interface ExportTakeoff {
  newPlanks: number;
  cutsFromOffcuts: number;
  laidArea: number;
  purchasedArea: number;
  wastePct: number;
  unusedOffcuts: { count: number; linearMeters: number };
  tooShortOffcutsLinearMeters: number;
  minJointStagger: number;
  smallestCut: number;
  edgeRowWidth: number;
  rowSumCheck: string;
}

/** Full, typed exchange document produced by `ExportService`. */
export interface ExportDocument {
  format: string;
  version: number;
  date: string;
  /** Display unit chosen in the app ('mm' | 'cm'). */
  unit: string;
  /** Unit of the numeric length values in this document (always 'mm'). */
  valueUnit: string;
  room: ExportRoomInfo;
  plank: ExportPlankInfo;
  laying: ExportLayingInfo;
  blocks: ExportBlock[];
  rows: ExportRow[];
  offcuts: ExportOffcutLog[];
  takeoff: ExportTakeoff;
  /** Machine state for a faithful round-trip re-import. */
  _state: Snapshot;
}

/** Result of a successful import. */
export interface ImportResult {
  snapshot: Snapshot;
  /** ISO export date, when present in the document. */
  date?: string;
  /** Declared version of the source document (best-effort). */
  sourceVersion: number;
}
