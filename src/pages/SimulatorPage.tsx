import { useRef } from 'react';
import { useLayout } from '../hooks/useLayout';
import { usePersistence } from '../hooks/usePersistence';
import { useHistoryShortcuts } from '../hooks/useHistoryShortcuts';
import { usePlanStore } from '../store/usePlanStore';
import { HistoryControls } from '../components/controls/HistoryControls';
import { StepBar } from '../components/nav/StepBar';
import { ConfigStep } from '../components/config/ConfigStep';
import { StockPanel } from '../components/controls/StockPanel';
import { PlanEditor } from '../components/plan/PlanEditor';
import { Progress } from '../components/takeoff/Progress';
import { TakeoffTable } from '../components/takeoff/TakeoffTable';
import { Notes } from '../components/takeoff/Notes';
import { StockReuseTable } from '../components/takeoff/StockReuseTable';
import { CutList } from '../components/takeoff/CutList';
import { Metre, MetreCols } from '../components/takeoff/takeoff.styles';
import { PageHeader, StepMain } from './SimulatorPage.styles';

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
      <PageHeader>
        <h1>Plan de calepinage</h1>
        <HistoryControls />
      </PageHeader>

      <StepBar fullscreenTarget={mainRef} />

      <StepMain ref={mainRef}>
        {mode === 'plan' && <PlanEditor d={d} />}
        {mode === 'pose' && <ConfigStep d={d} />}
        {mode === 'result' && (
          <>
            <PlanEditor d={d} />
            <StockPanel />
            <Progress d={d} />
            <Metre>
              <h2>Métré</h2>
              <MetreCols>
                <TakeoffTable d={d} />
              </MetreCols>
              <div className="notes">
                <Notes d={d} />
              </div>
            </Metre>
            <StockReuseTable d={d} />
            {showLabels && <CutList d={d} />}
          </>
        )}
      </StepMain>
    </>
  );
}
