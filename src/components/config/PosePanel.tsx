import { fmtLen } from '../../utils/units';
import { usePlanStore } from '../../store/usePlanStore';
import { useLayout } from '../../hooks/useLayout';
import { AdjustStepSelect, CheckField } from '../controls/fields';
import { BenchTable } from '../takeoff/BenchTable';
import { Metre } from '../takeoff/takeoff.styles';
import { OptimizePanel } from '../controls/OptimizePanel';
import { CheckRow, Label, RightValue } from '../ui/primitives';
import { Disc, Hint, MotifCards, PanelHead, Seed } from './config.styles';
import { MotifCard } from './MotifCard';
import { MOTIFS, matchMotif, type Motif } from './motifs';

/** Step "Pose": pick the joint motif via SVG cards, plus advanced options. */
export function PosePanel(): JSX.Element {
  const form = usePlanStore((s) => s.form);
  const setField = usePlanStore((s) => s.setField);
  const current = matchMotif(form.mode, form.offsetFrac);
  const cst = form.mode === 'const';
  const { widths } = useLayout();

  const apply = (m: Motif): void => {
    setField('mode', m.mode);
    if (m.mode === 'const' && m.offsetFrac != null) setField('offsetFrac', m.offsetFrac);
  };

  return (
    <div>
      <PanelHead>
        <h3>Quel motif de pose ?</h3>
        <p>Le décalage des joints de bout d'un rang au suivant.</p>
      </PanelHead>

      <MotifCards>
        {MOTIFS.map((m) => (
          <MotifCard key={m.id} motif={m} selected={current.id === m.id} onSelect={() => apply(m)} />
        ))}
      </MotifCards>

      {/* Seed (first-row offset) is shown in constant mode — it is what the optimizer
          slides, so keep it visible (not buried in the accordion) to see it update. */}
      {cst && (
        <Seed>
          <Label>
            Recalage du 1<sup>er</sup> rang <RightValue>{fmtLen(form.seed, form.unit)}</RightValue>
          </Label>
          <input
            type="range"
            value={form.seed}
            min={0}
            max={form.plankL - 100}
            step={form.adjustStep}
            onChange={(e) => setField('seed', e.target.valueAsNumber || 0)}
          />
        </Seed>
      )}

      {/* Row grid shift across the width: moves every row edge (and the ripped
          rows) — e.g. to line a row up with a door jamb. */}
      <Seed>
        <Label>
          Décalage des rangs <RightValue>{fmtLen(form.rowShift, form.unit)}</RightValue>
        </Label>
        <input
          type="range"
          aria-label="Décalage des rangs"
          value={form.rowShift}
          min={0}
          max={form.plankW - form.adjustStep}
          step={form.adjustStep}
          onChange={(e) => setField('rowShift', e.target.valueAsNumber || 0)}
        />
        {widths.length > 0 && (
          <Hint>
            1<sup>er</sup> rang {fmtLen(widths[0], form.unit)} · dernier {fmtLen(widths[widths.length - 1], form.unit)}
            {form.rowShift > 0 && form.sym ? ' · remplace la répartition symétrique' : ''}
          </Hint>
        )}
      </Seed>

      {/* Granularity of the sliders above (and of the plank length editor). */}
      <Seed>
        <Label>Pas des curseurs (mm)</Label>
        <AdjustStepSelect aria-label="Pas des curseurs (mm)" />
      </Seed>

      {/* The optimizer slides the whole motif — only meaningful with a constant offset. */}
      {cst && (
        <div style={{ marginTop: 12 }}>
          <OptimizePanel />
        </div>
      )}

      <Disc>
        <summary>⚙ Réglages avancés</summary>
        <CheckField field="sym" id="sym" label="Répartition symétrique en largeur" />
        {/* Inverse of the `avoidSelfReuse` flag: checked = allow reusing an off-cut in the same row. */}
        <CheckRow>
          <input
            type="checkbox"
            id="self-reuse"
            checked={!form.avoidSelfReuse}
            onChange={(e) => setField('avoidSelfReuse', !e.target.checked)}
          />
          <label htmlFor="self-reuse">Réemploi d'une chute possible dans le même rang</label>
        </CheckRow>
      </Disc>

      <Metre>
        <BenchTable />
      </Metre>
    </div>
  );
}
