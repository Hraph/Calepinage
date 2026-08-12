import { DEFAULT_FORM } from '../../domain/form';
import type { PlanForm } from '../../types/form';
import { commit } from '../history';
import type { PlanState, StoreSet, StoreGet } from '../../types/plan';

/** Changing these inputs must NOT reset manual row overrides. */
const KEEP_OVERRIDES: ReadonlySet<keyof PlanForm> = new Set(['adjustStep', 'lbls']);

export const formSlice = (set: StoreSet, _get: StoreGet) => ({
  form: DEFAULT_FORM,

  setField: <K extends keyof PlanForm>(key: K, value: PlanForm[K]) =>
    set((s) => {
      const form = { ...s.form, [key]: value };
      const patch: Partial<PlanState> = {
        form,
        // Joint overrides only concern still-open rows; a layout-changing field
        // re-flows them. Laid rows are frozen separately (`laid`), untouched.
        rowOv: KEEP_OVERRIDES.has(key) ? s.rowOv : {},
      };
      return commit(s, patch, `field:${key}`);
    }),

  applyOptimization: (patch: Partial<PlanForm>) =>
    set((s) =>
      commit(s, {
        form: { ...s.form, ...patch },
        // Same semantics as setField: the motif re-flows the still-open rows.
        rowOv: {},
      }),
    ),
});
