import { fmtLen } from '../../utils/units';
import { usePlanStore } from '../../store/usePlanStore';
import { CheckField } from '../controls/fields';
import { BenchTable } from '../takeoff/BenchTable';
import { OptimizePanel } from '../controls/OptimizePanel';
import { MotifCard } from './MotifCard';
import { MOTIFS, matchMotif, type Motif } from './motifs';

/** Step "Pose": pick the joint motif via SVG cards, plus advanced options. */
export function PosePanel(): JSX.Element {
  const form = usePlanStore((s) => s.form);
  const setField = usePlanStore((s) => s.setField);
  const current = matchMotif(form.mode, form.offsetFrac);
  const cst = form.mode === 'const';

  const apply = (m: Motif): void => {
    setField('mode', m.mode);
    if (m.mode === 'const' && m.offsetFrac != null) setField('offsetFrac', m.offsetFrac);
  };

  return (
    <div className="config-panel">
      <div className="config-panel-head">
        <h3>Quel motif de pose ?</h3>
        <p>Le décalage des joints de bout d'un rang au suivant.</p>
      </div>

      <div className="config-cards motif-cards">
        {MOTIFS.map((m) => (
          <MotifCard key={m.id} motif={m} selected={current.id === m.id} onSelect={() => apply(m)} />
        ))}
      </div>

      {/* Seed (first-row offset) is shown in constant mode — it is what the optimizer
          slides, so keep it visible (not buried in the accordion) to see it update. */}
      {cst && (
        <div className="config-seed">
          <span className="lbl">
            Recalage du 1<sup>er</sup> rang <span className="rv">{fmtLen(form.seed, form.unit)}</span>
          </span>
          <input
            type="range"
            value={form.seed}
            min={0}
            max={form.plankL - 100}
            step={form.adjustStep}
            onChange={(e) => setField('seed', e.target.valueAsNumber || 0)}
          />
        </div>
      )}

      {/* The optimizer slides the whole motif — only meaningful with a constant offset. */}
      {cst && (
        <div style={{ marginTop: 12 }}>
          <OptimizePanel />
        </div>
      )}

      <details className="config-disc">
        <summary>⚙ Réglages avancés</summary>
        <CheckField field="sym" id="sym" label="Répartition symétrique en largeur" />
        <CheckField field="avoidSelfReuse" id="avoidSelfReuse" label="Chute réemployée seulement dans un rang suivant" />
        <CheckField field="lbls" id="lbls" label="Coter chaque lame + liste de coupes" />
      </details>

      <div className="metre config-bench">
        <BenchTable />
      </div>
    </div>
  );
}
