import type { StockEnd } from '../../types/engine';
import { END_LABELS } from './stockEnds';

/**
 * Side-view schematic of a physical off-cut. The left end is always a raw saw
 * cut; the right (intact) end shows the tongue (male), the groove (femelle) or
 * nothing (rien).
 */
export function StockSchema({ end }: { end: StockEnd }): JSX.Element {
  return (
    <svg className="schema" viewBox="0 0 120 38" role="img" aria-label={END_LABELS[end]}>
      {/* raw left end: hatched */}
      <rect x={6} y={9} width={6} height={20} fill="var(--rule)" />
      {end === 'none' && (
        // two raw saw cuts: plain body + hatched right end
        <>
          <rect x={12} y={9} width={92} height={20} fill="var(--oak-a)" stroke="var(--rule)" />
          <rect x={100} y={9} width={4} height={20} fill="var(--rule)" />
        </>
      )}
      {end === 'male' && (
        // stepped click profile: top half protrudes (the tongue), bottom half recedes
        <polygon
          points="12,9 114,9 114,19 98,19 98,29 12,29"
          fill="var(--oak-a)"
          stroke="var(--rule)"
        />
      )}
      {end === 'female' && (
        // inverse profile: top half recedes (the groove), bottom half protrudes
        <polygon
          points="12,9 98,9 98,19 114,19 114,29 12,29"
          fill="var(--oak-a)"
          stroke="var(--rule)"
        />
      )}
    </svg>
  );
}
