import { fmt } from '../../utils/format';
import { usePlanStore } from '../../store/usePlanStore';
import type { IvInfo, LayoutResult, Piece, Row } from '../../types/engine';

interface PlankEditorPopoverProps {
  d: LayoutResult;
  editKey: string;
  onClose: () => void;
}

/** Finds the row + interval carrying the given trame key. */
function locate(d: LayoutResult, key: string): { row: Row; iv: IvInfo } | null {
  for (const row of d.rows) {
    const iv = row.ivs.find((o) => o.key === key && o.f !== null);
    if (iv) return { row, iv };
  }
  return null;
}

/**
 * Inline editor for a run's cut boards. A run has a single degree of freedom:
 * for a fixed board count, `first + last = constant`. So editing either end
 * fixes the other (the middle boards stay full-length). Plus a "laid" (locked)
 * toggle for the whole row.
 */
export function PlankEditorPopover({ d, editKey, onClose }: PlankEditorPopoverProps): JSX.Element | null {
  const pas = usePlanStore((s) => s.form.pas);
  const isLocked = usePlanStore((s) => !!s.locked[editKey]);
  const setRowOverride = usePlanStore((s) => s.setRowOverride);
  const clearOverride = usePlanStore((s) => s.clearOverride);
  const toggleLock = usePlanStore((s) => s.toggleLock);

  const hit = locate(d, editKey);
  if (!hit) return null;
  const { row, iv } = hit;
  const ivx = Number(editKey.split(':')[1]);
  const pcs: Piece[] = row.pieces.filter((p) => p.iv === ivx);
  if (pcs.length < 2) return null;

  const f = iv.f as number;
  const firstLen = pcs[0].len;
  const lastLen = pcs[pcs.length - 1].len;
  const midCount = pcs.length - 2;
  const sum = firstLen + lastLen; // invariant for a fixed board count
  const cap = Math.min(d.L, iv.total);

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
        disabled={isLocked}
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

      {field('taille 1ʳᵉ lame (mm)', firstLen, (v) => setRowOverride(editKey, v), d.MIN, cap)}
      {midCount > 0 && (
        <div style={{ fontSize: 11, color: 'var(--dim)', margin: '0 0 6px' }}>
          + {midCount} lame{midCount > 1 ? 's' : ''} pleine{midCount > 1 ? 's' : ''} de {fmt(d.L)}
        </div>
      )}
      {field('taille dernière lame (mm)', lastLen, (v) => setRowOverride(editKey, sum - v), Math.max(d.MIN, sum - cap), Math.min(d.L, sum - d.MIN))}

      <div className="duo" style={{ marginTop: 3 }}>
        <button
          onClick={() => toggleLock(editKey, f)}
          style={isLocked ? undefined : { borderColor: 'var(--ok)', color: 'var(--ok)' }}
        >
          {isLocked ? 'Déverrouiller le rang' : 'Poser le rang ✓'}
        </button>
        <button onClick={() => clearOverride(editKey)} disabled={isLocked}>
          Auto
        </button>
      </div>
    </div>
  );
}
