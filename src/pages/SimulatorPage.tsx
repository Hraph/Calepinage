import { useLayout } from '../hooks/useLayout';
import { usePersistence } from '../hooks/usePersistence';
import { usePlanStore } from '../store/usePlanStore';
import { PieceControls } from '../components/controls/PieceControls';
import { LameControls } from '../components/controls/LameControls';
import { PoseControls } from '../components/controls/PoseControls';
import { SelectedRowControls } from '../components/controls/SelectedRowControls';
import { BlocksPanel } from '../components/controls/BlocksPanel';
import { ExportImportPanel } from '../components/controls/ExportImportPanel';
import { SavePanel } from '../components/controls/SavePanel';
import { PlanSvg } from '../components/plan/PlanSvg';
import { MetreTable } from '../components/metre/MetreTable';
import { Notes } from '../components/metre/Notes';
import { BenchTable } from '../components/metre/BenchTable';
import { CutList } from '../components/metre/CutList';

/** The single simulator page: controls sidebar + plan & metré column. */
export function SimulatorPage(): JSX.Element {
  usePersistence();
  const d = useLayout();
  const showLabels = usePlanStore((s) => s.form.lbls);

  return (
    <>
      <header>
        <h1>Plan de calepinage</h1>
        <div className="sub">Chambre · chape ciment · plan éditable</div>
      </header>

      <div className="wrap">
        <div>
          <PieceControls />
          <LameControls />
          <PoseControls />
          <SelectedRowControls d={d} />
          <BlocksPanel />
          <ExportImportPanel />
          <SavePanel />
        </div>

        <div>
          <figure>
            <PlanSvg d={d} />
          </figure>
          <div className="metre">
            <h2>Métré</h2>
            <div>
              <MetreTable d={d} />
            </div>
            <div className="notes">
              <Notes d={d} />
            </div>
          </div>
          <div className="metre">
            <BenchTable d={d} />
          </div>
          {showLabels && <CutList d={d} />}
        </div>
      </div>
    </>
  );
}
