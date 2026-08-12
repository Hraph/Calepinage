import { usePlanStore } from '../../store/usePlanStore';
import { PreviewSvg } from '../plan/svg/PreviewSvg';
import { usePreviewLayout } from './usePreviewLayout';
import {
  Eyebrow,
  Preview,
  PreviewBadge,
  PreviewFigs,
  PreviewHead,
  PreviewSvgFigure,
  PreviewTitle,
} from './config.styles';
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
    <Preview>
      <PreviewHead>
        <Eyebrow>Échantillon indicatif</Eyebrow>
        <PreviewBadge>{motif.label}</PreviewBadge>
      </PreviewHead>
      <PreviewTitle>{fmtFormat(plankL, plankW)}</PreviewTitle>

      <PreviewSvgFigure>
        <PreviewSvg d={preview} />
        <figcaption>Aperçu du motif</figcaption>
      </PreviewSvgFigure>

      <PreviewFigs>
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
      </PreviewFigs>
    </Preview>
  );
}
