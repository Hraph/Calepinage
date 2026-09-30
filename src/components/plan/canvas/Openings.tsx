import { Arc, Group, Line, Text } from 'react-konva';
import { fmtLen } from '../../../utils/units';
import type { Unit } from '../../../types/units';
import type { Opening } from '../../../types/geometry';
import type { Seg } from '../../../types/planView';
import { C } from './canvasTheme';
import { openingLabelPos } from './canvasLabels';

/** Openings (doors / windows) — visual only; clicking one edits its width. */
export function Openings({
  openings,
  seg,
  selOpening,
  hover,
  ccw,
  sw,
  font,
  unit,
}: {
  openings: Opening[];
  seg: (o: Opening) => Seg;
  selOpening: number | null;
  hover: string | null;
  ccw: boolean;
  sw: number;
  font: number;
  unit: Unit;
}): JSX.Element {
  return (
    <>
      {openings.map((o) => {
        const g = seg(o);
        const sel = selOpening === o.id;
        const hov = hover === `op:${o.id}`;
        const col = o.kind === 'door' ? C.ok : C.cote;
        const nx = -g.uy * (ccw ? 1 : -1);
        const ny = g.ux * (ccw ? 1 : -1);
        const { lx, ly } = openingLabelPos(g, ccw, font);
        return (
          <Group key={`op${o.id}`} listening={false}>
            {/* Cut the wall visually, then draw the opening span. */}
            <Line points={[g.sx, g.sy, g.ex, g.ey]} stroke={C.panel2} strokeWidth={sw * 4.5} />
            <Line
              points={[g.sx, g.sy, g.ex, g.ey]}
              stroke={sel ? '#fff' : col}
              strokeWidth={sel || hov ? sw * 3 : sw * 2}
            />
            {o.kind === 'door' ? (
              <Arc
                x={g.sx}
                y={g.sy}
                innerRadius={0}
                outerRadius={o.width}
                angle={90}
                rotation={(Math.atan2(g.uy, g.ux) * 180) / Math.PI}
                stroke={col}
                strokeWidth={sw}
              />
            ) : (
              <Line
                points={[
                  g.sx + nx * o.width * 0.16,
                  g.sy + ny * o.width * 0.16,
                  g.ex + nx * o.width * 0.16,
                  g.ey + ny * o.width * 0.16,
                ]}
                stroke={col}
                strokeWidth={sw}
              />
            )}
            <Text
              x={lx}
              y={ly}
              text={`${o.kind === 'door' ? 'Porte' : 'Fenêtre'} ${fmtLen(o.width, unit)}`}
              fontSize={font * 0.72}
              fill={col}
              align="center"
              offsetX={font * 2.4}
              offsetY={font / 2}
            />
          </Group>
        );
      })}
    </>
  );
}
