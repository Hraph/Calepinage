import type { InputHTMLAttributes } from 'react';
import { usePlanStore } from '../../store/usePlanStore';
import type { PlanForm } from '../../types/form';

/** Keys of `PlanForm` whose value is a number. */
type NumericKeys = { [K in keyof PlanForm]: PlanForm[K] extends number ? K : never }[keyof PlanForm];
/** Keys of `PlanForm` whose value is a boolean. */
type BoolKeys = { [K in keyof PlanForm]: PlanForm[K] extends boolean ? K : never }[keyof PlanForm];

type NumberFieldProps = { field: NumericKeys } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'>;

/** Controlled number input bound to a numeric form field. */
export function NumberField({ field, ...rest }: NumberFieldProps): JSX.Element {
  const value = usePlanStore((s) => s.form[field]);
  const setField = usePlanStore((s) => s.setField);
  return (
    <input
      type="number"
      value={value}
      onChange={(e) => setField(field, Number.isNaN(e.target.valueAsNumber) ? 0 : e.target.valueAsNumber)}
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
