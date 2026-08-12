import { Group, Text } from 'react-konva';
import { interiorAngle } from '../../../domain/geometry';
import type { Vertex } from '../../../types/geometry';
import { C } from './canvasTheme';
import { LockGlyph } from './LockGlyph';

/** Angle labels + lock glyph — display only. */
export function AngleLabels({
  verts,
  n,
  ccw,
  hover,
  font,
}: {
  verts: Vertex[];
  n: number;
  ccw: boolean;
  hover: string | null;
  font: number;
}): JSX.Element {
  return (
    <>
      {verts.map((cur, i) => {
        const prev = verts[(i - 1 + n) % n];
        const next = verts[(i + 1) % n];
        const label = `${interiorAngle(prev, cur, next, ccw).toFixed(1)}°`;
        const locked = cur.angleLock != null;
        let bx = prev.x - cur.x + (next.x - cur.x);
        let by = prev.y - cur.y + (next.y - cur.y);
        const bl = Math.hypot(bx, by) || 1;
        bx /= bl;
        by /= bl;
        const axp = cur.x + bx * font * 2.7;
        const ayp = cur.y + by * font * 2.7;
        return (
          <Group key={`ang${i}`} listening={false}>
            <Text
              x={axp}
              y={ayp}
              text={label}
              fontSize={font * 0.9}
              fontStyle={locked || hover === `ang:${cur.id}` ? 'bold' : 'normal'}
              fill={hover === `ang:${cur.id}` ? '#fff' : locked ? C.flag : C.dim}
              offsetX={label.length * font * 0.9 * 0.27}
              offsetY={font / 2}
            />
            <LockGlyph
              cx={axp + font * 1.8}
              cy={ayp}
              size={font * (hover === `lock:${cur.id}` ? 1.55 : 1.3)}
              locked={locked}
            />
          </Group>
        );
      })}
    </>
  );
}
