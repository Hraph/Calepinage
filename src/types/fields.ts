import type { InputHTMLAttributes } from 'react';
import type { PlanForm } from './form';

/** Keys of `PlanForm` whose value is a number. */
export type NumericKeys = { [K in keyof PlanForm]: PlanForm[K] extends number ? K : never }[keyof PlanForm];
/** Keys of `PlanForm` whose value is a boolean. */
export type BoolKeys = { [K in keyof PlanForm]: PlanForm[K] extends boolean ? K : never }[keyof PlanForm];

export type NumberFieldProps = { field: NumericKeys; decimal?: boolean } & Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange' | 'type'
>;
