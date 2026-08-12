import { fmtLen, fromDisplay, scale, toDisplay } from '../../../utils/units';
import { usePlanStore } from '../../../store/usePlanStore';
import { PlankFaces } from './PlankFaces';
import { PieceInfo } from './PieceInfo';
import { CutDiagram } from './CutDiagram';
import { Duo, Label } from '../../ui/primitives';
import type { PlankEditorPopoverProps } from '../../../types/planProps';

/**
 * Inline editor for a row. If the row is still open and has an adjustable joint,
 * it exposes the run's single degree of freedom (first + last board length, the
 * middle boards staying full-length). Always offers the Pose/Unlock toggle,
 * which freezes (or releases) the row's full geometry.
 */
export function PlankEditorPopover({ d, editKey, piece, pieceIdx, onClose }: PlankEditorPopoverProps): JSX.Element | null {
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
        width: '100%',
        maxHeight: 'calc(100dvh - 96px)',
        overflowY: 'auto',
        boxShadow: '0 6px 20px rgba(0,0,0,.45)',
        fontFamily: 'var(--mono)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span style={{ fontSize: 12, letterSpacing: '.08em', color: 'var(--chalk)' }}>
          {row.name} {ivx} · lame {pieceIdx + 1}
        </span>
        <button onClick={onClose} style={{ padding: '2px 7px', borderColor: 'var(--rule)', color: 'var(--dim)' }}>
          ×
        </button>
      </div>

      {/* Lead with the textual summary (length + provenance), then the two
          schematics grouped and labelled, then the size editor below. */}
      <PieceInfo piece={piece} L={d.L} rowName={row.name} />

      <div style={{ fontSize: 11, color: 'var(--dim)', margin: '0 0 2px' }}>Bouts de la lame</div>
      <div style={{ margin: '0 0 8px' }}>
        <PlankFaces piece={piece} />
      </div>

      <CutDiagram piece={piece} d={d} row={row} />

      {editable && iv && (
        <div style={{ margin: '0 0 8px' }}>
          <Label style={{ margin: '0 0 4px' }}>taille des lames ({unit})</Label>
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
          Rang sans joint réglable (lames entières ou coupé par un obstacle).
        </div>
      )}

      <hr style={{ border: 'none', borderTop: '1px solid var(--rule)', margin: '8px 0' }} />

      <label
        style={{ display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: 11, color: 'var(--cote)', margin: '0 0 6px', cursor: 'pointer' }}
      >
        <input type="checkbox" checked={isValidated} onChange={() => toggleValidated(row.name)} />
        <span>Posé hors stock (chutes / Sxx ignorés)</span>
      </label>

      {!isValidated && (
        <Duo style={{ marginTop: 3 }}>
          <button
            onClick={() => toggleLock(row)}
            style={{
              whiteSpace: 'nowrap',
              ...(isLaid
                ? { borderColor: 'var(--flag)', color: 'var(--flag)' }
                : { background: 'var(--ok)', borderColor: 'var(--ok)', color: 'var(--ground)', fontWeight: 700 }),
            }}
          >
            {isLaid ? 'Déverrouiller' : 'Poser ✓'}
          </button>
          {editable && iv && (
            <button
              onClick={() => resetInterval(iv.key)}
              style={{ borderColor: 'var(--rule)', color: 'var(--dim)' }}
            >
              Réinitialiser
            </button>
          )}
        </Duo>
      )}
    </div>
  );
}
