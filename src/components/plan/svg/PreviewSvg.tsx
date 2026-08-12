import { EPS } from '../../../domain/constants';
import { fmtLen } from '../../../utils/units';
import { pieceFlag } from '../../../domain/cutQuality';
import { SC, makePx, outlinePath, viewBox } from './projection';
import { buildPlanksAndLabels, buildVoids } from './PlanSvgBuilders';
import type { LayoutResult } from '../../../types/engine';

const noop = (): void => {};
const L = (mm: number): string => fmtLen(mm, 'mm', { suffix: false });

/**
 * A lightweight, read-only render of a computed {@link LayoutResult} — the same
 * planks/voids/outline as {@link PlanSvg} but with no interaction (no drag
 * handles, dimensions, row numbers or edit callbacks). Used for the config
 * sample preview.
 */
export function PreviewSvg({ d }: { d: LayoutResult }): JSX.Element {
  const px = makePx(d);
  const outline = outlinePath(d, px);
  const { planks } = buildPlanksAndLabels({
    d,
    px,
    showLabels: false,
    L,
    sel: null,
    laid: {},
    validated: [],
    selPiece: null,
    onEdit: noop,
    inBlk: () => false,
    EPS,
    pieceFlag,
  });
  const voidEls = buildVoids({ d, px, L });

  return (
    <svg
      role="img"
      aria-label="Aperçu du calepinage"
      viewBox={viewBox(d, 260)}
      style={{ pointerEvents: 'none', display: 'block' }}
    >
      <defs>
        <clipPath id="pv-floor">
          <path clipRule="evenodd" d={outline} />
        </clipPath>
        <pattern id="hatch" width={90} height={90} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1={0} y1={0} x2={0} y2={90} stroke="#0F1A21" strokeWidth={16} opacity={0.55} />
        </pattern>
        <pattern id="reuse" width={120} height={120} patternUnits="userSpaceOnUse">
          <circle cx={30} cy={30} r={13} fill="var(--ok)" opacity={0.55} />
        </pattern>
        <pattern id="void" width={70} height={70} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect x={0} y={0} width={70} height={70} fill="var(--ground)" />
          <line x1={0} y1={0} x2={0} y2={70} stroke="var(--flag)" strokeWidth={14} opacity={0.5} />
        </pattern>
      </defs>
      <g clipPath="url(#pv-floor)">{planks}</g>
      <g clipPath="url(#pv-floor)">{voidEls}</g>
      <path d={outline} fill="none" stroke="var(--chalk)" strokeWidth={SC * 3} />
    </svg>
  );
}
