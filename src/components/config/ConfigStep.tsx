import { useState } from 'react';
import { usePlanStore } from '../../store/usePlanStore';
import { ConfigSubNav, type ConfigSub } from './ConfigSubNav';
import { FormatPanel } from './FormatPanel';
import { PosePanel } from './PosePanel';
import { ConfigPreview } from './ConfigPreview';
import type { LayoutResult } from '../../types/engine';

/**
 * Step 2 of the wizard — a small "Configuration" sub-wizard: Format then Pose,
 * each with a live sample preview on the right.
 */
export function ConfigStep({ d }: { d: LayoutResult }): JSX.Element {
  const setMode = usePlanStore((s) => s.setMode);
  const [sub, setSub] = useState<ConfigSub>('format');

  return (
    <div className="config">
      <header className="config-header">
        <span className="config-eyebrow">Configuration</span>
        <h2>Configurez votre sol</h2>
        <p>Deux écrans courts : le format du produit, puis la pose. Vous ne voyez que la décision utile à chaque étape.</p>
      </header>

      <ConfigSubNav sub={sub} onSub={setSub} />

      <div className="config-body">
        <div className="config-main">
          {sub === 'format' ? <FormatPanel /> : <PosePanel />}

          <div className="config-footer">
            {sub === 'format' ? (
              <>
                <button type="button" onClick={() => setMode('plan')}>
                  ‹ Modifier la pièce
                </button>
                <button type="button" className="config-next" onClick={() => setSub('pose')}>
                  Continuer vers la pose ›
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => setSub('format')}>
                  ‹ Retour au format
                </button>
                <button type="button" className="config-next" onClick={() => setMode('result')}>
                  Voir le résultat ›
                </button>
              </>
            )}
          </div>
        </div>

        <ConfigPreview d={d} />
      </div>
    </div>
  );
}
