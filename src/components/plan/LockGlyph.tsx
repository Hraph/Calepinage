import { Group, Path, Rect } from 'react-konva';
import { C } from './canvasTheme';

/** A small vector padlock — red & closed when locked, grey & open otherwise. */
export function LockGlyph({
  cx,
  cy,
  size,
  locked,
}: {
  cx: number;
  cy: number;
  size: number;
  locked: boolean;
}): JSX.Element {
  const s = size / 22;
  const color = locked ? C.flag : C.dim;
  return (
    <Group x={cx} y={cy} scaleX={s} scaleY={s} offsetX={11} offsetY={11} listening={false}>
      <Rect x={3} y={10} width={16} height={11} cornerRadius={2} fill={color} listening={false} />
      <Path
        data={locked ? 'M6 10 V7 a5 5 0 0 1 10 0 V10' : 'M6 10 V7 a5 5 0 0 1 10 0'}
        stroke={color}
        strokeWidth={2.4}
        listening={false}
      />
    </Group>
  );
}
