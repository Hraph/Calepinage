import { C } from './canvasTheme';
import type { Size } from '../../../types/planView';

/** Zoom in / out / fit-to-content buttons, docked bottom-right of the canvas. */
export function ZoomControls({
  coarse,
  size,
  zoom,
  fit,
}: {
  coarse: boolean;
  size: Size;
  zoom: (f: number) => void;
  fit: (sz: Size) => void;
}): JSX.Element {
  const s = coarse ? 40 : 30;
  return (
    <div style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', bottom: 12, display: 'flex', gap: 4, padding: 4, background: '#16242E', border: `1px solid ${C.rule}`, borderRadius: 10 }}>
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
          style={{ width: s, height: s, border: `1px solid ${C.rule}`, borderRadius: 8, background: C.panel2, color: C.chalk, cursor: 'pointer', fontSize: 16 }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
