import type { InputHTMLAttributes } from 'react';
import { usePlanStore } from '../../store/usePlanStore';
import type { PlanForm } from '../../types/form';
import { fromDisplay, fromDisplayExact, scale, toDisplay } from '../../utils/units';

/** Keys of `PlanForm` whose value is a number. */
type NumericKeys = { [K in keyof PlanForm]: PlanForm[K] extends number ? K : never }[keyof PlanForm];
/** Keys of `PlanForm` whose value is a boolean. */
type BoolKeys = { [K in keyof PlanForm]: PlanForm[K] extends boolean ? K : never }[keyof PlanForm];

type NumberFieldProps = { field: NumericKeys; decimal?: boolean } & Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange' | 'type'
>;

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
    <div className="chk">
      <input type="checkbox" id={id} checked={checked} onChange={(e) => setField(field, e.target.checked)} />
      <label htmlFor={id}>{label}</label>
    </div>
  );
}
