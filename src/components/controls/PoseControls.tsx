import { fmtLen } from '../../utils/units';
import { usePlanStore } from '../../store/usePlanStore';
import { CheckField } from './fields';
import type { Mode, Sens } from '../../types/engine';
import type { WallFlip } from '../../types/form';

/** Laying options: direction, joints, offsets, symmetry and labels. */
export function PoseControls(): JSX.Element {
  const form = usePlanStore((s) => s.form);
  const setField = usePlanStore((s) => s.setField);
  const resetOverrides = usePlanStore((s) => s.resetOverrides);

  const uH = form.sens === 'perp' ? form.baie === 'E' || form.baie === 'W' : !(form.baie === 'E' || form.baie === 'W');
  const cst = form.mode === 'const';

  return (
    <fieldset>
      <legend>Pose</legend>
      <span className="lbl">Sens des lames</span>
      <select value={form.sens} onChange={(e) => setField('sens', e.target.value as Sens)}>
        <option value="perp">⊥ à la baie (lumière rasante)</option>
        <option value="para">∥ à la baie</option>
      </select>
      <button style={{ width: '100%', marginBottom: 4 }} onClick={() => resetOverrides()}>
        Réinitialiser les rangs ajustés
      </button>
      <span className="lbl">Premier rang contre le mur</span>
      <select value={form.wRow} onChange={(e) => setField('wRow', e.target.value as WallFlip)}>
        <option value="0">{uH ? 'Haut' : 'Gauche'}</option>
        <option value="1">{uH ? 'Bas' : 'Droite'}</option>
      </select>
      <span className="lbl">Départ des longueurs</span>
      <select value={form.wCol} onChange={(e) => setField('wCol', e.target.value as WallFlip)}>
        <option value="0">{uH ? 'Gauche' : 'Droite'}</option>
        <option value="1">{uH ? 'Droite' : 'Gauche'}</option>
      </select>
      <span className="lbl">Joints de bout</span>
      <select value={form.mode} onChange={(e) => setField('mode', e.target.value as Mode)}>
        <option value="bal">Bouts équilibrés — auto</option>
        <option value="const">Décalage constant</option>
      </select>
      <span className="lbl">Décalage (mode constant)</span>
      <select value={String(form.dec)} disabled={!cst} onChange={(e) => setField('dec', Number(e.target.value))}>
        <option value="0.3333">1/3 de lame</option>
        <option value="0.5">1/2 lame — coupe de pierre</option>
        <option value="0.25">1/4 de lame</option>
      </select>
      <span className="lbl">Pas de réglage (mm)</span>
      {/* The adjustment step stays in mm (internal slide granularity). */}
      <select value={String(form.pas)} onChange={(e) => setField('pas', Number(e.target.value))}>
        <option value="1">1 — au millimètre</option>
        <option value="5">5</option>
        <option value="10">10</option>
        <option value="25">25</option>
      </select>
      <span className="lbl">
        Recalage du 1<sup>er</sup> rang <span className="rv">{fmtLen(form.amo, form.unit)}</span>
      </span>
      <input
        type="range"
        value={form.amo}
        min={0}
        max={form.lameL - 100}
        step={form.pas}
        disabled={!cst}
        onChange={(e) => setField('amo', e.target.valueAsNumber || 0)}
      />
      <CheckField field="sym" id="sym" label="Répartition symétrique en largeur" />
      <CheckField field="avoidSelfReuse" id="avoidSelfReuse" label="Chute réemployée seulement dans un rang suivant" />
      <CheckField field="lbls" id="lbls" label="Coter chaque lame + liste de coupes" />
    </fieldset>
  );
}
