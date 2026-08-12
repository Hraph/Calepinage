import { usePlanStore } from '../../store/usePlanStore';
import { toDisplay } from '../../utils/units';
import { CheckField, NumberField } from '../controls/fields';
import { FormatCard } from './FormatCard';
import { COMMON_FORMATS, STANDARD_FORMATS, fmtFormat, matchFormat, type PlankFormat } from './formats';

/** Step "Format": pick the plank size (cards + standards menu + custom), plus technical settings. */
export function FormatPanel(): JSX.Element {
  const unit = usePlanStore((s) => s.form.unit);
  const plankL = usePlanStore((s) => s.form.plankL);
  const plankW = usePlanStore((s) => s.form.plankW);
  const auto = usePlanStore((s) => s.form.minLAuto);
  const setField = usePlanStore((s) => s.setField);

  const matched = matchFormat(plankL, plankW);
  const standardValue = STANDARD_FORMATS.some((f) => f.id === matched?.id) ? matched!.id : '';
  const isCustom = !matched;

  const apply = (f: PlankFormat): void => {
    setField('plankL', f.plankL);
    setField('plankW', f.plankW);
  };

  return (
    <div className="config-panel">
      <div className="config-panel-head">
        <h3>Quel est le format du produit ?</h3>
        <p>Sélectionnez un format courant ou saisissez les dimensions de l'emballage.</p>
      </div>

      <span className="config-eyebrow">Formats courants pour lames clipsables</span>
      <div className="config-cards">
        {COMMON_FORMATS.map((f) => (
          <FormatCard key={f.id} format={f} selected={matched?.id === f.id} onSelect={() => apply(f)} />
        ))}
      </div>

      <div className="config-row2">
        <select
          className="config-standards"
          data-active={!!standardValue}
          value={standardValue}
          onChange={(e) => {
            const f = STANDARD_FORMATS.find((x) => x.id === e.target.value);
            if (f) apply(f);
          }}
        >
          <option value="">Autres formats standards…</option>
          {STANDARD_FORMATS.map((f) => (
            <option key={f.id} value={f.id}>
              {fmtFormat(f.plankL, f.plankW)}
            </option>
          ))}
        </select>
        <details className="config-disc" data-active={isCustom} open={isCustom}>
          <summary>⇋ Dimensions personnalisées</summary>
          <span className="lbl">Longueur × largeur ({unit})</span>
          <div className="duo">
            <NumberField field="plankL" min={300} max={5000} step={10} />
            <NumberField field="plankW" min={50} max={400} step={5} />
          </div>
        </details>
      </div>

      <details className="config-disc">
        <summary>⚙ Réglages techniques</summary>
        <span className="lbl">Jeu périphérique ({unit})</span>
        <NumberField field="gap" min={0} max={20} step={1} />
        <span className="lbl">Longueur mini d'une coupe ({unit})</span>
        {auto ? (
          <input type="number" value={toDisplay(2 * plankW, unit)} disabled readOnly />
        ) : (
          <NumberField field="minL" min={80} max={1200} decimal />
        )}
        <CheckField field="minLAuto" id="minLAuto" label="Auto (2× la largeur de lame)" />
      </details>
    </div>
  );
}
