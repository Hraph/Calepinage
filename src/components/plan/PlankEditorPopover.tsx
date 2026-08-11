import { EPS } from '../../domain/constants';
import { fmtLen, fromDisplay, scale, toDisplay } from '../../utils/units';
import { usePlanStore } from '../../store/usePlanStore';
import type { EndFace, LayoutResult, Piece, PlankEdge, Row } from '../../types/engine';

interface PlankEditorPopoverProps {
  d: LayoutResult;
  /** Row name being edited (e.g. "R08"). */
  editKey: string;
  /** The double-clicked plank, for the end-profile schematic. */
  piece: Piece;
  onClose: () => void;
}

/**
 * Side-view schematic of the double-clicked plank, oriented in the LAYING
 * direction (as the plan shows it, so no head-twisting). The orientation is
 * frozen by the engine on `piece.faces` (see `layPlankFaces`); this component
 * only draws it — each edge is a mâle tongue, a femelle groove, or a raw saw cut
 * (a plank end butting a wall), tagged with its fixed compass letter.
 */
type Side = 'top' | 'bottom' | 'left' | 'right';
interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Edge segment centre, outward normal (nx,ny), tangent (tx,ty) and length. */
function sideGeom(
  B: Rect,
  side: Side,
): { cx: number; cy: number; nx: number; ny: number; tx: number; ty: number; len: number } {
  switch (side) {
    case 'top':
      return { cx: B.x + B.w / 2, cy: B.y, nx: 0, ny: -1, tx: 1, ty: 0, len: B.w };
    case 'bottom':
      return { cx: B.x + B.w / 2, cy: B.y + B.h, nx: 0, ny: 1, tx: 1, ty: 0, len: B.w };
    case 'left':
      return { cx: B.x, cy: B.y + B.h / 2, nx: -1, ny: 0, tx: 0, ty: 1, len: B.h };
    default:
      return { cx: B.x + B.w, cy: B.y + B.h / 2, nx: 1, ny: 0, tx: 0, ty: 1, len: B.h };
  }
}

const poly = (pts: number[][]): string => pts.map((p) => `${p[0]},${p[1]}`).join(' ');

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

const FACE_FR: Record<EndFace, string> = { male: 'mâle', female: 'femelle', cut: 'coupe' };

const edgeText = (e: PlankEdge): string => {
  const kind = e.kind === 'long' ? 'long' : 'court';
  if (e.face === 'cut') return `${kind} · coupe`;
  const role = e.face === 'male' ? 'donneur' : 'receveur';
  return `${kind} · ${FACE_FR[e.face]} (${role}) · ${e.compass}`;
};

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

function PlankFaces({ piece }: { piece: Piece }): JSX.Element {
  // Purely a renderer: the engine froze `piece.faces` on the plan's SCREEN sides
  // (see `layPlankFaces`), so the schematic already matches the plan's orientation
  // — horizontal or vertical — with no flips or first/last logic here.
  const f = piece.faces;
  const vertical = f.left.kind === 'long';
  const B: Rect = vertical ? { x: 84, y: 46, w: 32, h: 108 } : { x: 46, y: 84, w: 108, h: 32 };
  const sides: Side[] = ['top', 'bottom', 'left', 'right'];
  return (
    <svg viewBox="0 0 200 200" style={{ width: '100%', display: 'block' }} role="img" aria-label="Bouts de la lame">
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

/** Provenance of the clicked plank: fresh vs reused (and from where), + the off-cut it makes. */
function PieceInfo({ piece, L, rowName }: { piece: Piece; L: number; rowName: string }): JSX.Element {
  const unit = usePlanStore((s) => s.form.unit);
  const full = piece.len >= L - EPS;
  const reused = piece.src === 'offcut';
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
function CutDiagram({ piece, d, row }: { piece: Piece; d: LayoutResult; row: Row }): JSX.Element | null {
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

/**
 * Inline editor for a row. If the row is still open and has an adjustable joint,
 * it exposes the run's single degree of freedom (first + last board length, the
 * middle boards staying full-length). Always offers the Pose/Unlock toggle,
 * which freezes (or releases) the row's full geometry.
 */
export function PlankEditorPopover({ d, editKey, piece, onClose }: PlankEditorPopoverProps): JSX.Element | null {
  const adjustStep = usePlanStore((s) => s.form.adjustStep);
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
        width: 'min(200px, calc(100vw - 24px))',
        maxHeight: 'calc(100dvh - 96px)',
        overflowY: 'auto',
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

      <PlankFaces piece={piece} />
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
                    step={scale(adjustStep, unit)}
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
          Rang sans joint réglable (lames entières ou coupé par un pilier).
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
