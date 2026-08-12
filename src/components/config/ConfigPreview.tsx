import { usePlanStore } from '../../store/usePlanStore';
import { PreviewSvg } from '../plan/svg/PreviewSvg';
import { usePreviewLayout } from './usePreviewLayout';
import { fmtFormat } from './formats';
import { matchMotif } from './motifs';
import type { LayoutResult } from '../../types/engine';

/** Right-hand sample preview: a synthetic layout render + the key figures. */
export function ConfigPreview({ d }: { d: LayoutResult }): JSX.Element {
  const plankL = usePlanStore((s) => s.form.plankL);
  const plankW = usePlanStore((s) => s.form.plankW);
  const mode = usePlanStore((s) => s.form.mode);
  const offsetFrac = usePlanStore((s) => s.form.offsetFrac);
  const preview = usePreviewLayout();
  const motif = matchMotif(mode, offsetFrac);

  return (
    <aside className="config-preview">
      <div className="config-preview-head">
        <span className="config-eyebrow">Échantillon indicatif</span>
        <span className="config-preview-badge">{motif.label}</span>
      </div>
      <div className="config-preview-title">{fmtFormat(plankL, plankW)}</div>

      <figure className="config-preview-svg">
        <PreviewSvg d={preview} />
        <figcaption>Aperçu du motif</figcaption>
      </figure>

      <div className="config-preview-figs">
        <div>
          <span>Surface de la pièce</span>
          <b>{d.surf.toFixed(2)} m²</b>
        </div>
        <div>
          <span>Lames neuves</span>
          <b>{d.planks}</b>
        </div>
        <div>
          <span>Rangs</span>
          <b>{d.rows.length}</b>
        </div>
        <div>
          <span>Coupes réemployées</span>
          <b>{d.reused}</b>
        </div>
      </div>
    </aside>
  );
}
