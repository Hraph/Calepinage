import { EPS } from '../../domain/constants';
import { fmtLen } from '../../utils/units';
import { usePlanStore } from '../../store/usePlanStore';
import type { LayoutResult } from '../../types/engine';
import { SC, type Px } from './projection';

interface DimensionsProps {
  d: LayoutResult;
  px: Px;
}

interface Group {
  w: number;
  n: number;
  v0: number;
  v1: number;
  tap: boolean;
}

/** Non-interactive measurement overlay: centre arrow, row widths, room cotes. */
export function Dimensions({ d, px }: DimensionsProps): JSX.Element {
  const unit = usePlanStore((s) => s.form.unit);
  /** Bare cote in the active unit (no suffix — plan overlay). */
  const L = (mm: number): string => fmtLen(mm, unit, { suffix: false });
  const els: JSX.Element[] = [];
  const SK = Math.abs(d.skew || 0);
  const Wm = d.lar;
  const Pm = d.pro;

  // Grain-direction arrow through the centre.
  const [a1, b1] = px(d.U * 0.3, d.V * 0.5);
  const [a2, b2] = px(d.U * 0.7, d.V * 0.5);
  els.push(
    <line
      key="arrow"
      x1={a1}
      y1={b1}
      x2={a2}
      y2={b2}
      stroke="#0F1A21"
      strokeWidth={SC * 4}
      markerEnd="url(#ar)"
      opacity={0.7}
      pointerEvents="none"
    />,
  );

  // Group consecutive equal-width rows (tapered last row stays separate).
  const last = d.rows[d.rows.length - 1];
  const gs: Group[] = [];
  d.rows.forEach((r) => {
    const tap = r === last && SK > 0;
    const g0 = gs[gs.length - 1];
    if (g0 && !g0.tap && !tap && Math.abs(g0.w - r.w) < EPS) {
      g0.n++;
      g0.v1 = r.v0 + r.w;
    } else gs.push({ w: r.w, n: 1, v0: r.v0, v1: r.v0 + r.w, tap });
  });

  const A = d.uHoriz ? Wm + 300 : -300;
  const pos = (v: number): number => {
    const q = px(0, v);
    return d.uHoriz ? q[1] : q[0];
  };
  const seg = (key: string, a: number, b: number, txt: string, em: boolean): JSX.Element => {
    const p1 = pos(a);
    const p2 = pos(b);
    const m = (p1 + p2) / 2;
    const col = em ? 'var(--flag)' : 'var(--cote)';
    if (d.uHoriz)
      return (
        <g key={key}>
          <line x1={A} y1={p1} x2={A} y2={p2} stroke={col} strokeWidth={SC * 1.4} />
          <line x1={A - 55} y1={p1} x2={A + 55} y2={p1} stroke={col} strokeWidth={SC} />
          <line x1={A - 55} y1={p2} x2={A + 55} y2={p2} stroke={col} strokeWidth={SC} />
          <text x={A + 120} y={m} fill={col} fontSize={98} textAnchor="middle" transform={`rotate(-90 ${A + 120} ${m})`}>
            {txt}
          </text>
        </g>
      );
    return (
      <g key={key}>
        <line x1={p1} y1={A} x2={p2} y2={A} stroke={col} strokeWidth={SC * 1.4} />
        <line x1={p1} y1={A - 55} x2={p1} y2={A + 55} stroke={col} strokeWidth={SC} />
        <line x1={p2} y1={A - 55} x2={p2} y2={A + 55} stroke={col} strokeWidth={SC} />
        <text x={m} y={A - 60} fill={col} fontSize={98} textAnchor="middle">
          {txt}
        </text>
      </g>
    );
  };
  gs.forEach((o, i) => {
    const t = o.tap
      ? `${L(o.w)}→${fmtLen(o.w + SK, unit)}`
      : o.n > 1
        ? `${o.n} × ${L(o.w)} = ${fmtLen(o.n * o.w, unit)}`
        : fmtLen(o.w, unit);
    els.push(seg(`grp${i}`, o.v0, o.v1, t, o.tap || Math.abs(o.w - d.W) > EPS));
  });

  const S = d.rows.reduce((a, r) => a + r.w, 0);
  const mm = (pos(0) + pos(d.V - SK)) / 2;
  const B = d.uHoriz ? A + 330 : A - 300;
  els.push(
    d.uHoriz ? (
      <text key="sum" x={B} y={mm} fill="var(--chalk)" fontSize={112} textAnchor="middle" transform={`rotate(-90 ${B} ${mm})`}>
        Σ rangs {fmtLen(S, unit)}
      </text>
    ) : (
      <text key="sum" x={mm} y={B} fill="var(--chalk)" fontSize={112} textAnchor="middle">
        Σ rangs {fmtLen(S, unit)}
      </text>
    ),
  );

  // Room cotes.
  const cy = Pm + 320;
  const cx = -320;
  els.push(
    <g key="cotes">
      <line x1={0} y1={cy} x2={Wm} y2={cy} stroke="var(--cote)" strokeWidth={SC * 1.4} />
      <text x={Wm / 2} y={cy - 60} fill="var(--cote)" fontSize={130} textAnchor="middle">
        {fmtLen(Wm, unit)}
      </text>
      <line x1={cx} y1={0} x2={cx} y2={Pm} stroke="var(--cote)" strokeWidth={SC * 1.4} />
      <text x={cx - 60} y={Pm / 2} fill="var(--cote)" fontSize={130} textAnchor="middle" transform={`rotate(-90 ${cx - 60} ${Pm / 2})`}>
        {fmtLen(Pm, unit)}
      </text>
    </g>,
  );

  // Width labels on the two edge rows.
  [d.rows[0], last].forEach((r, i) => {
    if (!r) return;
    const [x1, y1] = px(d.U * 0.5, r.v0);
    const [x2, y2] = px(d.U * 0.5, r.v0 + r.w);
    els.push(
      <text
        key={`edge${i}`}
        x={(x1 + x2) / 2}
        y={(y1 + y2) / 2 + 45}
        fill="#0F1A21"
        fontSize={115}
        textAnchor="middle"
        fontWeight="bold"
        pointerEvents="none"
      >
        {L(r.w)}
      </text>,
    );
  });

  return <>{els}</>;
}
