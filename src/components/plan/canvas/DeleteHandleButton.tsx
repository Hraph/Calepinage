import { C } from './canvasTheme';

/**
 * A round red "×" button centred on a screen-space anchor, used to delete the
 * selected obstacle or opening from the canvas (the Suppr key also works).
 */
export function DeleteHandleButton({
  x,
  y,
  coarse,
  title,
  onDelete,
}: {
  x: number;
  y: number;
  coarse: boolean;
  title: string;
  onDelete: () => void;
}): JSX.Element {
  const size = coarse ? 32 : 22;
  return (
    <button
      type="button"
      title={title}
      onClick={onDelete}
      style={{
        position: 'absolute',
        left: x - size / 2,
        top: y - size / 2,
        width: size,
        height: size,
        borderRadius: size / 2,
        border: '2px solid #fff',
        background: C.flag,
        color: '#fff',
        cursor: 'pointer',
        fontWeight: 'bold',
        fontSize: 13,
        lineHeight: 1,
        padding: 0,
      }}
    >
      ×
    </button>
  );
}
