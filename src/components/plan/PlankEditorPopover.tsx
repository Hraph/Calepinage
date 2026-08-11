import { EPS, plankCompass } from '../../domain/constants';
import { wallCrossings } from '../../domain/geometry';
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

/** Boundary u-values of the span containing `u` at heights v0 and v1 of the row. */
function cutBounds(d: LayoutResult, row: Row, u: number): { l0: number; l1: number; r0: number; r1: number } | null {
  const v0 = row.v0;
  const v1 = Math.min(row.v0 + row.w, d.V) - 0.5;
  const span = (v: number): [number, number] | null => {
    const c = wallCrossings(d.polyLay, v);
    for (let i = 0; i + 1 < c.length; i += 2) if (u >= c[i] - 1 && u <= c[i + 1] + 1) return [c[i], c[i + 1]];
    return null;
  };
  const s0 = span(v0);
  const s1 = span(v1);
  if (!s0 || !s1) return null;
  return { l0: s0[0], l1: s1[0], r0: s0[1], r1: s1[1] };
}

/**
 * Top-view cut schematic of the plank: its actual clipped shape (square or
 * bevelled ends against a slanted wall), the used length and — for an angled
 * end — the cut angle in degrees. Nothing for a full, square plank.
 */
function CutDiagram({ piece, d, row }: { piece: Piece; d: LayoutResult; row: Row }): JSX.Element | null {
  const unit = usePlanStore((s) => s.form.unit);
  const full = piece.len >= d.L - EPS;
  const b = cutBounds(d, row, piece.u + piece.len / 2);
  const dv = Math.max(1, row.w);
  const angleOf = (du: number): number => Math.round((Math.atan2(dv, Math.abs(du)) * 180) / Math.PI);
  const leftDu = b && piece.first ? b.l1 - b.l0 : 0;
  const rightDu = b && piece.last ? b.r1 - b.r0 : 0;
  const leftAng = angleOf(leftDu);
  const rightAng = angleOf(rightDu);
  const bevelL = piece.first && Math.abs(leftDu) > 3;
  const bevelR = piece.last && Math.abs(rightDu) > 3;
  if (full && !bevelL && !bevelR) return null; // square full plank, nothing to cut

  const W = 220;
  const H = 34;
  const x0 = 8;
  const y0 = 8;
  const sl = bevelL ? (leftDu > 0 ? 16 : -16) : 0; // exaggerated visual bevel
  const sr = bevelR ? (rightDu > 0 ? 16 : -16) : 0;
  // Top-view outline; angled ends shift the top corners by the slant sign.
  const poly = [
    [x0 + (sl < 0 ? -sl : 0), y0],
    [x0 + W - (sr < 0 ? -sr : 0), y0],
    [x0 + W - (sr > 0 ? sr : 0), y0 + H],
    [x0 + (sl > 0 ? sl : 0), y0 + H],
  ]
    .map((p) => p.join(','))
    .join(' ');
  return (
    <div style={{ margin: '0 0 8px' }}>
      <div style={{ fontSize: 11, color: 'var(--dim)', margin: '0 0 2px' }}>
        Découpe — {piece.src === 'chute' ? `chute ${piece.from ?? ''}` : `lame ${fmtLen(d.L, unit)}`}
      </div>
      <svg viewBox="0 0 236 64" style={{ width: '100%', display: 'block' }} role="img" aria-label="Schéma de découpe">
        <polygon points={poly} fill="var(--oak-a)" stroke="var(--rule)" strokeWidth={1.5} />
        <text x={x0 + W / 2} y={y0 + H / 2 + 4} textAnchor="middle" fontSize={13} fontWeight="bold" fill="#0F1A21">
          {fmtLen(piece.len, unit, { suffix: false })}
        </text>
        {bevelL && (
          <text x={x0 + 2} y={y0 + H + 16} fontSize={11} fill="var(--flag)" fontWeight="bold">
            {leftAng}°
          </text>
        )}
        {bevelR && (
          <text x={x0 + W - 2} y={y0 + H + 16} textAnchor="end" fontSize={11} fill="var(--flag)" fontWeight="bold">
            {rightAng}°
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
