import { Fragment, useState } from 'react';
import { usePlanStore } from '../../store/usePlanStore';
import { useExportImport } from '../../hooks/useExportImport';
import { ToolbarIcon } from '../plan/toolbar/ToolbarIcon';
import { ExportImportMenu } from '../controls/ExportImportMenu';
import type { PlanMode } from '../../types/plan';

const STEPS: { mode: PlanMode; icon: string; title: string; sub: string }[] = [
  { mode: 'plan', icon: 'step-plan', title: 'Plan', sub: 'Pièce et obstacles' },
  { mode: 'pose', icon: 'step-pose', title: 'Réglage de la pose', sub: 'Matériau et pose' },
  { mode: 'result', icon: 'step-result', title: 'Résultat', sub: 'Plan et chiffrage' },
];

/** The 3-step wizard navigation bar + export/share/fullscreen action cluster. */
export function StepBar({ fullscreenTarget }: { fullscreenTarget: React.RefObject<HTMLElement> }): JSX.Element {
  const mode = usePlanStore((s) => s.mode);
  const setMode = usePlanStore((s) => s.setMode);
  const { shareUrl } = useExportImport();
  const [copied, setCopied] = useState(false);

  const onShare = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(shareUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  };

  const onFullscreen = (): void => {
    const el = fullscreenTarget.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.();
  };

  return (
    <div className="stepbar">
      <div className="stepbar-steps">
        {STEPS.map((s, i) => (
          <Fragment key={s.mode}>
            {i > 0 && <span className="step-line" aria-hidden />}
            <button
              type="button"
              className="step"
              data-active={mode === s.mode}
              aria-current={mode === s.mode ? 'step' : undefined}
              onClick={() => setMode(s.mode)}
            >
              <span className="step-dot">
                <ToolbarIcon name={s.icon} />
              </span>
              <span className="step-text">
                <span className="step-title">{s.title}</span>
                <span className="step-sub">{s.sub}</span>
              </span>
            </button>
          </Fragment>
        ))}
      </div>

      <div className="stepbar-actions">
        <ExportImportMenu />
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className="stepbar-action"
            aria-label={copied ? 'Lien copié' : 'Partager le lien'}
            data-active={copied}
            onClick={() => void onShare()}
          >
            <ToolbarIcon name={copied ? 'check' : 'share'} />
          </button>
          {copied && <span className="stepbar-toast">Lien copié ✓</span>}
        </div>
        <button type="button" className="stepbar-action" aria-label="Plein écran" onClick={onFullscreen}>
          <ToolbarIcon name="fullscreen" />
        </button>
      </div>
    </div>
  );
}
