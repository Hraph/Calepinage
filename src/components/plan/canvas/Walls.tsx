import { Group, Line, Text } from 'react-konva';
import { fmtLen } from '../../../utils/units';
import type { Unit } from '../../../types/units';
import type { Vertex } from '../../../types/geometry';
import { C } from './canvasTheme';
import { LockGlyph } from './LockGlyph';

/** Walls: one line per edge + a display-only length label and lock glyph. */
export function Walls({
  verts,
  n,
  ccw,
  startWall,
  hover,
  sw,
  font,
  unit,
}: {
  verts: Vertex[];
  n: number;
  ccw: boolean;
  startWall: number;
  hover: string | null;
  sw: number;
  font: number;
  unit: Unit;
}): JSX.Element {
  return (
    <>
      {verts.map((a, i) => {
        const b = verts[(i + 1) % n];
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const len = Math.round(Math.hypot(b.x - a.x, b.y - a.y));
        let nx = -(b.y - a.y);
        let ny = b.x - a.x;
        const nl = Math.hypot(nx, ny) || 1;
        nx = (nx / nl) * (ccw ? 1 : -1);
        ny = (ny / nl) * (ccw ? 1 : -1);
        const isStart = startWall % n === i;
        const hovered = hover === `wall:${i}`;
        const lenLocked = a.lenLock != null;
        const label = fmtLen(len, unit);
        return (
          <Group key={`wall${i}`}>
            <Line
              points={[a.x, a.y, b.x, b.y]}
              stroke={isStart ? C.flag : hovered ? '#fff' : C.chalk}
              strokeWidth={isStart || hovered ? sw * 3 : sw * 1.6}
              lineCap="round"
              listening={false}
            />
            <Text
              x={mid.x + nx * font * 1.2}
              y={mid.y + ny * font * 1.2}
              text={label}
              fontSize={font}
              fill={hovered ? '#fff' : lenLocked ? C.flag : C.chalk}
              fontStyle={hovered || lenLocked ? 'bold' : 'normal'}
              offsetX={label.length * font * 0.27}
              offsetY={font / 2}
              listening={false}
            />
            <LockGlyph
              cx={mid.x + nx * font * 1.2 + label.length * font * 0.27 + font}
              cy={mid.y + ny * font * 1.2}
              size={font * (hover === `wlock:${i}` ? 1.35 : 1.1)}
              locked={lenLocked}
            />
            {isStart && (
              <Text
                x={mid.x - nx * font * 1.6}
                y={mid.y - ny * font * 1.6}
                text="DÉPART"
                fontSize={font}
                fontStyle="bold"
                fill={C.flag}
                offsetX={font * 1.7}
                offsetY={font / 2}
                listening={false}
              />
            )}
          </Group>
        );
      })}
    </>
  );
}
