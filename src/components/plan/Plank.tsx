import type { MouseEvent } from 'react';
import { SC } from './projection';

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
  ripped: boolean;
  reuse: boolean;
  /** Show the ↻ glyph in the centre (reuse without per-plank labels). */
  showReuseSymbol: boolean;
  onSelect: () => void;
  onEdit: (e: MouseEvent) => void;
}

/** A single plank segment: base rect + optional rip hatch / reuse / laid marker. */
export function Plank(props: PlankProps): JSX.Element {
  const { x, y, w, h, tone, dataKey, selected, laid, ripped, reuse, showReuseSymbol, onSelect, onEdit } = props;
  const stroke = laid ? 'var(--ok)' : selected ? 'var(--cote)' : '#0F1A21';
  return (
    <>
      <rect
        className="pk"
        data-key={dataKey}
        x={x}
        y={y}
        width={w}
        height={h}
        fill={tone}
        stroke={stroke}
        strokeWidth={selected || laid ? SC * 2.5 : SC}
        onPointerDown={onSelect}
        onDoubleClick={onEdit}
      />
      {ripped && <rect x={x} y={y} width={w} height={h} fill="url(#hatch)" pointerEvents="none" />}
      {laid && <rect x={x} y={y} width={w} height={h} fill="var(--ok)" opacity={0.22} pointerEvents="none" />}
      {reuse && (
        <rect
          x={x + SC * 1.5}
          y={y + SC * 1.5}
          width={w - SC * 3}
          height={h - SC * 3}
          fill="url(#reuse)"
          stroke="var(--ok)"
          strokeWidth={SC * 2.2}
          pointerEvents="none"
        />
      )}
      {showReuseSymbol && (
        <text x={x + w / 2} y={y + h / 2 + 38} fontSize={105} textAnchor="middle" fill="#0B2C1E" pointerEvents="none">
          ↻
        </text>
      )}
    </>
  );
}
