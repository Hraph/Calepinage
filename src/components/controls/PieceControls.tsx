import { usePlanStore } from '../../store/usePlanStore';
import { NumberField } from './fields';
import type { Baie } from '../../types/engine';

/** Room dimensions, bay wall, out-of-square and expansion gap. */
export function PieceControls(): JSX.Element {
  const baie = usePlanStore((s) => s.form.baie);
  const setField = usePlanStore((s) => s.setField);
  return (
    <fieldset>
      <legend>Pièce</legend>
      <span className="lbl">Largeur × profondeur (mm)</span>
      <div className="duo">
        <NumberField field="lar" min={800} max={15000} step={10} />
        <NumberField field="pro" min={800} max={15000} step={10} />
      </div>
      <span className="lbl">Mur de la baie vitrée</span>
      <select value={baie} onChange={(e) => setField('baie', e.target.value as Baie)}>
        <option value="E">Droite</option>
        <option value="W">Gauche</option>
        <option value="N">Haut</option>
        <option value="S">Bas</option>
      </select>
      <span className="lbl">Hors d'aplomb du mur opposé (mm)</span>
      <NumberField field="skew" min={-200} max={200} step={1} />
      <span className="lbl">Jeu périphérique (mm)</span>
      <NumberField field="jeu" min={0} max={20} step={1} />
    </fieldset>
  );
}
