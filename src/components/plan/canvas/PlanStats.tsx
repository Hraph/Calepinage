import { polygonArea } from '../../../domain/geometry';
import type { Pt } from '../../../types/geometry';
import { C } from './canvasTheme';

/** Surface + perimeter pills, docked top-left of the plan canvas. */
export function PlanStats({ verts }: { verts: Pt[] }): JSX.Element | null {
  const n = verts.length;
  if (n < 3) return null;

  const areaM2 = polygonArea(verts) / 1e6;
  let perimMm = 0;
  for (let i = 0; i < n; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % n];
    perimMm += Math.hypot(b.x - a.x, b.y - a.y);
  }

  const pill: React.CSSProperties = {
    padding: '5px 12px',
    background: C.panel2,
    border: `1px solid ${C.rule}`,
    borderRadius: 999,
    color: C.chalk,
    fontSize: 13,
    fontWeight: 700,
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
  };

  return (
    <div style={{ position: 'absolute', left: 12, top: 12, display: 'flex', gap: 6, pointerEvents: 'none' }}>
      <span style={pill}>{areaM2.toFixed(2)} m²</span>
      <span style={pill}>Périmètre {(perimMm / 1000).toFixed(2)} m</span>
    </div>
  );
}
