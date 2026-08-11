import { usePlanStore } from '../../store/usePlanStore';
import type { Unit } from '../../utils/units';

/** Global display/entry settings — length unit (mm / cm) and slider step. */
export function SettingsControls(): JSX.Element {
  const unit = usePlanStore((s) => s.form.unit);
  const adjustStep = usePlanStore((s) => s.form.adjustStep);
  const setField = usePlanStore((s) => s.setField);
  return (
    <fieldset>
      <legend>Réglages</legend>
      <span className="lbl">Unité de longueur</span>
      <select value={unit} onChange={(e) => setField('unit', e.target.value as Unit)}>
        <option value="mm">Millimètres (mm)</option>
        <option value="cm">Centimètres (cm)</option>
      </select>
      <span className="lbl">Réglage du pas du slider de longueur (mm)</span>
      {/* The adjustment step stays in mm (internal slide granularity). */}
      <select value={String(adjustStep)} onChange={(e) => setField('adjustStep', Number(e.target.value))}>
        <option value="1">1 — au millimètre</option>
        <option value="5">5</option>
        <option value="10">10</option>
        <option value="25">25</option>
      </select>
    </fieldset>
  );
}
