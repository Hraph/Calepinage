import { usePlanStore } from '../../store/usePlanStore';
import { NumberField } from './fields';

/** Plank dimensions and minimum cut length. */
export function LameControls(): JSX.Element {
  const unit = usePlanStore((s) => s.form.unit);
  return (
    <fieldset>
      <legend>Lame</legend>
      <span className="lbl">Longueur × largeur ({unit})</span>
      <div className="duo">
        <NumberField field="lameL" min={300} max={5000} step={10} />
        <NumberField field="lameW" min={50} max={400} step={5} />
      </div>
      <span className="lbl">Longueur mini d'une coupe ({unit})</span>
      <NumberField field="minL" min={80} max={1200} step={10} />
    </fieldset>
  );
}
