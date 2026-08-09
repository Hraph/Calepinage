import { SC } from './projection';
import { fmt } from '../../utils/format';
import type { Block } from '../../types/engine';

/** Which corner of a block a resize drag grabs. */
export type Corner = 'nw' | 'ne' | 'sw' | 'se';

export interface BlockShapeProps {
  block: Block;
  onMoveStart: (e: React.PointerEvent) => void;
  onSizeStart: (e: React.PointerEvent, corner: Corner) => void;
}

/** Resize-handle side length, in mm (plan frame). */
const HS = 110;

/** A placard/setback: draggable body + a resize handle on each corner. */
export function BlockShape({ block: b, onMoveStart, onSizeStart }: BlockShapeProps): JSX.Element {
  const handles: Array<{ c: Corner; x: number; y: number }> = [
    { c: 'nw', x: b.x, y: b.y },
    { c: 'ne', x: b.x + b.w - HS, y: b.y },
    { c: 'sw', x: b.x, y: b.y + b.h - HS },
    { c: 'se', x: b.x + b.w - HS, y: b.y + b.h - HS },
  ];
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
      {handles.map(({ c, x, y }) => (
        <rect
          key={c}
          className={c === 'ne' || c === 'sw' ? 'hdl nesw' : 'hdl'}
          data-id={b.id}
          data-mode="size"
          data-corner={c}
          x={x}
          y={y}
          width={HS}
          height={HS}
          fill="var(--cote)"
          onPointerDown={(e) => onSizeStart(e, c)}
        />
      ))}
    </g>
  );
}
