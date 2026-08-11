import { useLayout } from '../hooks/useLayout';
import { usePersistence } from '../hooks/usePersistence';
import { useHistoryShortcuts } from '../hooks/useHistoryShortcuts';
import { usePlanStore } from '../store/usePlanStore';
import { HistoryControls } from '../components/controls/HistoryControls';
import { SettingsControls } from '../components/controls/SettingsControls';
import { PieceControls } from '../components/controls/PieceControls';
import { LameControls } from '../components/controls/LameControls';
import { PoseControls } from '../components/controls/PoseControls';
import { OptimizePanel } from '../components/controls/OptimizePanel';
import { StockPanel } from '../components/controls/StockPanel';
import { ExportImportPanel } from '../components/controls/ExportImportPanel';
import { SavePanel } from '../components/controls/SavePanel';
import { PlanEditor } from '../components/plan/PlanEditor';
import { Progress } from '../components/metre/Progress';
import { MetreTable } from '../components/metre/MetreTable';
import { Notes } from '../components/metre/Notes';
import { BenchTable } from '../components/metre/BenchTable';
import { StockReuseTable } from '../components/metre/StockReuseTable';
import { CutList } from '../components/metre/CutList';

/** The single simulator page: controls sidebar + plan & metré column. */
export function SimulatorPage(): JSX.Element {
  usePersistence();
  useHistoryShortcuts();
  const d = useLayout();
  const showLabels = usePlanStore((s) => s.form.lbls);

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1>Plan de calepinage</h1>
          <div className="sub">Chambre · chape ciment · plan éditable</div>
        </div>
        <HistoryControls />
      </header>

      <div className="wrap">
        <div>
          <SettingsControls />
          <PieceControls />
          <LameControls />
          <PoseControls />
          <OptimizePanel />
          <StockPanel />
          <ExportImportPanel />
          <SavePanel />
        </div>

        <div>
          <PlanEditor d={d} />
          <Progress d={d} />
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
          <StockReuseTable d={d} />
          {showLabels && <CutList d={d} />}
        </div>
      </div>
    </>
  );
}
