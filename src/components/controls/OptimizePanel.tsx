import { useState } from 'react';
import { useLayout } from '../../hooks/useLayout';
import { usePlanStore } from '../../store/usePlanStore';
import { analyzeCuts } from '../../domain/cutQuality';
import { optimize } from '../../domain/optimize';
import type { OptReport } from '../../types/optimize';
import { NARROW_CUT_W, SMALL_CUT_AREA, SMALL_CUT_LEN } from '../../domain/constants';

/** "Improve cuts": slide the motif to minimize problematic cuts. */
export function OptimizePanel(): JSX.Element {
  const d = useLayout();
  const form = usePlanStore((s) => s.form);
  const geometry = usePlanStore((s) => s.geometry);
  const blocks = usePlanStore((s) => s.blocks);
  const rowOv = usePlanStore((s) => s.rowOv);
  const laid = usePlanStore((s) => s.laid);
  const validated = usePlanStore((s) => s.validated);

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [report, setReport] = useState<OptReport | null>(null);

  const live = analyzeCuts(d);
  const clean = live.smallCuts + live.narrowCuts === 0;

  const run = async (): Promise<void> => {
    setRunning(true);
    setProgress(0);
    setReport(null);
    const rep = await optimize(form, geometry, blocks, rowOv, laid, new Set(validated), setProgress);
    if (rep.improved && rep.patch) usePlanStore.getState().applyOptimization(rep.patch);
    setReport(rep);
    setRunning(false);
  };

  const revert = (): void => {
    usePlanStore.getState().undo();
    setReport(null);
  };

  const pct = (n: number): string => `${n.toFixed(1)} %`;

  return (
    <fieldset>
      <legend>Améliorer les découpes</legend>
      <p className="sub" style={{ marginTop: 0 }}>
        Le placement fait glisser tout le motif sur la pièce. La taille et l'angle des éléments ne
        changent pas.
      </p>

      <div className={clean ? 'ok' : 'flag'}>
        {clean
          ? 'Aucune petite coupe sous le seuil'
          : `${live.smallCuts} petite${live.smallCuts > 1 ? 's' : ''} coupe${live.smallCuts > 1 ? 's' : ''} · ${live.narrowCuts} étroite${live.narrowCuts > 1 ? 's' : ''}`}
      </div>
      <p className="sub">
        Seuil parquet : {SMALL_CUT_LEN} mm dans le sens de la lame, {NARROW_CUT_W} mm en largeur et{' '}
        {SMALL_CUT_AREA} mm² de surface. Les fragments concernés sont signalés en rouge sur le plan.
      </p>

      <button style={{ width: '100%' }} disabled={running} onClick={run}>
        {running ? `Optimisation… ${Math.round(progress * 100)} %` : '✨ Optimiser le placement'}
      </button>
      {running && <progress value={progress} max={1} style={{ width: '100%', marginTop: 4 }} />}

      <p className="sub">
        Compare automatiquement plusieurs positions du motif et modes de joints (équilibré ↔
        décalage constant) et conserve le placement le plus propre.
      </p>

      {report && !running && (
        <div style={{ marginTop: 6 }}>
          <div className="row">
            <span>Petites coupes</span>
            <span>
              {report.before.smallCuts} → <b>{report.after.smallCuts}</b>
            </span>
          </div>
          <div className="row">
            <span>Coupes étroites</span>
            <span>
              {report.before.narrowCuts} → <b>{report.after.narrowCuts}</b>
            </span>
          </div>
          <div className="row">
            <span>Pertes de pose</span>
            <span>
              {pct(report.before.lossPct)} → <b>{pct(report.after.lossPct)}</b>
            </span>
          </div>
          {report.improved ? (
            <button style={{ width: '100%', marginTop: 6 }} onClick={revert}>
              ↶ Revenir en arrière
            </button>
          ) : (
            <p className="sub">
              Aucun meilleur placement trouvé — aucun des {report.evaluated} placements comparés ne
              fait mieux que la position actuelle.
            </p>
          )}
        </div>
      )}
    </fieldset>
  );
}
