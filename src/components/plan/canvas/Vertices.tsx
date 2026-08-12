import { Circle } from 'react-konva';
import type { Vertex } from '../../../types/geometry';
import { C } from './canvasTheme';

/** Vertices — display only; interaction is handled at the Stage. */
export function Vertices({
  verts,
  selectedVertices,
  hover,
  dotR,
  sw,
}: {
  verts: Vertex[];
  selectedVertices: number[];
  hover: string | null;
  dotR: number;
  sw: number;
}): JSX.Element {
  return (
    <>
      {verts.map((v) => {
        const selected = selectedVertices.includes(v.id);
        return (
          <Circle
            key={`v${v.id}`}
            x={v.x}
            y={v.y}
            radius={(selected ? dotR * 1.7 : dotR) * (hover === `v:${v.id}` ? 1.4 : 1)}
            fill={selected ? C.sel : C.cote}
            stroke={selected || hover === `v:${v.id}` ? '#fff' : C.chalk}
            strokeWidth={selected || hover === `v:${v.id}` ? sw * 1.5 : sw}
            listening={false}
          />
        );
      })}
    </>
  );
}
