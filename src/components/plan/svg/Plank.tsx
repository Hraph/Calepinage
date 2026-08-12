import { SC } from './projection';
import type { PlankProps } from '../../../types/planProps';

/** A single plank segment: base rect/polygon + optional rip hatch / reuse / laid / flag marker. */
export function Plank(props: PlankProps): JSX.Element {
  const { x, y, w, h, tone, dataKey, selected, rowSelected, laid, validated, ripped, reuse, stockReuse, code, showReuseSymbol, flag, points, onEdit } = props;
  const stroke = flag ? 'var(--flag)' : laid ? 'var(--ok)' : validated ? 'var(--cote)' : selected || rowSelected ? 'var(--sel)' : '#0F1A21';
  // Single click/tap opens the plank editor (which also selects it). onClick
  // fires after the outside-press listener, so moving from one plank to the
  // next closes the old popover then opens the new one cleanly.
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
          onClick={onEdit}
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
          onClick={onEdit}
        />
      )}
      {flag && cover('var(--flag)', 0.3)}
      {ripped && cover('url(#hatch)')}
      {laid && cover('var(--ok)', 0.22)}
      {validated && cover('var(--cote)', 0.22)}
      {/* Light violet wash on the selected plank's siblings — row context. */}
      {rowSelected && !selected && cover('var(--sel)', 0.15)}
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
