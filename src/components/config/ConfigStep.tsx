import { useState } from 'react';
import { usePlanStore } from '../../store/usePlanStore';
import { ConfigSubNav, type ConfigSub } from './ConfigSubNav';
import { FormatPanel } from './FormatPanel';
import { PosePanel } from './PosePanel';
import { ConfigPreview } from './ConfigPreview';
import { Body, ConfigHeader, Eyebrow, Footer, Main, NextButton } from './config.styles';
import type { LayoutResult } from '../../types/engine';

/**
 * Step 2 of the wizard — a small "Configuration" sub-wizard: Format then Pose,
 * each with a live sample preview on the right.
 */
export function ConfigStep({ d }: { d: LayoutResult }): JSX.Element {
  const setMode = usePlanStore((s) => s.setMode);
  const [sub, setSub] = useState<ConfigSub>('format');

  return (
    <div>
      <ConfigHeader>
        <Eyebrow>Configuration</Eyebrow>
        <h2>Configurez votre sol</h2>
        <p>Deux écrans courts : le format du produit, puis la pose. Vous ne voyez que la décision utile à chaque étape.</p>
      </ConfigHeader>

      <ConfigSubNav sub={sub} onSub={setSub} />

      <Body>
        <Main>
          {sub === 'format' ? <FormatPanel /> : <PosePanel />}

          <Footer>
            {sub === 'format' ? (
              <>
                <button type="button" onClick={() => setMode('plan')}>
                  ‹ Modifier la pièce
                </button>
                <NextButton type="button" onClick={() => setSub('pose')}>
                  Continuer vers la pose ›
                </NextButton>
              </>
            ) : (
              <>
                <button type="button" onClick={() => setSub('format')}>
                  ‹ Retour au format
                </button>
                <NextButton type="button" onClick={() => setMode('result')}>
                  Voir le résultat ›
                </NextButton>
              </>
            )}
          </Footer>
        </Main>

        <ConfigPreview d={d} />
      </Body>
    </div>
  );
}
