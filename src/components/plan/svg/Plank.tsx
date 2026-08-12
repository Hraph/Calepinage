import type { PointerEvent as ReactPointerEvent } from 'react';
import { SC } from './projection';
import type { PlankProps } from '../../../types/planProps';

/** A single plank segment: base rect/polygon + optional rip hatch / reuse / laid / flag marker. */
export function Plank(props: PlankProps): JSX.Element {
  const { x, y, w, h, tone, dataKey, selected, laid, validated, ripped, reuse, stockReuse, code, showReuseSymbol, flag, points, onSelect, onEdit } = props;
  const stroke = flag ? 'var(--flag)' : laid ? 'var(--ok)' : validated ? 'var(--cote)' : selected ? 'var(--sel)' : '#0F1A21';
  // Touch/pen has no reliable double-tap: tap once to select, tap the already-
  // selected plank to open its editor. Mouse keeps select + double-click.
  const onDown = (e: ReactPointerEvent): void => {
    if ((e.pointerType === 'touch' || e.pointerType === 'pen') && selected) onEdit(e);
    else onSelect();
  };
  // A slanted-wall plank is a polygon; otherwise a plain rect. `cover` reuses the
  // same footprint for every full-face overlay (flag / hatch / laid / validated).
  const cover = (fill: string, opacity?: number): JSX.Element =>
    points ? (
      <polygon points={points} fill={fill} opacity={opacity} pointerEvents="none" />
    ) : (
      <rect x={x} y={y} width={w} height={h} fill={fill} opacity={opacity} pointerEvents="none" />
    );
  return (
    <>
      {points ? (
        <polygon
          className="pk"
          data-key={dataKey}
          points={points}
          fill={tone}
          stroke={stroke}
          strokeWidth={selected || laid || validated || flag ? SC * 2.5 : SC}
          onPointerDown={onDown}
          onDoubleClick={onEdit}
        />
      ) : (
        <rect
          className="pk"
          data-key={dataKey}
          x={x}
          y={y}
          width={w}
          height={h}
          fill={tone}
          stroke={stroke}
          strokeWidth={selected || laid || validated || flag ? SC * 2.5 : SC}
          onPointerDown={onDown}
          onDoubleClick={onEdit}
        />
      )}
      {flag && cover('var(--flag)', 0.3)}
      {ripped && cover('url(#hatch)')}
      {laid && cover('var(--ok)', 0.22)}
      {validated && cover('var(--cote)', 0.22)}
      {reuse && (
        <rect
          x={x + SC * 1.5}
          y={y + SC * 1.5}
          width={w - SC * 3}
          height={h - SC * 3}
          fill="url(#reuse)"
          stroke={stockReuse ? 'var(--cote)' : 'var(--ok)'}
          strokeWidth={SC * 2.2}
          pointerEvents="none"
        />
      )}
      {showReuseSymbol &&
        (stockReuse ? (
          <text x={x + w / 2} y={y + h / 2 + 26} fontSize={72} fontWeight="bold" textAnchor="middle" fill="#0A2733" pointerEvents="none">
            ↻{code}
          </text>
        ) : (
          <text x={x + w / 2} y={y + h / 2 + 38} fontSize={105} textAnchor="middle" fill="#0B2C1E" pointerEvents="none">
            ↻
          </text>
        ))}
      {/* Selection highlight — translucent tint + a bright, thick outline drawn
          last so the picked plank stands out over any laid/reuse/flag overlay. */}
      {selected && (
        <>
          {cover('var(--sel)', 0.22)}
          {points ? (
            <polygon points={points} fill="none" stroke="var(--sel)" strokeWidth={SC * 5} strokeLinejoin="round" pointerEvents="none" />
          ) : (
            <rect x={x} y={y} width={w} height={h} fill="none" stroke="var(--sel)" strokeWidth={SC * 5} pointerEvents="none" />
          )}
        </>
      )}
    </>
  );
}
