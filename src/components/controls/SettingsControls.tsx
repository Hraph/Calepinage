import { usePlanStore } from '../../store/usePlanStore';
import type { Unit } from '../../utils/units';

/** Global display/entry settings — currently the length unit (mm / cm). */
export function SettingsControls(): JSX.Element {
  const unit = usePlanStore((s) => s.form.unit);
  const setField = usePlanStore((s) => s.setField);
  return (
    <fieldset>
      <legend>Réglages</legend>
      <span className="lbl">Unité de longueur</span>
      <select value={unit} onChange={(e) => setField('unit', e.target.value as Unit)}>
        <option value="mm">Millimètres (mm)</option>
        <option value="cm">Centimètres (cm)</option>
      </select>
    </fieldset>
  );
}
