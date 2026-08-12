import { usePlanStore } from '../../store/usePlanStore';
import { toDisplay } from '../../utils/units';
import { Duo, Label } from '../ui/primitives';
import { CheckField, NumberField } from './fields';

/** Plank dimensions and minimum cut length. */
export function PlankControls(): JSX.Element {
  const unit = usePlanStore((s) => s.form.unit);
  const auto = usePlanStore((s) => s.form.minLAuto);
  const plankW = usePlanStore((s) => s.form.plankW);
  return (
    <fieldset>
      <legend>Lame</legend>
      <Label>Longueur × largeur ({unit})</Label>
      <Duo>
        <NumberField field="plankL" min={300} max={5000} step={10} />
        <NumberField field="plankW" min={50} max={400} step={5} />
      </Duo>
      <Label>Longueur mini d'une coupe ({unit})</Label>
      {auto ? (
        <input type="number" value={toDisplay(2 * plankW, unit)} disabled readOnly />
      ) : (
        <NumberField field="minL" min={80} max={1200} decimal />
      )}
      <CheckField field="minLAuto" id="minLAuto" label="Auto (2× la largeur de lame)" />
    </fieldset>
  );
}
