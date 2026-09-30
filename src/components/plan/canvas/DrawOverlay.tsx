import type { DrawTool } from '../../../types/planView';
import type { Unit } from '../../../types/units';
import { C } from './canvasTheme';

const btn: React.CSSProperties = {
  border: `1px solid ${C.cote}`,
  borderRadius: 6,
  background: 'transparent',
  color: C.chalk,
  fontSize: 12,
  padding: '3px 8px',
  cursor: 'pointer',
};

/**
 * HTML side of the "Tracer" tool: a hint bar with the typed length field (also
 * the way to type on touch devices) and close / undo / cancel buttons.
 */
export function DrawOverlay({ draw, unit }: { draw: DrawTool; unit: Unit }): JSX.Element {
  const n = draw.pts.length;
  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        bottom: 64,
        transform: 'translateX(-50%)',
        maxWidth: 'calc(100% - 24px)',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        padding: '8px 12px',
        borderRadius: 10,
        background: '#16242E',
        border: `1px solid ${C.cote}`,
        color: C.chalk,
        fontSize: 12,
        boxShadow: '0 8px 24px rgba(0,0,0,.35)',
        zIndex: 20,
      }}
    >
      {n === 0 ? (
        <span>Tracer : cliquez pour poser le premier point.</span>
      ) : (
        <>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            Longueur
            <input
              value={draw.val}
              inputMode="decimal"
              placeholder={unit}
              onChange={(e) => draw.setVal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') draw.place();
                if (e.key === 'Escape') draw.cancel();
              }}
              style={{
                width: 72,
                textAlign: 'center',
                fontSize: 13,
                border: `1px solid ${C.cote}`,
                borderRadius: 4,
                background: C.panel2,
                color: C.chalk,
              }}
            />
          </label>
          <span style={{ color: C.dim }}>Entrée pose le mur · point rouge = fermer</span>
          <button type="button" style={btn} onClick={draw.undoPoint}>
            ↶ Point
          </button>
          <button type="button" style={btn} disabled={n < 3} onClick={draw.finish}>
            Fermer
          </button>
          <button type="button" style={btn} onClick={draw.cancel}>
            Annuler
          </button>
        </>
      )}
    </div>
  );
}
