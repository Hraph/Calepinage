import { edgeText, poly, sideGeom } from './edgeGeometry';
import type { Rect, Side } from '../../../types/planView';
import type { EndFace, Piece, PlankEdge } from '../../../types/engine';

/** A short end: mâle tongue (protruding), femelle groove (recessed) or raw cut (saw-tooth). */
function ShortEnd({ B, side, face }: { B: Rect; side: Side; face: EndFace }): JSX.Element {
  const g = sideGeom(B, side);
  if (face === 'cut') {
    const n = 8;
    const pts: number[][] = [];
    for (let i = 0; i <= n; i++) {
      const t = -g.len / 2 + (g.len * i) / n;
      const jag = i % 2 === 1 ? 6 : 0; // teeth bite INTO the body
      pts.push([g.cx + g.tx * t - g.nx * jag, g.cy + g.ty * t - g.ny * jag]);
    }
    return <polyline points={poly(pts)} fill="none" stroke="var(--rule)" strokeWidth={2} />;
  }
  const hs = Math.min(11, g.len * 0.32);
  const d = face === 'male' ? 14 : -13; // outward tongue vs inward socket
  const p1 = [g.cx + g.tx * hs, g.cy + g.ty * hs];
  const p2 = [g.cx - g.tx * hs, g.cy - g.ty * hs];
  return (
    <polygon
      points={poly([p1, p2, [p2[0] + g.nx * d, p2[1] + g.ny * d], [p1[0] + g.nx * d, p1[1] + g.ny * d]])}
      fill={face === 'male' ? 'var(--oak-c)' : 'var(--panel)'}
      stroke="var(--rule)"
    />
  );
}

/** A long edge: mâle tongue (protruding strip) or femelle groove (recessed strip). */
function LongEdge({ B, side, gender }: { B: Rect; side: Side; gender: 'male' | 'female' }): JSX.Element {
  const g = sideGeom(B, side);
  const half = g.len / 2 - 10;
  const d = gender === 'male' ? 5 : -4;
  const p1 = [g.cx + g.tx * half, g.cy + g.ty * half];
  const p2 = [g.cx - g.tx * half, g.cy - g.ty * half];
  return (
    <polygon
      points={poly([p1, p2, [p2[0] + g.nx * d, p2[1] + g.ny * d], [p1[0] + g.nx * d, p1[1] + g.ny * d]])}
      fill={gender === 'male' ? 'var(--oak-c)' : 'var(--panel)'}
      stroke={gender === 'male' ? 'var(--rule)' : 'none'}
    />
  );
}

/** Label placed outside a side, rotated upright on the vertical (left/right) sides. */
function EdgeLabel({ B, side, edge }: { B: Rect; side: Side; edge: PlankEdge }): JSX.Element {
  const g = sideGeom(B, side);
  const off = 24;
  const lx = g.cx + g.nx * off;
  const ly = g.cy + g.ny * off;
  const vertical = side === 'left' || side === 'right';
  return (
    <text
      x={lx}
      y={ly}
      textAnchor="middle"
      dominantBaseline="middle"
      fontSize={9}
      fill={edge.face === 'cut' ? 'var(--flag)' : 'var(--dim)'}
      transform={vertical ? `rotate(-90 ${lx} ${ly})` : undefined}
    >
      {edgeText(edge)}
    </text>
  );
}

export function PlankFaces({ piece }: { piece: Piece }): JSX.Element {
  // Purely a renderer: the engine froze `piece.faces` on the plan's SCREEN sides
  // (see `layPlankFaces`), so the schematic already matches the plan's orientation
  // — horizontal or vertical — with no flips or first/last logic here.
  const f = piece.faces;
  const vertical = f.left.kind === 'long';
  const B: Rect = vertical ? { x: 84, y: 46, w: 32, h: 108 } : { x: 46, y: 84, w: 108, h: 32 };
  const sides: Side[] = ['top', 'bottom', 'left', 'right'];
  // Crop the viewBox tight to the drawn content (the square 200×200 frame left the
  // plank tiny in a sea of empty space): a horizontal plank keeps the full width
  // but trims the vertical margins, a vertical plank does the opposite. `overflow:
  // visible` lets the outer end labels spill past the crop instead of clipping.
  const viewBox = vertical ? '40 0 120 200' : '0 50 200 100';
  return (
    <svg
      viewBox={viewBox}
      style={{ width: '100%', maxWidth: vertical ? 150 : '100%', margin: '0 auto', display: 'block', overflow: 'visible' }}
      role="img"
      aria-label="Bouts de la lame"
    >
      <rect x={B.x} y={B.y} width={B.w} height={B.h} fill="var(--oak-a)" stroke="var(--rule)" strokeWidth={1.5} />
      {sides.map((s) => {
        const e = f[s];
        return e.kind === 'long' ? (
          <LongEdge key={s} B={B} side={s} gender={e.face === 'cut' ? 'female' : e.face} />
        ) : (
          <ShortEnd key={s} B={B} side={s} face={e.face} />
        );
      })}
      {sides.map((s) => (
        <EdgeLabel key={`lbl-${s}`} B={B} side={s} edge={f[s]} />
      ))}
    </svg>
  );
}
