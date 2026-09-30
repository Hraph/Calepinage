import type { PointerEvent as ReactPointerEvent } from 'react';
import { Plank } from './Plank';
import { PhaseHandle } from './PhaseHandle';
import type { Px } from '../../../types/planView';
import { SC } from './projection';
import type { pieceFlag } from '../../../domain/cutQuality';
import type { IvInfo, LayoutResult, Piece, Row } from '../../../types/engine';
import type { SelPiece } from '../../../types/planProps';

/** Builds the plank rects and their centred length labels. */
export function buildPlanksAndLabels(args: {
  d: LayoutResult;
  px: Px;
  showLabels: boolean;
  L: (mm: number) => string;
  sel: string | null;
  laid: Record<string, Row>;
  validated: string[];
  selPiece: SelPiece | null;
  onEdit: (key: string, x: number, y: number, piece: Piece, pieceIdx: number) => void;
  inBlk: (x: number, y: number) => boolean;
  EPS: number;
  pieceFlag: typeof pieceFlag;
}): { planks: JSX.Element[]; labels: JSX.Element[] } {
  const { d, px, showLabels, L, sel, laid, validated, selPiece, onEdit, inBlk, EPS, pieceFlag } = args;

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
          selected={!!selPiece && selPiece.key === rk && selPiece.idx === k}
          rowSelected={!!sel && sel === rk}
          laid={!!laid[rk]}
          validated={validated.includes(rk)}
          ripped={r.ripped || !!p.cut?.ripped}
          reuse={p.src === 'offcut'}
          stockReuse={!!p.fromStock}
          code={p.from}
          flag={pieceFlag(p, r.w)}
          showReuseSymbol={p.src === 'offcut' && !showLabels}
          onEdit={(e) => onEdit(rk, e.clientX, e.clientY, p, k)}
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
                {p.src === 'offcut' ? '↻' : ''}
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

  return { planks, labels };
}

/** Builds the void strips exposed on laid rows (moved placard / out-of-square wall). */
export function buildVoids(args: {
  d: LayoutResult;
  px: Px;
  L: (mm: number) => string;
}): JSX.Element[] {
  const { d, px, L } = args;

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

  return voidEls;
}

/** Builds the draggable trame joint handles (skipped on frozen / validated rows). */
export function buildHandles(args: {
  d: LayoutResult;
  px: Px;
  sel: string | null;
  laid: Record<string, Row>;
  validated: string[];
  startHandle: (e: ReactPointerEvent, iv: IvInfo) => void;
}): JSX.Element[] {
  const { d, px, sel, laid, validated, startHandle } = args;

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

  return handles;
}
