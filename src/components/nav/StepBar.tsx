import { Fragment, useState } from 'react';
import { usePlanStore } from '../../store/usePlanStore';
import { useExportImport } from '../../hooks/useExportImport';
import { useMediaQuery } from '../../hooks/useResponsive';
import { ToolbarIcon } from '../plan/toolbar/ToolbarIcon';
import { ExportImportMenu } from '../controls/ExportImportMenu';
import {
  ActionBtn,
  Actions,
  Bar,
  ShareWrap,
  Step,
  StepDot,
  StepLine,
  StepSub,
  StepText,
  StepTitle,
  Steps,
  Toast,
} from './StepBar.styles';
import type { PlanMode } from '../../types/plan';

const STEPS: { mode: PlanMode; icon: string; title: string; short: string; sub: string }[] = [
  { mode: 'plan', icon: 'step-plan', title: 'Plan', short: 'Plan', sub: 'Pièce et obstacles' },
  { mode: 'pose', icon: 'step-pose', title: 'Réglage de la pose', short: 'Pose', sub: 'Matériau et pose' },
  { mode: 'result', icon: 'step-result', title: 'Résultat', short: 'Résultat', sub: 'Plan et chiffrage' },
];

/** The 3-step wizard navigation bar + export/share/fullscreen action cluster. */
export function StepBar({ fullscreenTarget }: { fullscreenTarget: React.RefObject<HTMLElement> }): JSX.Element {
  const mode = usePlanStore((s) => s.mode);
  const setMode = usePlanStore((s) => s.setMode);
  const { shareUrl } = useExportImport();
  const [copied, setCopied] = useState(false);
  // On phones the dots become numbered "1·2·3 + short label" steps (so it reads as
  // a wizard you tap through), and the fullscreen/export actions — inert or
  // superfluous on mobile — are hidden, leaving room for the labels.
  const compact = useMediaQuery('(max-width: 719px)');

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
    <Bar>
      <Steps>
        {STEPS.map((s, i) => (
          <Fragment key={s.mode}>
            {i > 0 && <StepLine aria-hidden />}
            <Step
              type="button"
              data-active={mode === s.mode}
              aria-current={mode === s.mode ? 'step' : undefined}
              onClick={() => setMode(s.mode)}
            >
              <StepDot data-active={mode === s.mode}>
                {compact ? (
                  <span style={{ fontSize: 15, fontWeight: 700, lineHeight: 1 }}>{i + 1}</span>
                ) : (
                  <ToolbarIcon name={s.icon} />
                )}
              </StepDot>
              <StepText>
                <StepTitle data-active={mode === s.mode}>{compact ? s.short : s.title}</StepTitle>
                <StepSub>{s.sub}</StepSub>
              </StepText>
            </Step>
          </Fragment>
        ))}
      </Steps>

      <Actions>
        {!compact && <ExportImportMenu />}
        <ShareWrap>
          <ActionBtn
            type="button"
            aria-label={copied ? 'Lien copié' : 'Partager le lien'}
            data-active={copied}
            onClick={() => void onShare()}
          >
            <ToolbarIcon name={copied ? 'check' : 'share'} />
          </ActionBtn>
          {copied && <Toast>Lien copié ✓</Toast>}
        </ShareWrap>
        {!compact && (
          <ActionBtn type="button" aria-label="Plein écran" onClick={onFullscreen}>
            <ToolbarIcon name="fullscreen" />
          </ActionBtn>
        )}
      </Actions>
    </Bar>
  );
}
