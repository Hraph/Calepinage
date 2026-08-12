import type { MouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import type { LayoutResult, Piece } from './engine';
import type { CutFlag } from './cut';
import type { PlanTool } from './plan';
import type { Px } from './planView';

export interface PlankProps {
  x: number;
  y: number;
  w: number;
  h: number;
  tone: string;
  dataKey: string;
  selected: boolean;
  /** Row validated as laid ("posé") — tinted green and pinned. */
  laid: boolean;
  /** Row validated by hand but stock-neutral — tinted amber and pinned. */
  validated: boolean;
  ripped: boolean;
  reuse: boolean;
  /** Cut from a user-supplied physical stock off-cut — distinct tint + code. */
  stockReuse: boolean;
  /** Off-cut code shown for a stock reuse (e.g. "S02"). */
  code?: string | null;
  /** Show the ↻ glyph in the centre (reuse without per-plank labels). */
  showReuseSymbol: boolean;
  /** Quality breach (small/narrow cut) — tinted red when set. */
  flag?: CutFlag;
  /** SVG polygon points for a bevelled (slanted-wall) cut; rect when absent. */
  points?: string;
  onSelect: () => void;
  onEdit: (e: MouseEvent) => void;
}

export interface PhaseHandleProps {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  hitX: number;
  hitY: number;
  hitW: number;
  hitH: number;
  dataKey: string;
  color: string;
  /** Locked (laid) rows show a ✓ and cannot be dragged. */
  locked: boolean;
  onStart: (e: ReactPointerEvent) => void;
}

export interface DimensionsProps {
  d: LayoutResult;
  px: Px;
}

export interface PlanSvgProps {
  d: LayoutResult;
  /** Open the inline editor for a row at screen coordinates, for the clicked plank. */
  onEdit: (key: string, x: number, y: number, piece: Piece) => void;
}

export interface PlankEditorPopoverProps {
  d: LayoutResult;
  /** Row name being edited (e.g. "R08"). */
  editKey: string;
  /** The double-clicked plank, for the end-profile schematic. */
  piece: Piece;
  onClose: () => void;
}

export interface EditorState {
  key: string;
  x: number;
  y: number;
  piece: Piece;
}

export type Item =
  | { kind: 'tool'; tool: PlanTool; icon: string; label: string }
  | { kind: 'action'; id: string; icon: string; label: string }
  | { kind: 'sep' };
