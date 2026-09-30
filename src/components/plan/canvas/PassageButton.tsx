import { C } from './canvasTheme';

/**
 * A "+ pièce" pill centred on a screen-space anchor, shown next to a selected
 * door: it extends the plan through the doorway into a new adjoining room so the
 * plank rows run continuously from one room into the other.
 */
export function PassageButton({
  x,
  y,
  coarse,
  onAdd,
}: {
  x: number;
  y: number;
  coarse: boolean;
  onAdd: () => void;
}): JSX.Element {
  const h = coarse ? 32 : 22;
  const w = coarse ? 84 : 68;
  return (
    <button
      type="button"
      title="Ajouter une pièce derrière cette porte (lames continues à travers le passage)"
      onClick={onAdd}
      style={{
        position: 'absolute',
        left: x - w / 2,
        top: y - h / 2,
        width: w,
        height: h,
        borderRadius: h / 2,
        border: '2px solid #fff',
        background: C.ok,
        color: C.panel2,
        cursor: 'pointer',
        fontWeight: 'bold',
        fontSize: 12,
        lineHeight: 1,
        padding: 0,
        whiteSpace: 'nowrap',
      }}
    >
      + pièce
    </button>
  );
}
