import { usePlanStore } from '../../store/usePlanStore';
import { NumberField } from './fields';
import type { Baie } from '../../types/engine';

/** Bay wall and expansion gap (the room shape is edited on the plan canvas). */
export function PieceControls(): JSX.Element {
  const baie = usePlanStore((s) => s.form.baie);
  const unit = usePlanStore((s) => s.form.unit);
  const setField = usePlanStore((s) => s.setField);
  return (
    <fieldset>
      <legend>Pièce</legend>
      <span className="lbl">Mur de la baie vitrée</span>
      <select value={baie} onChange={(e) => setField('baie', e.target.value as Baie)}>
        <option value="E">Droite</option>
        <option value="W">Gauche</option>
        <option value="N">Haut</option>
        <option value="S">Bas</option>
      </select>
      <span className="lbl">Jeu périphérique ({unit})</span>
      <NumberField field="jeu" min={0} max={20} step={1} />
    </fieldset>
  );
}
