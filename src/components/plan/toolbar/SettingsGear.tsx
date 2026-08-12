import { useEffect, useRef, useState } from 'react';
import { usePlanStore } from '../../../store/usePlanStore';
import type { Unit } from '../../../types/units';
import { CheckRow, Label } from '../../ui/primitives';
import { ToolbarIcon } from './ToolbarIcon';

/**
 * Gear button docked in a corner of the plan/calepinage view. Its popover holds
 * the display settings that used to sit in the sidebar / top bar: the length unit
 * always, plus (in `calepinage`) the length-slider step and the row-numbers
 * toggle. Closes on outside press or Escape.
 */
export function SettingsGear({ calepinage = false }: { calepinage?: boolean }): JSX.Element {
  const unit = usePlanStore((s) => s.form.unit);
  const adjustStep = usePlanStore((s) => s.form.adjustStep);
  const setField = usePlanStore((s) => s.setField);
  const rowNums = usePlanStore((s) => s.rowNums);
  const setRowNums = usePlanStore((s) => s.setRowNums);
  const lbls = usePlanStore((s) => s.form.lbls);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent): void => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} style={{ position: 'absolute', top: 8, right: 8, zIndex: 20 }}>
      <button
        type="button"
        aria-label="Réglages d’affichage"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        style={{
          width: 36,
          height: 36,
          display: 'grid',
          placeItems: 'center',
          border: '1px solid var(--rule)',
          borderRadius: 8,
          background: open ? 'var(--cote)' : 'var(--panel2)',
          color: open ? 'var(--ground)' : 'var(--cote)',
          cursor: 'pointer',
          padding: 0,
        }}
      >
        <ToolbarIcon name="settings" />
      </button>
      {open && (
        <div
          style={{
            position: 'absolute',
            top: 42,
            right: 0,
            width: 'min(250px, calc(100vw - 40px))',
            padding: '12px 14px',
            background: 'var(--panel)',
            border: '1px solid var(--cote)',
            borderRadius: 8,
            boxShadow: '0 6px 20px rgba(0,0,0,.45)',
          }}
        >
          <Label>Unité de longueur</Label>
          <select value={unit} onChange={(e) => setField('unit', e.target.value as Unit)}>
            <option value="mm">Millimètres (mm)</option>
            <option value="cm">Centimètres (cm)</option>
          </select>
          {calepinage && (
            <>
              <Label>Réglage du pas du slider de longueur (mm)</Label>
              {/* The adjustment step stays in mm (internal slide granularity). */}
              <select value={String(adjustStep)} onChange={(e) => setField('adjustStep', Number(e.target.value))}>
                <option value="1">1 — au millimètre</option>
                <option value="5">5</option>
                <option value="10">10</option>
                <option value="25">25</option>
              </select>
              <CheckRow>
                <input
                  type="checkbox"
                  id="gear-rownums"
                  checked={rowNums}
                  onChange={(e) => setRowNums(e.target.checked)}
                />
                <label htmlFor="gear-rownums">Afficher les numéros de rangs</label>
              </CheckRow>
              <CheckRow>
                <input
                  type="checkbox"
                  id="gear-lbls"
                  checked={lbls}
                  onChange={(e) => setField('lbls', e.target.checked)}
                />
                <label htmlFor="gear-lbls">Coter chaque lame + liste de coupes</label>
              </CheckRow>
            </>
          )}
        </div>
      )}
    </div>
  );
}
