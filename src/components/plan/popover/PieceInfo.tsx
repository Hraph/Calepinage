import { EPS } from '../../../domain/constants';
import { fmtLen } from '../../../utils/units';
import { usePlanStore } from '../../../store/usePlanStore';
import type { Piece } from '../../../types/engine';

/** Provenance of the clicked plank: fresh vs reused (and from where), + the off-cut it makes. */
export function PieceInfo({ piece, L, rowName }: { piece: Piece; L: number; rowName: string }): JSX.Element {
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
