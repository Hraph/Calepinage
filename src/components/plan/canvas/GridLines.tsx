import { Line } from 'react-konva';
import type { Pt } from '../../../types/geometry';
import type { Size } from '../../../types/planView';
import { C } from './canvasTheme';

/** Grid lines covering the visible world, with an adaptive step. */
export function GridLines({
  size,
  pos,
  scale,
  step,
  sw,
}: {
  size: Size;
  pos: Pt;
  scale: number;
  step: number;
  sw: number;
}): JSX.Element {
  const x0 = (0 - pos.x) / scale;
  const y0 = (0 - pos.y) / scale;
  const x1 = (size.w - pos.x) / scale;
  const y1 = (size.h - pos.y) / scale;
  let s = step;
  while ((x1 - x0) / s > 160) s *= 5;
  const lines: JSX.Element[] = [];
  for (let x = Math.ceil(x0 / s) * s; x <= x1; x += s)
    lines.push(<Line key={`gx${x}`} points={[x, y0, x, y1]} stroke={C.rule} strokeWidth={sw * 0.5} listening={false} />);
  for (let y = Math.ceil(y0 / s) * s; y <= y1; y += s)
    lines.push(<Line key={`gy${y}`} points={[x0, y, x1, y]} stroke={C.rule} strokeWidth={sw * 0.5} listening={false} />);
  return <>{lines}</>;
}
