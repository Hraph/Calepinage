import { fmtLen } from '../../utils/units';
import { usePlanStore } from '../../store/usePlanStore';
import { CheckField, NumberField } from './fields';
import type { Mode, Sens } from '../../types/engine';
import type { WallFlip } from '../../types/form';

/** Laying options: direction, joints, offsets, symmetry and labels. */
export function PoseControls(): JSX.Element {
  const form = usePlanStore((s) => s.form);
  const setField = usePlanStore((s) => s.setField);
  const resetOverrides = usePlanStore((s) => s.resetOverrides);
  const hasOverrides = usePlanStore((s) => Object.keys(s.rowOv).length > 0);

  const uH = form.sens === 'perp';
  const cst = form.mode === 'const';

  const askResetOverrides = (): void => {
    if (!hasOverrides) return;
    if (window.confirm('Réinitialiser les rangs ajustés ? Tous les ajustements manuels seront perdus.')) {
      resetOverrides();
    }
  };

  return (
    <fieldset>
      <legend>Pose</legend>
      <span className="lbl">Jeu périphérique ({form.unit})</span>
      <NumberField field="jeu" min={0} max={20} step={1} />
      <span className="lbl">Sens des lames</span>
      <select value={form.sens} onChange={(e) => setField('sens', e.target.value as Sens)}>
        <option value="perp">⊥ au mur de départ (lumière rasante)</option>
        <option value="para">∥ au mur de départ</option>
      </select>
      <button style={{ width: '100%', marginBottom: 4 }} disabled={!hasOverrides} onClick={askResetOverrides}>
        Réinitialiser les rangs ajustés
      </button>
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
