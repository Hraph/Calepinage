import { useMemo, type ReactNode } from 'react';
import { EPS } from '../../domain/constants';
import { fmtLen } from '../../utils/units';
import { toEngineState } from '../../domain/engineState';
import { BenchService } from '../../services/BenchService';
import { usePlanStore } from '../../store/usePlanStore';
import type { LayoutResult } from '../../types/engine';

const bench = new BenchService();

/** Comparison of end-joint modes at constant dimensions. */
export function BenchTable({ d }: { d: LayoutResult }): JSX.Element {
  const form = usePlanStore((s) => s.form);
  const geometry = usePlanStore((s) => s.geometry);
  const blocks = usePlanStore((s) => s.blocks);
  const rowOv = usePlanStore((s) => s.rowOv);

  const { result, gapMin2 } = useMemo(() => {
    const st = toEngineState(form, geometry);
    return { result: bench.compare(st, blocks, rowOv), gapMin2: 2 * st.W };
  }, [form, geometry, blocks, rowOv]);

  const min = Math.min(...result.runs.map((r) => r.planks));
  const dpl = result.flipPlanks - d.planks;
  const fl: ReactNode =
    dpl === 0 ? (
      `Inverser le départ des longueurs ne change rien ici.`
    ) : dpl < 0 ? (
      <b>
        Inverser le départ des longueurs économise {-dpl} lame{-dpl > 1 ? 's' : ''}.
      </b>
    ) : (
      `Le départ des longueurs actuel est le bon (l'autre sens coûte ${dpl} lame${dpl > 1 ? 's' : ''}).`
    );

  return (
    <>
      <h2>Comparatif des modes — mode courant, cotes courantes</h2>
      {result.runs.map((r, i) => {
        const win = r.planks === min;
        const ko = r.gap < gapMin2 - EPS;
        return (
          <div className="cut" key={i}>
            <span>
              {win ? '◆ ' : '  '}
              {r.nm}
            </span>
            <span>
              {r.planks} lames · {r.pct.toFixed(1)} % de perte · décalage{' '}
              <b className={ko ? 'flag' : 'ok'}>{fmtLen(r.gap, form.unit, { suffix: false })}</b>
            </span>
          </div>
        );
      })}
      <div className="notes">
        <p>{fl}</p>
        <p>◆ = moins de lames achetées. Un décalage en rouge est sous 2 × la largeur de lame ({fmtLen(gapMin2, form.unit)}).</p>
      </div>
    </>
  );
}
