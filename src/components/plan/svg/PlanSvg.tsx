import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { EPS } from '../../../domain/constants';
import { fmtLen } from '../../../utils/units';
import { pieceFlag } from '../../../domain/cutQuality';
import { usePlanStore } from '../../../store/usePlanStore';
import { SC, makePx, outlinePath, screenToMM, uFromMM, viewBox } from './projection';
import { buildHandles, buildPlanksAndLabels, buildVoids } from './PlanSvgBuilders';
import { Dimensions } from './Dimensions';
import type { IvInfo } from '../../../types/engine';
import type { Drag } from '../../../types/planView';
import type { PlanSvgProps } from '../../../types/planProps';

/** Idiomatic SVG rendering of the laying plan, with block & trame dragging. */
export function PlanSvg({ d, onEdit }: PlanSvgProps): JSX.Element {
  const blocks = usePlanStore((s) => s.blocks);
  const sel = usePlanStore((s) => s.sel);
  const laid = usePlanStore((s) => s.laid);
  const validated = usePlanStore((s) => s.validated);
  const showLabels = usePlanStore((s) => s.form.lbls);
  const unit = usePlanStore((s) => s.form.unit);
  /** Bare length in the active unit (no suffix — plan labels). */
  const L = (mm: number): string => fmtLen(mm, unit, { suffix: false });
  const rowNums = usePlanStore((s) => s.rowNums);
  const setSel = usePlanStore((s) => s.setSel);

  const svgRef = useRef<SVGSVGElement>(null);
  const dRef = useRef(d);
  dRef.current = d;
  const dragRef = useRef<Drag | null>(null);

  // Global drag listeners; read live state from refs / the store.
  useEffect(() => {
    const move = (e: PointerEvent): void => {
      const drag = dragRef.current;
      if (!drag) return;
      const dd = dRef.current;
      const store = usePlanStore.getState();
      const pt = screenToMM(svgRef.current!, e);
      const q = e.shiftKey ? 1 : store.form.adjustStep || 5;
      // Dragging the first joint = resizing plank 0 of the interval.
      const newLen = Math.round((uFromMM(pt, dd) - drag.a) / q) * q;
      store.setPieceLength(drag.key, 0, newLen, drag.baselineLens, drag.total, drag.min);
    };
    const up = (): void => {
      dragRef.current = null;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }, []);

  const px = makePx(d);
  const outline = outlinePath(d, px);
  // Pillars are stored in room coords; the plan is drawn normalised by the
  // polygon origin, so shift them to match the floor/planks.
  const nblocks = blocks.map((b) => ({ ...b, x: b.x - d.originX, y: b.y - d.originY }));
  const holes = nblocks.map((b) => `M${b.x} ${b.y} h${b.w} v${b.h} h${-b.w} Z`).join(' ');
  const inBlk = (x: number, y: number): boolean =>
    nblocks.some((b) => x > b.x - EPS && x < b.x + b.w + EPS && y > b.y - EPS && y < b.y + b.h + EPS);

  const { planks, labels } = buildPlanksAndLabels({
    d,
    px,
    showLabels,
    L,
    sel,
    laid,
    validated,
    setSel,
    onEdit,
    inBlk,
    EPS,
    pieceFlag,
  });

  const startHandle = (e: ReactPointerEvent, iv: IvInfo): void => {
    e.preventDefault();
    dragRef.current = { kind: 'handle', key: iv.key, a: iv.a, baselineLens: iv.lens, total: iv.total, min: d.MIN };
  };

  const voidEls = buildVoids({ d, px, L });

  const handles = buildHandles({ d, px, sel, laid, validated, startHandle });

  return (
    <svg id="plan" ref={svgRef} role="img" aria-label="Plan de pose des lames" viewBox={viewBox(d)}>
      <defs>
        <clipPath id="floor">
          <path clipRule="evenodd" d={`${outline} ${holes}`} />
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
        <marker id="ar" viewBox="0 0 10 10" refX={8} refY={5} markerWidth={5} markerHeight={5} orient="auto">
          <path d="M0 0 L10 5 L0 10 z" fill="#0F1A21" />
        </marker>
      </defs>
      <g clipPath="url(#floor)">{planks}</g>
      <g clipPath="url(#floor)">{voidEls}</g>
      {rowNums &&
        d.rows.map((r) => {
          const [lx, ly] = px(140, r.v0 + r.w / 2);
          return (
            <text
              key={`rn${r.name}`}
              x={lx}
              y={ly}
              transform={d.uHoriz ? undefined : `rotate(-90 ${lx} ${ly})`}
              fontSize={96}
              fontWeight="bold"
              textAnchor="middle"
              dominantBaseline="middle"
              fill="var(--cote)"
              opacity={0.85}
              pointerEvents="none"
            >
              {r.name}
            </text>
          );
        })}
      <path d={outline} fill="none" stroke="var(--chalk)" strokeWidth={SC * 3} />
      {/* Pillars: static here (edited in "mode plan"), shown with their size. */}
      {nblocks.map((b) => (
        <g key={b.id} pointerEvents="none">
          <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="none" stroke="var(--flag)" strokeWidth={SC * 2} strokeDasharray={`${SC * 6} ${SC * 4}`} />
          <text x={b.x + b.w / 2} y={b.y + b.h / 2} textAnchor="middle" dominantBaseline="middle" fontSize={90} fill="var(--flag)">
            {b.nm} · {L(b.w)}×{L(b.h)}
          </text>
        </g>
      ))}
      {handles}
      <Dimensions d={d} px={px} />
      {/* Plank length labels last, so no overlay line (grain arrow, départ wall,
          outline) can hide a dimension. */}
      {labels}
    </svg>
  );
}
