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
 *  - the ripped-off strip (rabotage) on the removed side of the row band;
 *  - the cut angle. Nothing for a full, square, full-width plank.
 *
 * The footprint is in the laying frame (u,v); the plan reflects it via
 * `d.flipU`/`d.flipV`, so we apply the same flips here to keep the schematic in
 * the SAME orientation as the plan (and the plank faces shown above it).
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

  // Laying-frame (u,v) → schematic, honouring the plan's flips.
  const X = (u: number): number => {
    const t = (u - bu0) / Math.max(1, bLen);
    return x0 + (d.flipU ? 1 - t : t) * Wd;
  };
  const Y = (v: number): number => {
    const t = (v - v0) / Math.max(1, d.W);
    return top + (d.flipV ? 1 - t : t) * fullH;
  };
  const poly = fp.map((p) => `${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');

  // Kept band vs ripped-off strip, on the correct side after flipV.
  const yV0 = Y(v0); // outer long edge (v0)
  const yKeep = Y(v0 + row.w); // boundary kept | removed (also the v1 edge)
  const yFar = Y(v0 + d.W); // far full-board edge (removed side)
  const ripY = Math.min(yKeep, yFar);
  const ripH = Math.abs(yFar - yKeep);
  const cy = (yV0 + yKeep) / 2; // kept-band centre (for the width cotes)

  // End (u) anchors for the width cotes, placed just outside the correct end.
  const startX = X(bu0);
  const endX = X(bu1);
  const wStartX = startX + (startX < endX ? -9 : 9);
  const wEndX = endX + (endX < startX ? -9 : 9);
  // A long edge's length label sits outside the band (away from the other edge).
  const edgeLabelY = (ye: number, other: number): number => ye + (ye >= other ? 12 : -4);

  return (
    <div style={{ margin: '0 0 8px' }}>
      <div style={{ fontSize: 11, color: 'var(--dim)', margin: '0 0 2px' }}>
        Découpe — lame {fmtLen(d.L, unit)} × {fmtLen(d.W, unit)}
        {piece.src === 'offcut' ? ` · chute ${piece.from ?? ''}` : ''}
      </div>
      <svg viewBox="0 0 236 88" style={{ width: '100%', display: 'block' }} role="img" aria-label="Schéma de découpe">
        {ripped && (
          <>
            {/* full-board width (dashed) + the ripped-off strip (red) on the removed side */}
            <rect x={x0} y={top} width={Wd} height={fullH} fill="none" stroke="var(--rule)" strokeDasharray="4 3" />
            <rect x={x0} y={ripY} width={Wd} height={Math.max(0, ripH)} fill="var(--flag)" opacity={0.18} />
            <line x1={x0} y1={yKeep} x2={x0 + Wd} y2={yKeep} stroke="var(--flag)" strokeWidth={1.5} strokeDasharray="6 3" />
          </>
        )}
        <polygon points={poly} fill="var(--oak-a)" stroke="var(--rule)" strokeWidth={1.5} />
        {/* WIDTH at the ends — the diagonal-rip cote (18 one side, 9 the other) */}
        {widthVaries ? (
          <>
            <text x={wStartX} y={cy} textAnchor="middle" fontSize={11} fontWeight="bold" fill="var(--cote)" transform={`rotate(-90 ${wStartX} ${cy})`}>
              {fmtLen(wStart, unit, { suffix: false })}
            </text>
            <text x={wEndX} y={cy} textAnchor="middle" fontSize={11} fontWeight="bold" fill="var(--cote)" transform={`rotate(-90 ${wEndX} ${cy})`}>
              {fmtLen(wEnd, unit, { suffix: false })}
            </text>
          </>
        ) : (
          <text x={wStartX} y={cy} textAnchor="middle" fontSize={11} fill="var(--cote)" transform={`rotate(-90 ${wStartX} ${cy})`}>
            {fmtLen(ripped ? cut.widthMax : row.w, unit, { suffix: false })}
          </text>
        )}
        {ripped && removed > 0 && (
          // Row rip: inside the removed strip; plank-only rip (full-width row): above the board.
          <text
            x={x0 + Wd / 2}
            y={ripH > 8 ? (yKeep + yFar) / 2 + 3 : top - 6}
            textAnchor="middle"
            fontSize={10}
            fill="var(--flag)"
          >
            rabotée −{fmtLen(removed, unit)}
          </text>
        )}
        {/* LENGTH — both long edges if a square end meets the wall, else one */}
        {lengthVaries ? (
          <>
            <text x={x0 + Wd / 2} y={edgeLabelY(yV0, yKeep)} textAnchor="middle" fontSize={12} fontWeight="bold" fill="var(--chalk)">
              {fmtLen(lTop, unit, { suffix: false })}
            </text>
            <text x={x0 + Wd / 2} y={edgeLabelY(yKeep, yV0)} textAnchor="middle" fontSize={12} fontWeight="bold" fill="var(--chalk)">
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
