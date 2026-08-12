import { Group, Rect, Text } from 'react-konva';
import { fmtLen } from '../../../utils/units';
import type { Unit } from '../../../types/units';
import type { Block } from '../../../types/engine';
import { C } from './canvasTheme';
import type { Corner } from '../../../types/planView';

/** Obstacles (no-placement zones); selected one shows resize handles. */
export function Obstacles({
  blocks,
  selObstacle,
  hover,
  sw,
  dotR,
  font,
  unit,
}: {
  blocks: Block[];
  selObstacle: number | null;
  hover: string | null;
  sw: number;
  dotR: number;
  font: number;
  unit: Unit;
}): JSX.Element {
  return (
    <>
      {blocks.map((b) => {
        const sel = selObstacle === b.id;
        const hov = hover === `pil:${b.id}`;
        const corners: Array<[Corner, number, number]> = [
          ['nw', b.x, b.y],
          ['ne', b.x + b.w, b.y],
          ['se', b.x + b.w, b.y + b.h],
          ['sw', b.x, b.y + b.h],
        ];
        return (
          <Group key={`pil${b.id}`} listening={false}>
            <Rect
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              fill="rgba(255,107,79,0.10)"
              stroke={sel || hov ? C.flag : C.dim}
              strokeWidth={sel ? sw * 2.2 : sw * 1.3}
              dash={[dotR * 1.6, dotR * 1.2]}
            />
            <Text
              x={b.x + font * 0.4}
              y={b.y + font * 0.4}
              text={`${b.nm}\n${fmtLen(b.w, unit, { suffix: false })}×${fmtLen(b.h, unit)}`}
              fontSize={font * 0.82}
              lineHeight={1.25}
              fill={C.chalk}
            />
            {sel &&
              corners.map(([c, cx, cy]) => (
                <Rect
                  key={c}
                  x={cx - dotR}
                  y={cy - dotR}
                  width={dotR * 2}
                  height={dotR * 2}
                  fill={C.flag}
                  stroke="#fff"
                  strokeWidth={sw}
                />
              ))}
          </Group>
        );
      })}
    </>
  );
}
