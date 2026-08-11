import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { EPS } from '../../domain/constants';
import { fmtLen } from '../../utils/units';
import { pieceFlag } from '../../domain/cutQuality';
import { usePlanStore } from '../../store/usePlanStore';
import { SC, makePx, outlinePath, uFromMM, viewBox } from './projection';
import { Plank } from './Plank';
import { PhaseHandle } from './PhaseHandle';
import { Dimensions } from './Dimensions';
import type { Baie, IvInfo, LayoutResult, Piece } from '../../types/engine';

/** Only the trame joint handle is draggable here; pillars are edited in "mode plan". */
type Drag = {
  kind: 'handle';
  key: string;
  a: number;
  /** Interval baseline lengths + fill inputs, captured at drag start. */
  baselineLens: number[];
  total: number;
  min: number;
};

interface PlanSvgProps {
  d: LayoutResult;
  /** Open the inline editor for a row at screen coordinates, for the clicked plank. */
  onEdit: (key: string, x: number, y: number, piece: Piece) => void;
}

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

  const toMM = (e: { clientX: number; clientY: number }): DOMPoint => {
    const svg = svgRef.current!;
    const p = svg.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    return p.matrixTransform(svg.getScreenCTM()!.inverse());
  };

  // Global drag listeners; read live state from refs / the store.
  useEffect(() => {
    const move = (e: PointerEvent): void => {
      const drag = dragRef.current;
      if (!drag) return;
      const dd = dRef.current;
      const store = usePlanStore.getState();
      const pt = toMM(e);
      const q = e.shiftKey ? 1 : store.form.pas || 5;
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
  const Wm = d.lar;
  const Pm = d.pro;
  const outline = outlinePath(d, px);
  // Pillars are stored in room coords; the plan is drawn normalised by the
  // polygon origin, so shift them to match the floor/planks.
  const nblocks = blocks.map((b) => ({ ...b, x: b.x - d.originX, y: b.y - d.originY }));
  const holes = nblocks.map((b) => `M${b.x} ${b.y} h${b.w} v${b.h} h${-b.w} Z`).join(' ');
  const inBlk = (x: number, y: number): boolean =>
    nblocks.some((b) => x > b.x - EPS && x < b.x + b.w + EPS && y > b.y - EPS && y < b.y + b.h + EPS);

  const planks: JSX.Element[] = [];
  const labels: JSX.Element[] = [];
  d.rows.forEach((r, i) =>
    r.pieces.forEach((p, k) => {
      const vEnd = i === d.rows.length - 1 ? d.V : r.v0 + r.w;
      const [x1, y1] = px(p.u, r.v0);
      const [x2, y2] = px(p.u + p.len, vEnd);
      const x = Math.min(x1, x2);
      const y = Math.min(y1, y2);
      const w = Math.abs(x2 - x1);
      const h = Math.abs(y2 - y1);
      // Boundary plank against a slanted/stepped wall: OVERSHOOT to the furthest
      // reach (min start, max end over the two edges) and let the floor clipPath
      // trim the exact outline — this fills any slant, step or concave notch with
      // no gap. The popover reads the true edge crossings for the angle, not this box.
      let points: string | undefined;
      if (p.bevel) {
        const uL = Math.min(p.bevel.s0, p.bevel.s1);
        const uR = Math.max(p.bevel.e0, p.bevel.e1);
        const c = [px(uL, r.v0), px(uR, r.v0), px(uR, vEnd), px(uL, vEnd)];
        points = c.map((q) => q.join(',')).join(' ');
      }
      const tone = ['var(--oak-a)', 'var(--oak-b)', 'var(--oak-c)'][(i * 2 + k) % 3];
      const rk = r.name;
      planks.push(
        <Plank
          key={`p${i}-${k}`}
          x={x}
          y={y}
          w={w}
          h={h}
          points={points}
          tone={tone}
          dataKey={rk}
          selected={!!sel && sel === rk}
          laid={!!laid[rk]}
          validated={validated.includes(rk)}
          ripped={r.ripped}
          reuse={p.src === 'chute'}
          stockReuse={!!p.fromStock}
          code={p.from}
          flag={pieceFlag(p, r.w)}
          showReuseSymbol={p.src === 'chute' && !showLabels}
          onSelect={() => setSel(rk)}
          onEdit={(e) => onEdit(rk, e.clientX, e.clientY, p)}
        />,
      );
      if (showLabels) {
        const cx = x + w / 2;
        const cy = y + h / 2;
        const full = p.len >= d.L - EPS;
        if (!inBlk(cx, cy)) {
          const fs = p.len < 420 ? 62 : 92;
          // Stock reuse: show its off-cut code (e.g. "S02") on a second line so
          // it never overlaps the centred dimension.
          const stockCode = p.fromStock ? p.from : null;
          labels.push(
            <text
              key={`l${i}-${k}`}
              x={cx}
              y={stockCode ? cy - fs * 0.12 : cy + fs * 0.36}
              transform={d.uHoriz ? undefined : `rotate(-90 ${cx} ${cy})`}
              fontSize={fs}
              textAnchor="middle"
              fill="#0F1A21"
              opacity={full ? 0.45 : 1}
              fontWeight={full ? 'normal' : 'bold'}
              pointerEvents="none"
            >
              <tspan x={cx}>
                {p.src === 'chute' ? '↻' : ''}
                {L(p.len)}
              </tspan>
              {stockCode && (
                <tspan x={cx} dy={fs * 0.92} fontSize={fs * 0.72}>
                  {stockCode}
                </tspan>
              )}
            </text>,
          );
        }
      }
    }),
  );

  const bw = (
    {
      E: [Wm, Pm * 0.12, Wm, Pm * 0.85],
      W: [0, Pm * 0.12, 0, Pm * 0.85],
      N: [Wm * 0.12, 0, Wm * 0.85, 0],
      S: [Wm * 0.12, Pm, Wm * 0.85, Pm],
    } as Record<Baie, number[]>
  )[d.baie];

  const startHandle = (e: ReactPointerEvent, iv: IvInfo): void => {
    e.preventDefault();
    dragRef.current = { kind: 'handle', key: iv.key, a: iv.a, baselineLens: iv.lens, total: iv.total, min: d.MIN };
  };

  // Void strips exposed on laid rows (moved placard / out-of-square wall).
  const voidEls: JSX.Element[] = [];
  d.voids.forEach((z, i) => {
    const [x1, y1] = px(z.u, z.v0);
    const [x2, y2] = px(z.u + z.len, z.v0 + z.w);
    const x = Math.min(x1, x2);
    const y = Math.min(y1, y2);
    const w = Math.abs(x2 - x1);
    const h = Math.abs(y2 - y1);
    const cx = x + w / 2;
    const cy = y + h / 2;
    voidEls.push(
      <g key={`v${i}`} pointerEvents="none">
        <rect x={x} y={y} width={w} height={h} fill="url(#void)" stroke="var(--flag)" strokeWidth={SC * 2} />
        <text
          x={cx}
          y={cy + 26}
          transform={d.uHoriz ? undefined : `rotate(-90 ${cx} ${cy})`}
          fontSize={70}
          fontWeight="bold"
          textAnchor="middle"
          fill="var(--flag)"
        >
          ∅{L(z.len)}
        </text>
      </g>,
    );
  });

  const handles: JSX.Element[] = [];
  d.rows.forEach((r) => {
    if (laid[r.name] || validated.includes(r.name)) return; // frozen or validated rows: no joint handles
    r.ivs.forEach((iv) => {
      if (iv.f === null) return;
      const [hx1, hy1] = px(iv.a + iv.f, r.v0);
      const [hx2, hy2] = px(iv.a + iv.f, r.v0 + r.w);
      const color = sel === r.name ? '#EAF2F6' : iv.manual ? 'var(--flag)' : 'var(--cote)';
      handles.push(
        <PhaseHandle
          key={iv.key}
          x1={hx1}
          y1={hy1}
          x2={hx2}
          y2={hy2}
          hitX={Math.min(hx1, hx2) - 70}
          hitY={Math.min(hy1, hy2)}
          hitW={d.uHoriz ? 140 : Math.abs(hx2 - hx1)}
          hitH={d.uHoriz ? Math.abs(hy2 - hy1) : 140}
          dataKey={iv.key}
          color={color}
          locked={false}
          onStart={(e) => startHandle(e, iv)}
        />,
      );
    });
  });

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
      <line x1={bw[0]} y1={bw[1]} x2={bw[2]} y2={bw[3]} stroke="var(--cote)" strokeWidth={SC * 7} />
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
