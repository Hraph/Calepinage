import { Circle, Group, Line, Text } from 'react-konva';
import { fmtLen } from '../../../utils/units';
import type { Unit } from '../../../types/units';
import type { DrawTool } from '../../../types/planView';
import { C } from './canvasTheme';

/** "Tracer" tool — the outline being drawn: placed walls, rubber band, live dimensions. */
export function DrawPath({
  draw,
  unit,
  sw,
  font,
  dotR,
  wpx,
}: {
  draw: DrawTool;
  unit: Unit;
  sw: number;
  font: number;
  dotR: number;
  wpx: (px: number) => number;
}): JSX.Element | null {
  const { pts, preview } = draw;
  if (!pts.length) return null;
  const last = pts[pts.length - 1];
  const end = preview?.pt;
  const len = end ? Math.hypot(end.x - last.x, end.y - last.y) : 0;
  const label = draw.val ? `${draw.val} ▸` : fmtLen(len, unit);
  // Angle between the previous wall and the rubber band (0–180°).
  let turn: string | null = null;
  if (end && pts.length >= 2 && len > 0) {
    const prev = pts[pts.length - 2];
    const a1 = Math.atan2(prev.y - last.y, prev.x - last.x);
    const a2 = Math.atan2(end.y - last.y, end.x - last.x);
    const d = Math.abs(((((a2 - a1) * 180) / Math.PI + 540) % 360) - 180);
    turn = `${Math.round(d * 10) / 10}°`;
  }
  const nx = end ? -(end.y - last.y) / (len || 1) : 0;
  const ny = end ? (end.x - last.x) / (len || 1) : 0;
  return (
    <Group listening={false}>
      <Line points={pts.flatMap((p) => [p.x, p.y])} stroke={C.ok} strokeWidth={sw * 2} lineJoin="round" />
      {end && len > 0 && (
        <>
          <Line
            points={[last.x, last.y, end.x, end.y]}
            stroke={C.ok}
            strokeWidth={sw * 1.6}
            dash={[wpx(6), wpx(4)]}
          />
          <Text
            x={(last.x + end.x) / 2 + nx * font * 1.2}
            y={(last.y + end.y) / 2 + ny * font * 1.2}
            text={label}
            fontSize={font}
            fill={C.ok}
            fontStyle="bold"
            offsetX={label.length * font * 0.27}
            offsetY={font / 2}
          />
        </>
      )}
      {turn && (
        <Text x={last.x + font * 0.8} y={last.y - font * 1.6} text={turn} fontSize={font * 0.8} fill={C.dim} />
      )}
      {pts.map((p, i) => (
        <Circle key={i} x={p.x} y={p.y} radius={dotR * (i === 0 ? 1.1 : 0.8)} fill={i === 0 ? C.flag : C.ok} />
      ))}
      {preview?.closing && (
        <Circle x={pts[0].x} y={pts[0].y} radius={dotR * 2.2} stroke={C.flag} strokeWidth={sw * 1.5} />
      )}
    </Group>
  );
}
