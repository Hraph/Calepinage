import { useEffect } from 'react';
import { usePlanStore } from '../../store/usePlanStore';
import type { LayoutResult } from '../../types/engine';

/** Fine-tunes the first-piece length of the currently selected row. */
export function SelectedRowControls({ d }: { d: LayoutResult }): JSX.Element | null {
  const sel = usePlanStore((s) => s.sel);
  const pas = usePlanStore((s) => s.form.pas);
  const setSel = usePlanStore((s) => s.setSel);
  const setRowOverride = usePlanStore((s) => s.setRowOverride);
  const clearOverride = usePlanStore((s) => s.clearOverride);

  const hit = d.rows.map((r) => ({ r, iv: r.ivs.find((o) => o.f !== null) })).find((o) => o.iv && o.iv.key === sel);
  const hasHit = !!hit;

  // Drop a selection that no longer matches any row (e.g. after input changes).
  useEffect(() => {
    if (sel && !hasHit) setSel(null);
  }, [sel, hasHit, setSel]);

  if (!hit || !hit.iv || sel === null) return null;
  const iv = hit.iv;

  const keys = (): string[] =>
    d.rows.map((r) => r.ivs.find((o) => o.f !== null)?.key).filter((k): k is string => Boolean(k));
  const next = (): void => {
    const ks = keys();
    const i = sel ? ks.indexOf(sel) : -1;
    setSel(ks[(i + 1) % ks.length] || null);
  };

  return (
    <fieldset>
      <legend>Rang sélectionné</legend>
      <span className="lbl">
        {hit.r.name} · longueur de la 1<sup>re</sup> pièce (mm)
      </span>
      <input
        key={sel}
        type="number"
        defaultValue={Math.round(iv.f as number)}
        step={pas}
        min={d.MIN}
        max={Math.min(d.L, iv.total)}
        onChange={(e) => {
          const v = e.target.valueAsNumber;
          if (isFinite(v)) setRowOverride(sel, v);
        }}
      />
      <div className="duo" style={{ marginTop: 9 }}>
        <button onClick={() => clearOverride(sel)}>Remettre en auto</button>
        <button onClick={next}>Rang suivant</button>
      </div>
    </fieldset>
  );
}
