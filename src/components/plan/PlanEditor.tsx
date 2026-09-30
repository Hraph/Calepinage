import { useEffect } from 'react';
import { usePlanStore } from '../../store/usePlanStore';
import { useIsMobile } from '../../hooks/useResponsive';
import { MultiBar } from './toolbar/MultiBar';
import { PlanCanvas } from './canvas/PlanCanvas';
import { PlanSvg } from './svg/PlanSvg';
import { SettingsGear } from './toolbar/SettingsGear';
import { PlanErrorBanner } from './canvas/PlanErrorBanner';
import { VerticalToolbar } from './toolbar/VerticalToolbar';
import { PlankEditorLayer } from './popover/PlankEditorLayer';
import { usePlankEditor } from './popover/usePlankEditor';
import type { LayoutResult } from '../../types/engine';

/** Plan figure + inline editing popover (opened by tapping / double-clicking a plank). */
export function PlanEditor({ d }: { d: LayoutResult }): JSX.Element {
  const mode = usePlanStore((s) => s.mode);
  const multi = usePlanStore((s) => s.multi);
  const planError = usePlanStore((s) => s.planError);
  const planNotice = usePlanStore((s) => s.planNotice);
  const clearPlanNotice = usePlanStore((s) => s.clearPlanNotice);
  const isMobile = useIsMobile();
  const { editor, open, close, wrapRef, popRef } = usePlankEditor();

  // The lock-release notice is informational: it fades out on its own.
  useEffect(() => {
    if (!planNotice) return;
    const t = window.setTimeout(clearPlanNotice, 4000);
    return () => window.clearTimeout(t);
  }, [planNotice, clearPlanNotice]);

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      {mode === 'plan' ? (
        <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: 12, alignItems: 'stretch' }}>
          <VerticalToolbar />
          <figure style={{ flex: 1, minWidth: 0, margin: 0 }}>
            <PlanCanvas />
          </figure>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: 12, alignItems: 'stretch' }}>
          <figure style={{ flex: 1, minWidth: 0, margin: 0, position: 'relative' }}>
            <PlanSvg d={d} onEdit={open} selPiece={editor ? { key: editor.key, idx: editor.pieceIdx } : null} />
            <SettingsGear calepinage />
          </figure>
          {/* Desktop: an always-present right column (empty until a plank is clicked)
              so opening/closing the editor never reflows the plan. Mobile: a bottom
              sheet rendered only while editing. */}
          <PlankEditorLayer editor={editor} popRef={popRef} isMobile={isMobile} d={d} onClose={close} />
        </div>
      )}
      {mode === 'plan' && multi && <MultiBar />}
      {mode === 'plan' && planError && <PlanErrorBanner message={planError} />}
      {mode === 'plan' && !planError && planNotice && <PlanErrorBanner message={planNotice} info />}
    </div>
  );
}
