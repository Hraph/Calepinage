import { useEffect, useState } from 'react';
import { useLayout } from '../hooks/useLayout';
import { usePersistence } from '../hooks/usePersistence';
import { useHistoryShortcuts } from '../hooks/useHistoryShortcuts';
import { usePlanStore } from '../store/usePlanStore';
import { HistoryControls } from '../components/controls/HistoryControls';
import { SettingsControls } from '../components/controls/SettingsControls';
import { PlankControls } from '../components/controls/PlankControls';
import { PoseControls } from '../components/controls/PoseControls';
import { OptimizePanel } from '../components/controls/OptimizePanel';
import { StockPanel } from '../components/controls/StockPanel';
import { ExportImportPanel } from '../components/controls/ExportImportPanel';
import { SavePanel } from '../components/controls/SavePanel';
import { PlanEditor } from '../components/plan/PlanEditor';
import { Progress } from '../components/takeoff/Progress';
import { TakeoffTable } from '../components/takeoff/TakeoffTable';
import { Notes } from '../components/takeoff/Notes';
import { BenchTable } from '../components/takeoff/BenchTable';
import { StockReuseTable } from '../components/takeoff/StockReuseTable';
import { CutList } from '../components/takeoff/CutList';

/** The single simulator page: controls sidebar + plan & metré column. */
export function SimulatorPage(): JSX.Element {
  usePersistence();
  useHistoryShortcuts();
  const d = useLayout();
  const showLabels = usePlanStore((s) => s.form.lbls);
  // Off-canvas settings drawer — the plan spans the full width and the drawer
  // slides in on demand. Open by default the first time only (localStorage flag).
  const [drawerOpen, setDrawerOpen] = useState(() => {
    try {
      return localStorage.getItem('cal.drawerSeen') !== '1';
    } catch {
      return true;
    }
  });
  const closeDrawer = (): void => {
    setDrawerOpen(false);
    try {
      localStorage.setItem('cal.drawerSeen', '1');
    } catch {
      /* localStorage unavailable */
    }
  };

  // Close the drawer on Escape.
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') closeDrawer();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawerOpen]);

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            type="button"
            className="drawer-toggle"
            aria-label="Ouvrir les réglages"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
          >
            ☰ Réglages
          </button>
          <h1>Plan de calepinage</h1>
        </div>
        <HistoryControls />
      </header>

      <div className="wrap">
        <aside className="controls-drawer" data-open={drawerOpen}>
          <div className="drawer-head">
            <span>Réglages</span>
            <button type="button" aria-label="Fermer les réglages" onClick={closeDrawer}>
              ×
            </button>
          </div>
          <SettingsControls />
          <PlankControls />
          <PoseControls />
          <OptimizePanel />
          <StockPanel />
          <ExportImportPanel />
          <SavePanel />
        </aside>
        <div className="drawer-backdrop" data-open={drawerOpen} onClick={closeDrawer} />

        <div>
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
          <StockReuseTable d={d} />
          {showLabels && <CutList d={d} />}
        </div>
      </div>
    </>
  );
}
