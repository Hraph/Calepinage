import { SC } from './projection';
import { fmt } from '../../utils/format';
import type { Block } from '../../types/engine';

export interface BlockShapeProps {
  block: Block;
  onMoveStart: (e: React.PointerEvent) => void;
  onSizeStart: (e: React.PointerEvent) => void;
}

/** A placard/setback: draggable body + bottom-right resize handle. */
export function BlockShape({ block: b, onMoveStart, onSizeStart }: BlockShapeProps): JSX.Element {
  return (
    <g>
      <rect
        className="blk"
        data-id={b.id}
        x={b.x}
        y={b.y}
        width={b.w}
        height={b.h}
        fill="var(--panel2)"
        fillOpacity={0.93}
        stroke="var(--dim)"
        strokeWidth={SC * 1.6}
        strokeDasharray="60 40"
        onPointerDown={onMoveStart}
      />
      <text x={b.x + b.w / 2} y={b.y + b.h / 2 - 10} fill="var(--dim)" fontSize={105} textAnchor="middle" pointerEvents="none">
        {b.nm.toUpperCase()}
      </text>
      <text x={b.x + b.w / 2} y={b.y + b.h / 2 + 120} fill="var(--dim)" fontSize={88} textAnchor="middle" pointerEvents="none">
        {fmt(b.w)} × {fmt(b.h)}
      </text>
      <rect
        className="hdl"
        data-id={b.id}
        data-mode="size"
        x={b.x + b.w - 110}
        y={b.y + b.h - 110}
        width={110}
        height={110}
        fill="var(--cote)"
        onPointerDown={onSizeStart}
      />
    </g>
  );
}
