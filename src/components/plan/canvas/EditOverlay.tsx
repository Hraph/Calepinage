import type { Pt } from '../../../types/geometry';
import type { Edit } from '../../../types/planView';
import { C } from './canvasTheme';

/**
 * HTML numeric editor overlaid at a wall/angle label's screen position, plus —
 * for the starting wall only — a "↔" button that rotates the whole polygon so
 * that wall becomes horizontal.
 */
export function EditOverlay({
  edit,
  val,
  scale,
  pos,
  isStartWall,
  applyEdit,
  setVal,
  setEdit,
  makeWallHorizontal,
}: {
  edit: Edit;
  val: string;
  scale: number;
  pos: Pt;
  isStartWall: boolean;
  applyEdit: () => void;
  setVal: (v: string) => void;
  setEdit: (e: Edit | null) => void;
  makeWallHorizontal: (ref: number) => void;
}): JSX.Element {
  return (
    <>
      <input
        autoFocus
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') applyEdit();
          if (e.key === 'Escape') setEdit(null);
        }}
        onBlur={applyEdit}
        style={{
          position: 'absolute',
          left: edit.wx * scale + pos.x - 34,
          top: edit.wy * scale + pos.y - 13,
          width: 68,
          fontSize: 13,
          textAlign: 'center',
          border: `1px solid ${C.cote}`,
          borderRadius: 4,
          background: '#16242E',
          color: C.chalk,
        }}
      />

      {edit.kind === 'wall' && isStartWall && (
        <button
          type="button"
          title="Rendre le mur de départ horizontal (fait pivoter tout le plan)"
          // mousedown (not click) + preventDefault so the input keeps focus and
          // doesn't blur-close this button away before the action fires.
          onMouseDown={(e) => {
            e.preventDefault();
            makeWallHorizontal(edit.ref);
            setEdit(null);
          }}
          style={{
            position: 'absolute',
            left: edit.wx * scale + pos.x + 38,
            top: edit.wy * scale + pos.y - 14,
            width: 26,
            height: 26,
            fontSize: 15,
            lineHeight: '24px',
            textAlign: 'center',
            border: `1px solid ${C.cote}`,
            borderRadius: 4,
            background: '#16242E',
            color: C.chalk,
            cursor: 'pointer',
            padding: 0,
          }}
        >
          ↔
        </button>
      )}
    </>
  );
}
