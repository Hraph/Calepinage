import { SC } from './projection';

export interface PlankProps {
  x: number;
  y: number;
  w: number;
  h: number;
  tone: string;
  dataKey: string;
  selected: boolean;
  ripped: boolean;
  reuse: boolean;
  /** Show the ↻ glyph in the centre (reuse without per-plank labels). */
  showReuseSymbol: boolean;
  onSelect: () => void;
}

/** A single plank segment: base rect + optional rip hatch / reuse marker. */
export function Plank(props: PlankProps): JSX.Element {
  const { x, y, w, h, tone, dataKey, selected, ripped, reuse, showReuseSymbol, onSelect } = props;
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
        stroke={selected ? 'var(--cote)' : '#0F1A21'}
        strokeWidth={selected ? SC * 2.5 : SC}
        onPointerDown={onSelect}
      />
      {ripped && <rect x={x} y={y} width={w} height={h} fill="url(#hatch)" />}
      {reuse && (
        <rect
          x={x + SC * 1.5}
          y={y + SC * 1.5}
          width={w - SC * 3}
          height={h - SC * 3}
          fill="url(#reuse)"
          stroke="var(--ok)"
          strokeWidth={SC * 2.2}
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
