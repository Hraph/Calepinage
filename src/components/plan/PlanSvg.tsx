import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { EPS, SNAP } from '../../domain/constants';
import { fmt } from '../../utils/format';
import { pieceFlag } from '../../domain/cutQuality';
import { usePlanStore } from '../../store/usePlanStore';
import { SC, makePx, outlinePath, uFromMM, viewBox } from './projection';
import { Plank } from './Plank';
import { BlockShape, type Corner } from './BlockShape';
import { PhaseHandle } from './PhaseHandle';
import { Dimensions } from './Dimensions';
import type { Baie, Block, LayoutResult, Piece } from '../../types/engine';

type Drag =
  | { kind: 'handle'; key: string; a: number }
  | { kind: 'move'; id: number; p0: DOMPoint; o: Block }
  | { kind: 'size'; id: number; corner: Corner; p0: DOMPoint; o: Block };

const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), hi);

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
  const showLabels = usePlanStore((s) => s.form.lbls);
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
      if (drag.kind === 'handle') {
        const q = e.shiftKey ? 1 : store.form.pas || 5;
        store.setRowOverride(drag.key, Math.round((uFromMM(pt, dd) - drag.a) / q) * q);
        return;
      }
      const o = drag.o;
      const dx = pt.x - drag.p0.x;
      const dy = pt.y - drag.p0.y;
      const sn = (v: number): number => Math.round(v / SNAP) * SNAP;
      const { lar, pro } = store.form;
      if (drag.kind === 'move') {
        store.updateBlock(drag.id, {
          x: clamp(sn(o.x + dx), 0, lar - o.w),
          y: clamp(sn(o.y + dy), 0, pro - o.h),
        });
      } else {
        // Resize from the grabbed corner: the opposite corner stays put.
        const min = 100;
        const c = drag.corner;
        let { x, y, w, h } = o;
        if (c.includes('e')) w = clamp(sn(o.x + o.w + dx), o.x + min, lar) - o.x;
        if (c.includes('w')) {
          x = clamp(sn(o.x + dx), 0, o.x + o.w - min);
          w = o.x + o.w - x;
        }
        if (c.includes('s')) h = clamp(sn(o.y + o.h + dy), o.y + min, pro) - o.y;
        if (c.includes('n')) {
          y = clamp(sn(o.y + dy), 0, o.y + o.h - min);
          h = o.y + o.h - y;
        }
        store.updateBlock(drag.id, { x, y, w, h });
      }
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
  const holes = blocks.map((b) => `M${b.x} ${b.y} h${b.w} v${b.h} h${-b.w} Z`).join(' ');
  const inBlk = (x: number, y: number): boolean =>
    blocks.some((b) => x > b.x - EPS && x < b.x + b.w + EPS && y > b.y - EPS && y < b.y + b.h + EPS);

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
      const tone = ['var(--oak-a)', 'var(--oak-b)', 'var(--oak-c)'][(i * 2 + k) % 3];
      const rk = r.name;
      planks.push(
        <Plank
          key={`p${i}-${k}`}
          x={x}
          y={y}
          w={w}
          h={h}
          tone={tone}
          dataKey={rk}
          selected={!!sel && sel === rk}
          laid={!!laid[rk]}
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
                {fmt(p.len)}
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

  const startHandle = (e: ReactPointerEvent, key: string, a: number): void => {
    e.preventDefault();
    dragRef.current = { kind: 'handle', key, a };
  };
  const startMove = (e: ReactPointerEvent, b: Block): void => {
    e.preventDefault();
    dragRef.current = { kind: 'move', id: b.id, p0: toMM(e), o: { ...b } };
  };
  const startSize = (e: ReactPointerEvent, b: Block, corner: Corner): void => {
    e.preventDefault();
    dragRef.current = { kind: 'size', id: b.id, corner, p0: toMM(e), o: { ...b } };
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
          ∅{fmt(z.len)}
        </text>
      </g>,
    );
  });

  const handles: JSX.Element[] = [];
  d.rows.forEach((r) => {
    if (laid[r.name]) return; // laid rows are frozen — no joint handles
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
          onStart={(e) => startHandle(e, iv.key, iv.a)}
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
      {labels}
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
      {blocks.map((b) => (
        <BlockShape key={b.id} block={b} onMoveStart={(e) => startMove(e, b)} onSizeStart={(e, corner) => startSize(e, b, corner)} />
      ))}
      {handles}
      <Dimensions d={d} px={px} />
    </svg>
  );
}
