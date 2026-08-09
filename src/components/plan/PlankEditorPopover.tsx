import { fmt } from '../../utils/format';
import { usePlanStore } from '../../store/usePlanStore';
import type { LayoutResult } from '../../types/engine';

interface PlankEditorPopoverProps {
  d: LayoutResult;
  /** Row name being edited (e.g. "R08"). */
  editKey: string;
  onClose: () => void;
}

/**
 * Inline editor for a row. If the row is still open and has an adjustable joint,
 * it exposes the run's single degree of freedom (first + last board length, the
 * middle boards staying full-length). Always offers the Pose/Unlock toggle,
 * which freezes (or releases) the row's full geometry.
 */
export function PlankEditorPopover({ d, editKey, onClose }: PlankEditorPopoverProps): JSX.Element | null {
  const pas = usePlanStore((s) => s.form.pas);
  const isLaid = usePlanStore((s) => !!s.laid[editKey]);
  const setRowOverride = usePlanStore((s) => s.setRowOverride);
  const clearOverride = usePlanStore((s) => s.clearOverride);
  const toggleLock = usePlanStore((s) => s.toggleLock);

  const row = d.rows.find((r) => r.name === editKey);
  if (!row) return null;

  const iv = row.ivs.find((o) => o.f !== null) ?? null;
  const ivx = iv ? Number(iv.key.split(':')[1]) : -1;
  const pcs = iv ? row.pieces.filter((p) => p.iv === ivx) : [];
  const editable = !isLaid && iv !== null && pcs.length >= 2;
  const ivKey = iv?.key ?? '';

  const firstLen = editable ? pcs[0].len : 0;
  const lastLen = editable ? pcs[pcs.length - 1].len : 0;
  const midCount = editable ? pcs.length - 2 : 0;
  const sum = firstLen + lastLen; // invariant for a fixed board count
  const cap = iv ? Math.min(d.L, iv.total) : d.L;

  const field = (label: string, value: number, onSet: (v: number) => void, min: number, max: number): JSX.Element => (
    <label style={{ display: 'block', marginBottom: 6 }}>
      <span className="lbl" style={{ margin: '0 0 3px' }}>
        {label}
      </span>
      <input
        type="number"
        value={Math.round(value)}
        step={pas}
        min={Math.round(min)}
        max={Math.round(max)}
        onChange={(e) => {
          const v = e.target.valueAsNumber;
          if (isFinite(v)) onSet(v);
        }}
      />
    </label>
  );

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

      {editable && (
        <>
          {field('taille 1ʳᵉ lame (mm)', firstLen, (v) => setRowOverride(ivKey, v), d.MIN, cap)}
          {midCount > 0 && (
            <div style={{ fontSize: 11, color: 'var(--dim)', margin: '0 0 6px' }}>
              + {midCount} lame{midCount > 1 ? 's' : ''} pleine{midCount > 1 ? 's' : ''} de {fmt(d.L)}
            </div>
          )}
          {field(
            'taille dernière lame (mm)',
            lastLen,
            (v) => setRowOverride(ivKey, sum - v),
            Math.max(d.MIN, sum - cap),
            Math.min(d.L, sum - d.MIN),
          )}
        </>
      )}

      {isLaid && (
        <div style={{ fontSize: 11, color: 'var(--ok)', margin: '0 0 6px' }}>
          Rang posé — géométrie figée. Déverrouille pour le rendre modifiable.
        </div>
      )}
      {!isLaid && !editable && (
        <div style={{ fontSize: 11, color: 'var(--dim)', margin: '0 0 6px' }}>
          Rang sans joint réglable (lames entières ou coupé par un placard).
        </div>
      )}

      <div className="duo" style={{ marginTop: 3 }}>
        <button
          onClick={() => toggleLock(row)}
          style={isLaid ? undefined : { borderColor: 'var(--ok)', color: 'var(--ok)' }}
        >
          {isLaid ? 'Déverrouiller le rang' : 'Poser le rang ✓'}
        </button>
        {editable && <button onClick={() => clearOverride(ivKey)}>Auto</button>}
      </div>
    </div>
  );
}
