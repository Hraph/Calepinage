import { usePlanStore } from '../../../store/usePlanStore';
import { ToolbarIcon } from '../toolbar/ToolbarIcon';
import { C } from './canvasTheme';
import { ZOOM_MAX, ZOOM_MIN } from './useCanvasViewport';
import type { Size } from '../../../types/planView';

const LOG_MIN = Math.log(ZOOM_MIN);
const LOG_SPAN = Math.log(ZOOM_MAX) - LOG_MIN;

/** Zoom out / slider / in + fit-to-content, docked bottom-right of the canvas. */
export function ZoomControls({
  coarse,
  size,
  scale,
  zoom,
  setZoom,
  fit,
}: {
  coarse: boolean;
  size: Size;
  scale: number;
  zoom: (f: number) => void;
  setZoom: (ns: number) => void;
  fit: (sz: Size) => void;
}): JSX.Element {
  const tool = usePlanStore((st) => st.tool);
  const setTool = usePlanStore((st) => st.setTool);
  const moveActive = tool === 'move';

  const s = coarse ? 40 : 30;
  const icon = s * 0.6;
  // Log-scaled slider position: 0 at ZOOM_MIN, 1 at ZOOM_MAX.
  const t = Math.min(1, Math.max(0, (Math.log(scale) - LOG_MIN) / LOG_SPAN));

  const btn: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: s,
    height: s,
    padding: 0,
    border: `1px solid ${C.rule}`,
    borderRadius: 8,
    background: C.panel2,
    color: C.chalk,
    cursor: 'pointer',
  };

  return (
    <div style={{ position: 'absolute', right: 12, bottom: 12, display: 'flex', alignItems: 'center', gap: 6, padding: 4, background: '#16242E', border: `1px solid ${C.rule}`, borderRadius: 10 }}>
      <button type="button" onClick={() => zoom(1 / 1.2)} aria-label="zoom-out" style={btn}>
        <Icon kind="zoom-out" size={icon} />
      </button>
      <input
        type="range"
        min={0}
        max={1}
        step={0.001}
        value={t}
        aria-label="Zoom"
        onChange={(e) => setZoom(Math.exp(LOG_MIN + Number(e.target.value) * LOG_SPAN))}
        style={{ width: coarse ? 140 : 110, accentColor: C.cote, cursor: 'pointer' }}
      />
      <button type="button" onClick={() => zoom(1.2)} aria-label="zoom-in" style={btn}>
        <Icon kind="zoom-in" size={icon} />
      </button>
      <button type="button" onClick={() => fit(size)} aria-label="fit" style={btn}>
        <Icon kind="fit" size={icon} />
      </button>
      <button
        type="button"
        onClick={() => setTool(moveActive ? 'select' : 'move')}
        aria-label="Déplacer"
        aria-pressed={moveActive}
        title="Déplacer"
        style={moveActive ? { ...btn, background: C.cote, borderColor: C.cote, color: '#fff' } : btn}
      >
        <ToolbarIcon name="move" />
      </button>
    </div>
  );
}

function Icon({ kind, size }: { kind: 'zoom-in' | 'zoom-out' | 'fit'; size: number }): JSX.Element {
  const common = { style: { width: size, height: size, display: 'block', flex: 'none' }, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  if (kind === 'fit') {
    return (
      <svg {...common}>
        <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <line x1="5" y1="12" x2="19" y2="12" />
      {kind === 'zoom-in' && <line x1="12" y1="5" x2="12" y2="19" />}
    </svg>
  );
}
