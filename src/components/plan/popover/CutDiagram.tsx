import { EPS } from '../../../domain/constants';
import { fmtLen } from '../../../utils/units';
import { usePlanStore } from '../../../store/usePlanStore';
import type { LayoutResult, Piece, Row } from '../../../types/engine';

/**
 * Top-view cut schematic of the plank — its REAL footprint (clipped to the room
 * outline exactly like the plan, so it matches what you see) and measures are
 * pre-computed by the engine in `piece.cut` (see `domain/plankShape`); this is a
 * thin renderer. A plank against a wall is usually ripped on a DIAGONAL, so its
 * WIDTH varies along the length (e.g. 18 → 9), not its length; both cases show:
 *  - WIDTH at each end (shown left/right when it tapers, else the single width);
 *  - LENGTH on each long edge (shown when a square end meets a wall, else once);
 *  - the ripped-off strip (rabotage) below the dashed full-board width;
 *  - the cut angle. Nothing for a full, square, full-width plank.
 */
export function CutDiagram({ piece, d, row }: { piece: Piece; d: LayoutResult; row: Row }): JSX.Element | null {
  const unit = usePlanStore((s) => s.form.unit);
  const cut = piece.cut;
  if (!cut) return null; // no footprint (engine returned null): render nothing
  const full = piece.len >= d.L - EPS;
  const { footprint: fp, widthStart: wStart, widthEnd: wEnd, lenTop: lTop, lenBot: lBot } = cut;
  const { widthVaries, lengthVaries, ripped, removed, angle: ang } = cut;
  if (full && !widthVaries && !lengthVaries && !ripped) return null; // whole board

  const v0 = row.v0;
  const bu0 = Math.min(...fp.map((p) => p.x));
  const bu1 = Math.max(...fp.map((p) => p.x));
  const bLen = bu1 - bu0;
  const x0 = 34;
  const Wd = 176; // drawing length of the board
  const top = 18;
  const fullH = 50; // the full plank WIDTH d.W maps to this
  const bandH = fullH * Math.min(1, row.w / Math.max(1, d.W)); // the row's (ripped) width
  const X = (u: number): number => x0 + ((u - bu0) / Math.max(1, bLen)) * Wd;
  const Y = (v: number): number => top + ((v - v0) / Math.max(1, d.W)) * fullH;
  const poly = fp.map((p) => `${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
  const cy = top + bandH / 2;
  return (
    <div style={{ margin: '0 0 8px' }}>
      <div style={{ fontSize: 11, color: 'var(--dim)', margin: '0 0 2px' }}>
        Découpe — lame {fmtLen(d.L, unit)} × {fmtLen(d.W, unit)}
        {piece.src === 'offcut' ? ` · chute ${piece.from ?? ''}` : ''}
      </div>
      <svg viewBox="0 0 236 88" style={{ width: '100%', display: 'block' }} role="img" aria-label="Schéma de découpe">
        {ripped && (
          <>
            {/* full-board width (dashed) + the ripped-off strip (hatched red) below the row band */}
            <rect x={x0} y={top} width={Wd} height={fullH} fill="none" stroke="var(--rule)" strokeDasharray="4 3" />
            <rect x={x0} y={top + bandH} width={Wd} height={Math.max(0, fullH - bandH)} fill="var(--flag)" opacity={0.18} />
            <line x1={x0} y1={top + bandH} x2={x0 + Wd} y2={top + bandH} stroke="var(--flag)" strokeWidth={1.5} strokeDasharray="6 3" />
          </>
        )}
        <polygon points={poly} fill="var(--oak-a)" stroke="var(--rule)" strokeWidth={1.5} />
        {/* WIDTH at the ends — the diagonal-rip cote (18 one side, 9 the other) */}
        {widthVaries ? (
          <>
            <text x={x0 - 9} y={cy} textAnchor="middle" fontSize={11} fontWeight="bold" fill="var(--cote)" transform={`rotate(-90 ${x0 - 9} ${cy})`}>
              {fmtLen(wStart, unit, { suffix: false })}
            </text>
            <text x={x0 + Wd + 9} y={cy} textAnchor="middle" fontSize={11} fontWeight="bold" fill="var(--cote)" transform={`rotate(-90 ${x0 + Wd + 9} ${cy})`}>
              {fmtLen(wEnd, unit, { suffix: false })}
            </text>
          </>
        ) : (
          <text x={x0 - 9} y={cy} textAnchor="middle" fontSize={11} fill="var(--cote)" transform={`rotate(-90 ${x0 - 9} ${cy})`}>
            {fmtLen(row.w, unit, { suffix: false })}
          </text>
        )}
        {ripped && removed > 0 && (
          <text x={x0 + Wd / 2} y={top + (bandH + fullH) / 2 + 3} textAnchor="middle" fontSize={10} fill="var(--flag)">
            rabotée −{fmtLen(removed, unit)}
          </text>
        )}
        {/* LENGTH — both long edges if a square end meets the wall, else one */}
        {lengthVaries ? (
          <>
            <text x={x0 + Wd / 2} y={top - 4} textAnchor="middle" fontSize={12} fontWeight="bold" fill="var(--chalk)">
              {fmtLen(lTop, unit, { suffix: false })}
            </text>
            <text x={x0 + Wd / 2} y={top + fullH + 12} textAnchor="middle" fontSize={12} fontWeight="bold" fill="var(--chalk)">
              {fmtLen(lBot, unit, { suffix: false })}
            </text>
          </>
        ) : (
          <text x={x0 + Wd / 2} y={top + fullH + 12} textAnchor="middle" fontSize={13} fontWeight="bold" fill="var(--chalk)">
            {fmtLen(piece.len, unit, { suffix: false })}
          </text>
        )}
        {(widthVaries || lengthVaries) && (
          <text x={x0 + 2} y={top + fullH + 12} fontSize={11} fill="var(--flag)" fontWeight="bold">
            {ang}°
          </text>
        )}
      </svg>
    </div>
  );
}
