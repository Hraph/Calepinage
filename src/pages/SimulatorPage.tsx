import { useRef } from 'react';
import { useLayout } from '../hooks/useLayout';
import { usePersistence } from '../hooks/usePersistence';
import { useHistoryShortcuts } from '../hooks/useHistoryShortcuts';
import { usePlanStore } from '../store/usePlanStore';
import { HistoryControls } from '../components/controls/HistoryControls';
import { StepBar } from '../components/nav/StepBar';
import { PoseStep } from '../components/controls/PoseStep';
import { StockPanel } from '../components/controls/StockPanel';
import { PlanEditor } from '../components/plan/PlanEditor';
import { Progress } from '../components/takeoff/Progress';
import { TakeoffTable } from '../components/takeoff/TakeoffTable';
import { Notes } from '../components/takeoff/Notes';
import { BenchTable } from '../components/takeoff/BenchTable';
import { StockReuseTable } from '../components/takeoff/StockReuseTable';
import { CutList } from '../components/takeoff/CutList';

/** The single simulator page: a 3-step wizard (plan → pose → result). */
export function SimulatorPage(): JSX.Element {
  usePersistence();
  useHistoryShortcuts();
  const d = useLayout();
  const mode = usePlanStore((s) => s.mode);
  const showLabels = usePlanStore((s) => s.form.lbls);
  const mainRef = useRef<HTMLDivElement>(null);

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <h1>Plan de calepinage</h1>
        <HistoryControls />
      </header>

      <StepBar fullscreenTarget={mainRef} />

      <div ref={mainRef} className="step-main">
        {mode === 'plan' && <PlanEditor d={d} />}
        {mode === 'pose' && <PoseStep />}
        {mode === 'result' && (
          <>
            <PlanEditor d={d} />
            <Progress d={d} />
            <div className="metre">
              <h2>Métré</h2>
              <div>
                <TakeoffTable d={d} />
              </div>
              <div className="notes">
                <Notes d={d} />
              </div>
            </div>
            <div className="metre">
              <BenchTable />
            </div>
            <StockPanel />
            <StockReuseTable d={d} />
            {showLabels && <CutList d={d} />}
          </>
        )}
      </div>
    </>
  );
}
