import { EPS, BEVEL_MIN, plankCompass } from '../../domain/constants';
import { fmtLen, fromDisplay, scale, toDisplay } from '../../utils/units';
import { usePlanStore } from '../../store/usePlanStore';
import type { LayoutResult, Piece, Row } from '../../types/engine';

interface PlankEditorPopoverProps {
  d: LayoutResult;
  /** Row name being edited (e.g. "R08"). */
  editKey: string;
  /** The double-clicked plank, for the end-profile schematic. */
  piece: Piece;
  onClose: () => void;
}

/**
 * Side-view schematic of the double-clicked plank, oriented like the plan: the
 * long edge against the départ wall is the mâle (donneur) tongue, the opposite
 * one the femelle (receveur) groove — so `flipV` decides which is on top and
 * `flipU` which short end is left/right. The two short ends — amont (upstream)
 * and aval (downstream) — are each a femelle groove, a mâle tongue, or a raw saw
 * cut. See `PLANK_END` in `domain/constants`.
 */
type Face = 'femelle' | 'mâle' | 'coupe';

/** Draw one short end at x=`ex`, opening toward `dir` (-1 = points left, +1 = right). */
function endShape(face: Face, ex: number, dir: -1 | 1): JSX.Element {
  const top = 34;
  if (face === 'coupe') {
    // Saw-tooth edge = raw cut.
    const x0 = ex;
    const x1 = ex - dir * 7;
    const pts = [
      [x0, top],
      [x1, top + 8],
      [x0, top + 16],
      [x1, top + 24],
      [x0, top + 32],
    ]
      .map((p) => p.join(','))
      .join(' ');
    return <polyline points={pts} fill="none" stroke="var(--rule)" strokeWidth={2} />;
  }
  if (face === 'mâle') {
    // Tongue sticking OUT past the body edge.
    return (
      <rect x={dir === 1 ? ex : ex - 15} y={42} width={15} height={16} fill="var(--oak-c)" stroke="var(--rule)" />
    );
  }
  // Femelle: a groove/socket cut INTO the body.
  return <rect x={dir === 1 ? ex - 13 : ex} y={42} width={13} height={16} fill="var(--panel)" stroke="var(--rule)" />;
}

/** One long edge: a mâle tongue (protruding) or a femelle groove (recessed). */
function longEdge(face: 'femelle' | 'mâle', side: 'top' | 'bottom', bodyL: number, bodyR: number): JSX.Element {
  const x = bodyL + 12;
  const w = bodyR - bodyL - 24;
  if (face === 'mâle') {
    // Tongue sticking OUT past the body edge.
    return <rect x={x} y={side === 'top' ? 29 : 66} width={w} height={5} fill="var(--oak-c)" stroke="var(--rule)" />;
  }
  // Femelle: a groove/socket recessed INTO the body.
  return <rect x={x} y={side === 'top' ? 34 : 62} width={w} height={4} fill="var(--panel)" />;
}

const longWord = (f: 'femelle' | 'mâle'): string =>
  `bord long · ${f} (${f === 'mâle' ? 'donneur' : 'receveur'}) · ${plankCompass('long', f)}`;

function PlankFaces({ piece, flipU, flipV }: { piece: Piece; flipU: boolean; flipV: boolean }): JSX.Element {
  // The outer ends of an interval butt a wall or placard, so they are raw cuts —
  // only the interior ends carry a real mâle/femelle joint. (`wall ends are raw
  // cuts`, see PLANK_END in domain/constants.)
  // A plank's languette (mâle) sits on two adjacent edges — the long edge against
  // the départ wall AND the short end facing the laying direction (high-u, away
  // from the length départ); the rainure (femelle) on the opposite two. So the
  // interior low-u end is femelle (receveur), the high-u end mâle (donneur).
  const lowU: Face = piece.first ? 'coupe' : 'femelle'; // short end toward départ / low-u
  const highU: Face = piece.last ? 'coupe' : 'mâle'; //    short end toward next / high-u
  // The schematic mirrors the plan: `flipU` swaps which end is drawn left/right,
  // `flipV` swaps which long edge is on top. The départ wall carries the mâle
  // (donneur) long edge (see PLANK_END in domain/constants) and lands on top of
  // the plan when `flipV` is false, so `topLong` is mâle exactly then.
  const left: Face = flipU ? highU : lowU;
  const right: Face = flipU ? lowU : highU;
  const topLong: 'femelle' | 'mâle' = flipV ? 'femelle' : 'mâle';
  const botLong: 'femelle' | 'mâle' = flipV ? 'mâle' : 'femelle';
  const word = (f: Face): string => (f === 'coupe' ? 'coupe' : f);
  const bodyL = 60;
  const bodyR = 180;
  return (
    <svg viewBox="0 0 240 96" style={{ width: '100%', display: 'block' }} role="img" aria-label="Bouts de la lame">
        {/* top long edge label */}
        <text x={120} y={16} textAnchor="middle" fontSize={11} fill="var(--dim)">
          {longWord(topLong)}
        </text>
        {/* board body */}
        <rect x={bodyL} y={34} width={bodyR - bodyL} height={32} fill="var(--oak-a)" stroke="var(--rule)" strokeWidth={1.5} />
        {longEdge(topLong, 'top', bodyL, bodyR)}
        {longEdge(botLong, 'bottom', bodyL, bodyR)}
        {endShape(left, bodyL, -1)}
        {endShape(right, bodyR, 1)}
        {/* short-end labels, outside each end */}
        <text x={30} y={44} textAnchor="middle" fontSize={9} fill="var(--dim)">
          bord court
        </text>
        <text x={30} y={57} textAnchor="middle" fontSize={12} fill="var(--cote)">
          {word(left)}
        </text>
        {left !== 'coupe' && (
          <text x={30} y={69} textAnchor="middle" fontSize={9} fill="var(--dim)">
            {left === 'mâle' ? 'donneur' : 'receveur'} · {plankCompass('court', left)}
          </text>
        )}
        <text x={210} y={44} textAnchor="middle" fontSize={9} fill="var(--dim)">
          bord court
        </text>
        <text x={210} y={57} textAnchor="middle" fontSize={12} fill="var(--cote)">
          {word(right)}
        </text>
        {right !== 'coupe' && (
          <text x={210} y={69} textAnchor="middle" fontSize={9} fill="var(--dim)">
            {right === 'mâle' ? 'donneur' : 'receveur'} · {plankCompass('court', right)}
          </text>
        )}
        {/* bottom long edge label */}
        <text x={120} y={88} textAnchor="middle" fontSize={11} fill="var(--dim)">
          {longWord(botLong)}
        </text>
      </svg>
  );
}

/** Provenance of the clicked plank: fresh vs reused (and from where), + the off-cut it makes. */
function PieceInfo({ piece, L, rowName }: { piece: Piece; L: number; rowName: string }): JSX.Element {
  const unit = usePlanStore((s) => s.form.unit);
  const full = piece.len >= L - EPS;
  const reused = piece.src === 'chute';
  // An off-cut is only ever reused after it exists: a chute from an EARLIER row,
  // or — within the same row — from a plank already cut upstream (the row's first
  // plank feeds its tail). Spell that out so same-row reuse doesn't read circular.
  const source = !reused
    ? full
      ? 'lame entière (neuve)'
      : 'lame neuve, coupée'
    : piece.fromStock
      ? `réemploi : chute du stock ${piece.from ?? '?'}`
      : piece.from === rowName
        ? `réemploi : chute d'une lame déjà coupée de ce rang`
        : `réemploi : chute du rang ${piece.from ?? '?'}`;
  const prod = piece.prod;
  return (
    <div style={{ fontSize: 11, lineHeight: 1.5, margin: '0 0 8px' }}>
      <div style={{ color: 'var(--chalk)', fontWeight: 'bold' }}>{fmtLen(piece.len, unit)}</div>
      <div style={{ color: reused ? 'var(--ok)' : 'var(--dim)' }}>
        {reused ? '↻ ' : ''}
        {source}
      </div>
      {prod &&
        (prod.lostBit ? (
          <div style={{ color: 'var(--flag)' }}>chute {fmtLen(prod.len, unit)} perdue (trop courte)</div>
        ) : (
          <div style={{ color: 'var(--dim)' }}>
            génère une chute {fmtLen(prod.len, unit)} {prod.usedBy ? `→ réutilisée ${prod.usedBy}` : '→ non réutilisée'}
          </div>
        ))}
    </div>
  );
}

type XY = { x: number; y: number };

/** Sutherland–Hodgman clip of a polygon by an axis-aligned rectangle (u,v). */
function clipRect(poly: XY[], uMin: number, uMax: number, v0: number, v1: number): XY[] {
  let pts: XY[] = poly.map((p) => ({ x: p.x, y: p.y }));
  const edge = (inside: (p: XY) => boolean, cut: (a: XY, b: XY) => XY): void => {
    const out: XY[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const ai = inside(a);
      const bi = inside(b);
      if (ai) out.push(a);
      if (ai !== bi) out.push(cut(a, b));
    }
    pts = out;
  };
  edge((p) => p.x >= uMin, (a, b) => ({ x: uMin, y: a.y + ((b.y - a.y) * (uMin - a.x)) / (b.x - a.x) }));
  edge((p) => p.x <= uMax, (a, b) => ({ x: uMax, y: a.y + ((b.y - a.y) * (uMax - a.x)) / (b.x - a.x) }));
  edge((p) => p.y >= v0, (a, b) => ({ y: v0, x: a.x + ((b.x - a.x) * (v0 - a.y)) / (b.y - a.y) }));
  edge((p) => p.y <= v1, (a, b) => ({ y: v1, x: a.x + ((b.x - a.x) * (v1 - a.y)) / (b.y - a.y) }));
  return pts;
}

/** Footprint extent along Y at a fixed X — the plank's WIDTH at length `x`. */
function widthAt(fp: XY[], x: number): number {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < fp.length; i++) {
    const a = fp[i];
    const b = fp[(i + 1) % fp.length];
    if ((a.x <= x && x <= b.x) || (b.x <= x && x <= a.x)) {
      const y = Math.abs(b.x - a.x) < 1e-6 ? (a.y + b.y) / 2 : a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
  }
  return lo <= hi ? hi - lo : 0;
}

/** Footprint extent along X at a fixed Y — the plank's LENGTH at width `y`. */
function lengthAt(fp: XY[], y: number): number {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < fp.length; i++) {
    const a = fp[i];
    const b = fp[(i + 1) % fp.length];
    if ((a.y <= y && y <= b.y) || (b.y <= y && y <= a.y)) {
      const x = Math.abs(b.y - a.y) < 1e-6 ? (a.x + b.x) / 2 : a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y);
      lo = Math.min(lo, x);
      hi = Math.max(hi, x);
    }
  }
  return lo <= hi ? hi - lo : 0;
}

/**
 * Top-view cut schematic of the plank — its REAL footprint, clipped to the room
 * outline exactly like the plan (matches what you see), then measured. A plank
 * against a wall is usually ripped on a DIAGONAL, so its WIDTH varies along the
 * length (e.g. 18 → 9), not its length; both cases are handled:
 *  - WIDTH at each end (shown left/right when it tapers, else the single width);
 *  - LENGTH on each long edge (shown when a square end meets a wall, else once);
 *  - the ripped-off strip (rabotage) below the dashed full-board width;
 *  - the cut angle. Nothing for a full, square, full-width plank.
 */
function CutDiagram({ piece, d, row }: { piece: Piece; d: LayoutResult; row: Row }): JSX.Element | null {
  const unit = usePlanStore((s) => s.form.unit);
  const full = piece.len >= d.L - EPS;
  const ripped = row.ripped; // long edge sawn narrower than a full plank
  const b = piece.bevel;
  const v0 = row.v0;
  const v1 = Math.min(row.v0 + row.w, d.V);
  const uMin = b ? Math.min(b.s0, b.s1) : piece.u;
  const uMax = b ? Math.max(b.e0, b.e1) : piece.u + piece.len;
  const fp = clipRect(d.polyLay, uMin, uMax, v0, v1);
  if (fp.length < 3) return null;

  const bu0 = Math.min(...fp.map((p) => p.x));
  const bu1 = Math.max(...fp.map((p) => p.x));
  const bLen = bu1 - bu0;
  const eu = Math.max(1, bLen * 0.03);
  const ev = Math.max(1, (v1 - v0) * 0.03);
  const wStart = widthAt(fp, bu0 + eu); // width at the low-u end
  const wEnd = widthAt(fp, bu1 - eu); // width at the high-u end
  const lTop = lengthAt(fp, v0 + ev); // length along the v0 edge
  const lBot = lengthAt(fp, v1 - ev); // length along the v1 edge
  const widthVaries = Math.abs(wStart - wEnd) > BEVEL_MIN;
  const lengthVaries = Math.abs(lTop - lBot) > BEVEL_MIN;
  if (full && !widthVaries && !lengthVaries && !ripped) return null; // whole board

  const x0 = 34;
  const Wd = 176; // drawing length of the board
  const top = 18;
  const fullH = 50; // the full plank WIDTH d.W maps to this
  const bandH = fullH * Math.min(1, row.w / Math.max(1, d.W)); // the row's (ripped) width
  const removed = row.w < d.W - EPS ? d.W - row.w : 0;
  const X = (u: number): number => x0 + ((u - bu0) / Math.max(1, bLen)) * Wd;
  const Y = (v: number): number => top + ((v - v0) / Math.max(1, d.W)) * fullH;
  const poly = fp.map((p) => `${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
  const cy = top + bandH / 2;
  // Cut angle from the plank's long edge: a diagonal rip over the length, or a
  // square-end miter over the width.
  const ang = widthVaries
    ? Math.round((Math.atan2(Math.abs(wStart - wEnd), Math.max(1, bLen)) * 180) / Math.PI)
    : Math.round((Math.atan2(Math.max(1, row.w), Math.max(1, Math.abs(lTop - lBot))) * 180) / Math.PI);
  return (
    <div style={{ margin: '0 0 8px' }}>
      <div style={{ fontSize: 11, color: 'var(--dim)', margin: '0 0 2px' }}>
        Découpe — lame {fmtLen(d.L, unit)} × {fmtLen(d.W, unit)}
        {piece.src === 'chute' ? ` · chute ${piece.from ?? ''}` : ''}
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

/**
 * Inline editor for a row. If the row is still open and has an adjustable joint,
 * it exposes the run's single degree of freedom (first + last board length, the
 * middle boards staying full-length). Always offers the Pose/Unlock toggle,
 * which freezes (or releases) the row's full geometry.
 */
export function PlankEditorPopover({ d, editKey, piece, onClose }: PlankEditorPopoverProps): JSX.Element | null {
  const pas = usePlanStore((s) => s.form.pas);
  const unit = usePlanStore((s) => s.form.unit);
  const isLaid = usePlanStore((s) => !!s.laid[editKey]);
  const isValidated = usePlanStore((s) => s.validated.includes(editKey));
  const setPieceLength = usePlanStore((s) => s.setPieceLength);
  const resetPiece = usePlanStore((s) => s.resetPiece);
  const resetInterval = usePlanStore((s) => s.resetInterval);
  const toggleLock = usePlanStore((s) => s.toggleLock);
  const toggleValidated = usePlanStore((s) => s.toggleValidated);

  const row = d.rows.find((r) => r.name === editKey);
  if (!row) return null;

  // Edit the interval the double-clicked plank belongs to.
  const ivx = piece.iv;
  const iv = row.ivs.find((o) => Number(o.key.split(':')[1]) === ivx) ?? null;
  const pcs = row.pieces.filter((p) => p.iv === ivx);
  const editable = !isLaid && !isValidated && iv !== null && pcs.length >= 1;

  return (
    <div
      style={{
        background: 'var(--panel)',
        border: '1px solid var(--cote)',
        padding: 10,
        width: 200,
        boxShadow: '0 6px 20px rgba(0,0,0,.45)',
        fontFamily: 'var(--mono)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span style={{ fontSize: 12, letterSpacing: '.08em', color: 'var(--chalk)' }}>{row.name}</span>
        <button onClick={onClose} style={{ padding: '2px 7px', borderColor: 'var(--rule)', color: 'var(--dim)' }}>
          ×
        </button>
      </div>

      <PlankFaces piece={piece} flipU={d.flipU} flipV={d.flipV} />
      <PieceInfo piece={piece} L={d.L} rowName={row.name} />
      <CutDiagram piece={piece} d={d} row={row} />

      {editable && iv && (
        <div style={{ margin: '0 0 8px' }}>
          <span className="lbl" style={{ margin: '0 0 4px', display: 'block' }}>
            taille des lames ({unit})
          </span>
          {pcs.map((p, k) => {
            const isTouched = iv.touched[k] ?? false;
            const end = k === 0 ? ' · 1ʳᵉ' : k === pcs.length - 1 ? ' · dernière' : '';
            return (
              <div key={k} style={{ display: 'flex', alignItems: 'flex-end', gap: 6, marginBottom: 5 }}>
                <label style={{ flex: 1, display: 'block' }}>
                  <span style={{ fontSize: 10, color: isTouched ? 'var(--cote)' : 'var(--dim)' }}>
                    lame {k + 1}
                    {end} · {isTouched ? '✎ modifiée' : 'auto'}
                  </span>
                  <input
                    type="number"
                    value={toDisplay(Math.round(p.len), unit)}
                    step={scale(pas, unit)}
                    min={0}
                    onChange={(e) => {
                      const v = e.target.valueAsNumber;
                      if (isFinite(v)) setPieceLength(iv.key, k, fromDisplay(v, unit), iv.lens, iv.total, d.MIN);
                    }}
                  />
                </label>
                <button
                  onClick={() => resetPiece(iv.key, k, iv.lens, iv.total, d.MIN)}
                  disabled={!isTouched}
                  title="Revenir en auto"
                  style={{ padding: '4px 7px', borderColor: 'var(--rule)', color: isTouched ? 'var(--cote)' : 'var(--dim)' }}
                >
                  Auto
                </button>
              </div>
            );
          })}
          {iv.gap > 0 && (
            <div style={{ fontSize: 11, color: 'var(--flag)', marginTop: 2 }}>
              Zone vide ∅{fmtLen(iv.gap, unit)} (les lames ne remplissent pas le rang)
            </div>
          )}
          {iv.overflow > 0 && (
            <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 2 }}>
              Débord +{fmtLen(iv.overflow, unit)} au-delà du mur (autorisé)
            </div>
          )}
        </div>
      )}

      {isLaid && (
        <div style={{ fontSize: 11, color: 'var(--ok)', margin: '0 0 6px' }}>
          Rang posé — géométrie figée. Déverrouille pour le rendre modifiable.
        </div>
      )}
      {isValidated && (
        <div style={{ fontSize: 11, color: 'var(--cote)', margin: '0 0 6px' }}>
          Rang validé — posé à la main, neutre pour le stock (ni chute ni Sxx).
        </div>
      )}
      {!isLaid && !isValidated && !editable && (
        <div style={{ fontSize: 11, color: 'var(--dim)', margin: '0 0 6px' }}>
          Rang sans joint réglable (lames entières ou coupé par un placard).
        </div>
      )}

      <label
        style={{ display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: 11, color: 'var(--cote)', margin: '0 0 6px', cursor: 'pointer' }}
      >
        <input type="checkbox" checked={isValidated} onChange={() => toggleValidated(row.name)} />
        <span>Posé hors stock (chutes / Sxx ignorés)</span>
      </label>

      {!isValidated && (
        <div className="duo" style={{ marginTop: 3 }}>
          <button
            onClick={() => toggleLock(row)}
            style={isLaid ? undefined : { borderColor: 'var(--ok)', color: 'var(--ok)' }}
          >
            {isLaid ? 'Déverrouiller le rang' : 'Poser le rang ✓'}
          </button>
          {editable && iv && <button onClick={() => resetInterval(iv.key)}>Réinitialiser</button>}
        </div>
      )}
    </div>
  );
}
