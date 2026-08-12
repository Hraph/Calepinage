import { usePlanStore } from '../../store/usePlanStore';
import { toDisplay } from '../../utils/units';
import { CheckField, NumberField } from '../controls/fields';
import { Duo, Label } from '../ui/primitives';
import { Cards, Disc, Eyebrow, PanelHead, Row2, Standards } from './config.styles';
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
    <div>
      <PanelHead>
        <h3>Quel est le format du produit ?</h3>
        <p>Sélectionnez un format courant ou saisissez les dimensions de l'emballage.</p>
      </PanelHead>

      <Eyebrow>Formats courants pour lames clipsables</Eyebrow>
      <Cards>
        {COMMON_FORMATS.map((f) => (
          <FormatCard key={f.id} format={f} selected={matched?.id === f.id} onSelect={() => apply(f)} />
        ))}
      </Cards>

      <Row2>
        <Standards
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
        </Standards>
        <Disc data-active={isCustom} open={isCustom}>
          <summary>⇋ Dimensions personnalisées</summary>
          <Label>Longueur × largeur ({unit})</Label>
          <Duo>
            <NumberField field="plankL" min={300} max={5000} step={10} />
            <NumberField field="plankW" min={50} max={400} step={5} />
          </Duo>
        </Disc>
      </Row2>

      <Disc>
        <summary>⚙ Réglages techniques</summary>
        <Label>Jeu périphérique ({unit})</Label>
        <NumberField field="gap" min={0} max={20} step={1} />
        <Label>Longueur mini d'une coupe ({unit})</Label>
        {auto ? (
          <input type="number" value={toDisplay(2 * plankW, unit)} disabled readOnly />
        ) : (
          <NumberField field="minL" min={80} max={1200} decimal />
        )}
        <CheckField field="minLAuto" id="minLAuto" label="Auto (2× la largeur de lame)" />
      </Disc>
    </div>
  );
}
