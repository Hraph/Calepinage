import type { Block } from '../../types/engine';
import type { Opening, Pt } from '../../types/geometry';
import { C } from './canvasTheme';
import type { Edit, Size } from '../../types/planView';

interface Seg {
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  mx: number;
  my: number;
  ux: number;
  uy: number;
}

/** HTML overlays layered on top of the Konva Stage (edit input, controls…). */
export function CanvasOverlays({
  edit,
  val,
  scale,
  pos,
  size,
  coarse,
  isStartWall,
  selPillar,
  blocks,
  selOpening,
  openings,
  openingSeg,
  ccw,
  applyEdit,
  setVal,
  setEdit,
  makeWallHorizontal,
  zoom,
  fit,
  removeBlock,
  setSelPillar,
  removeOpening,
  setSelOpening,
}: {
  edit: Edit | null;
  val: string;
  scale: number;
  pos: Pt;
  size: Size;
  coarse: boolean;
  isStartWall: boolean;
  selPillar: number | null;
  blocks: Block[];
  selOpening: number | null;
  openings: Opening[];
  openingSeg: (o: Opening) => Seg;
  ccw: boolean;
  applyEdit: () => void;
  setVal: (v: string) => void;
  setEdit: (e: Edit | null) => void;
  makeWallHorizontal: (ref: number) => void;
  zoom: (f: number) => void;
  fit: (sz: Size) => void;
  removeBlock: (id: number) => void;
  setSelPillar: (id: number | null) => void;
  removeOpening: (id: number) => void;
  setSelOpening: (id: number | null) => void;
}): JSX.Element {
  return (
    <>
      {/* HTML numeric editor overlaid at the label's screen position */}
      {edit && (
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
      )}

      {/* "Make the départ wall horizontal" — rotates the whole polygon rigidly.
          Offered only for the départ wall (the layout's reference edge). */}
      {edit && edit.kind === 'wall' && isStartWall && (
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

      {/* Zoom / fit controls */}
      <div style={{ position: 'absolute', right: 12, bottom: 12, display: 'flex', gap: 4, padding: 4, background: '#16242E', border: `1px solid ${C.rule}`, borderRadius: 10 }}>
        {(
          [
            ['−', () => zoom(1 / 1.2)],
            ['+', () => zoom(1.2)],
            ['⤢', () => fit(size)],
          ] as const
        ).map(([label, fn]) => (
          <button
            key={label}
            type="button"
            onClick={fn}
            style={{ width: coarse ? 40 : 30, height: coarse ? 40 : 30, border: `1px solid ${C.rule}`, borderRadius: 8, background: C.panel2, color: C.chalk, cursor: 'pointer', fontSize: 16 }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Delete button for the selected pillar (Suppr also works). */}
      {selPillar != null &&
        (() => {
          const b = blocks.find((bl) => bl.id === selPillar);
          if (!b) return null;
          return (
            <button
              type="button"
              title="Supprimer le pilier"
              onClick={() => {
                removeBlock(selPillar);
                setSelPillar(null);
              }}
              style={{
                position: 'absolute',
                left: (b.x + b.w) * scale + pos.x - (coarse ? 16 : 11),
                top: b.y * scale + pos.y - (coarse ? 16 : 11),
                width: coarse ? 32 : 22,
                height: coarse ? 32 : 22,
                borderRadius: coarse ? 16 : 11,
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
        })()}

      {/* Delete button for the selected opening — door/window (Suppr also works). */}
      {selOpening != null &&
        (() => {
          const o = openings.find((op) => op.id === selOpening);
          if (!o) return null;
          const g = openingSeg(o);
          // Offset the button off the wall, on the opposite side from the label.
          const nx = -g.uy * (ccw ? 1 : -1);
          const ny = g.ux * (ccw ? 1 : -1);
          const wx = g.mx - nx * 18;
          const wy = g.my - ny * 18;
          return (
            <button
              type="button"
              title={o.kind === 'door' ? 'Supprimer la porte' : 'Supprimer la fenêtre'}
              onClick={() => {
                removeOpening(selOpening);
                setSelOpening(null);
              }}
              style={{
                position: 'absolute',
                left: wx * scale + pos.x - (coarse ? 16 : 11),
                top: wy * scale + pos.y - (coarse ? 16 : 11),
                width: coarse ? 32 : 22,
                height: coarse ? 32 : 22,
                borderRadius: coarse ? 16 : 11,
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
        })()}
    </>
  );
}
