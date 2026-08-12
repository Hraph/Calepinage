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
  const icon = s * 0.6;
  return (
    <div style={{ position: 'absolute', right: 12, bottom: 12, display: 'flex', gap: 4, padding: 4, background: '#16242E', border: `1px solid ${C.rule}`, borderRadius: 10 }}>
      {(
        [
          ['zoom-out', () => zoom(1 / 1.2)],
          ['zoom-in', () => zoom(1.2)],
          ['fit', () => fit(size)],
        ] as const
      ).map(([label, fn]) => (
        <button
          key={label}
          type="button"
          onClick={fn}
          aria-label={label}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: s, height: s, padding: 0, border: `1px solid ${C.rule}`, borderRadius: 8, background: C.panel2, color: C.chalk, cursor: 'pointer' }}
        >
          <Icon kind={label} size={icon} />
        </button>
      ))}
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
