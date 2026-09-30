import { usePlanStore } from '../../store/usePlanStore';
import { fromDisplay, fromDisplayExact, scale, toDisplay } from '../../utils/units';
import { CheckRow } from '../ui/primitives';
import type { BoolKeys, NumberFieldProps } from '../../types/fields';

/** Scale a mm-valued bound/step prop into the active display unit. */
const scaleProp = (p: number | string | undefined, unit: 'mm' | 'cm'): number | undefined =>
  p === undefined || p === '' ? undefined : scale(Number(p), unit);

/**
 * Controlled number input bound to a numeric form field. Values are stored in
 * mm internally but shown/entered in the active display unit; `min`/`max`/`step`
 * props are expressed in mm by callers and scaled to the display unit here.
 */
export function NumberField({ field, min, max, step, decimal, ...rest }: NumberFieldProps): JSX.Element {
  const value = usePlanStore((s) => s.form[field]);
  const unit = usePlanStore((s) => s.form.unit);
  const setField = usePlanStore((s) => s.setField);
  const toInternal = decimal ? fromDisplayExact : fromDisplay;
  return (
    <input
      type="number"
      value={toDisplay(value, unit)}
      min={scaleProp(min, unit)}
      max={scaleProp(max, unit)}
      step={decimal ? 'any' : scaleProp(step, unit)}
      onChange={(e) =>
        setField(field, Number.isNaN(e.target.valueAsNumber) ? 0 : toInternal(e.target.valueAsNumber, unit))
      }
      {...rest}
    />
  );
}

/** Controlled checkbox bound to a boolean form field. */
export function CheckField({ field, id, label }: { field: BoolKeys; id: string; label: string }): JSX.Element {
  const checked = usePlanStore((s) => s.form[field]);
  const setField = usePlanStore((s) => s.setField);
  return (
    <CheckRow>
      <input type="checkbox" id={id} checked={checked} onChange={(e) => setField(field, e.target.checked)} />
      <label htmlFor={id}>{label}</label>
    </CheckRow>
  );
}

/**
 * Select bound to `adjustStep` — the granularity (mm) of the length sliders
 * (plank lengths, first-row recalibration, row shift). Stays in mm whatever the
 * display unit.
 */
export function AdjustStepSelect(props: React.SelectHTMLAttributes<HTMLSelectElement>): JSX.Element {
  const adjustStep = usePlanStore((s) => s.form.adjustStep);
  const setField = usePlanStore((s) => s.setField);
  return (
    <select value={String(adjustStep)} onChange={(e) => setField('adjustStep', Number(e.target.value))} {...props}>
      <option value="1">1 — au millimètre</option>
      <option value="5">5</option>
      <option value="10">10</option>
      <option value="25">25</option>
    </select>
  );
}
