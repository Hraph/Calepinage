import type { PointerEvent as ReactPointerEvent } from 'react';
import { SC } from './projection';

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

/** The draggable bar marking a row's first end-joint. */
export function PhaseHandle(props: PhaseHandleProps): JSX.Element {
  const { x1, y1, x2, y2, hitX, hitY, hitW, hitH, dataKey, color, locked, onStart } = props;
  return (
    <>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={SC * 3} pointerEvents="none" />
      {locked && (
        <text
          x={(x1 + x2) / 2}
          y={(y1 + y2) / 2 + 40}
          fontSize={120}
          textAnchor="middle"
          fill="var(--ok)"
          pointerEvents="none"
        >
          ✓
        </text>
      )}
      <rect
        className="ph"
        data-key={dataKey}
        x={hitX}
        y={hitY}
        width={hitW}
        height={hitH}
        fill="transparent"
        style={{ cursor: locked ? 'not-allowed' : undefined }}
        onPointerDown={locked ? undefined : onStart}
      />
    </>
  );
}
