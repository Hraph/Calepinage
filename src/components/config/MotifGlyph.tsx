import { MotifGlyphSvg } from './config.styles';

/**
 * A tiny schematic SVG of a joint pattern: a few rows of planks whose end-joints
 * shift per row. `pattern` is the constant offset fraction, or 'bal' for the
 * pseudo-random balanced look. Purely illustrative — no layout computation.
 */
export function MotifGlyph({ pattern }: { pattern: number | 'bal' }): JSX.Element {
  const ROWS = 5;
  const PLANK = 46; // glyph plank length
  const rowH = 10;
  const gap = 1.4;
  // Balanced = fixed pseudo-random offsets; constant = fraction × plank length.
  const bal = [0, 30, 13, 39, 22];

  const rows: JSX.Element[] = [];
  for (let i = 0; i < ROWS; i++) {
    const offset = pattern === 'bal' ? bal[i] : (i * pattern * PLANK) % PLANK;
    const y = i * (rowH + gap);
    for (let x = -offset; x < 100; x += PLANK) {
      rows.push(
        <rect
          key={`${i}-${x}`}
          x={x}
          y={y}
          width={PLANK - 1.4}
          height={rowH}
          rx={1}
          fill="var(--oak-a)"
          stroke="var(--ground)"
          strokeWidth={1.4}
        />,
      );
    }
  }

  return (
    <MotifGlyphSvg viewBox="0 0 100 57" aria-hidden>
      <g>{rows}</g>
    </MotifGlyphSvg>
  );
}
