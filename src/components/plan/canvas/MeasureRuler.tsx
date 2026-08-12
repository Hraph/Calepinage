import { Circle, Group, Line, Text } from 'react-konva';
import { fmtLen } from '../../../utils/units';
import type { Unit } from '../../../types/units';
import type { Pt } from '../../../types/geometry';
import { C } from './canvasTheme';

/** Measure tool — transient A→B ruler with a distance label. */
export function MeasureRuler({
  measure,
  unit,
  sw,
  font,
  dotR,
  wpx,
}: {
  measure: { a: Pt; b: Pt };
  unit: Unit;
  sw: number;
  font: number;
  dotR: number;
  wpx: (px: number) => number;
}): JSX.Element | null {
  const { a, b } = measure;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 1) return null;
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const label = fmtLen(len, unit);
  let nx = -(b.y - a.y);
  let ny = b.x - a.x;
  const nl = Math.hypot(nx, ny) || 1;
  nx /= nl;
  ny /= nl;
  return (
    <Group listening={false}>
      <Line
        points={[a.x, a.y, b.x, b.y]}
        stroke={C.ok}
        strokeWidth={sw * 1.6}
        dash={[wpx(6), wpx(4)]}
        lineCap="round"
      />
      <Circle x={a.x} y={a.y} radius={dotR} fill={C.ok} />
      <Circle x={b.x} y={b.y} radius={dotR} fill={C.ok} />
      <Text
        x={mid.x + nx * font * 1.2}
        y={mid.y + ny * font * 1.2}
        text={label}
        fontSize={font}
        fill={C.ok}
        fontStyle="bold"
        offsetX={label.length * font * 0.27}
        offsetY={font / 2}
      />
    </Group>
  );
}
