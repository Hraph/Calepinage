import { MotifGlyph } from './MotifGlyph';
import type { Motif } from './motifs';

/** One selectable motif card: a schematic glyph + label + description. */
export function MotifCard({
  motif,
  selected,
  onSelect,
}: {
  motif: Motif;
  selected: boolean;
  onSelect: () => void;
}): JSX.Element {
  return (
    <button type="button" className="config-card motif-card" data-active={selected} onClick={onSelect}>
      {selected && <span className="config-card-check">✓</span>}
      <MotifGlyph pattern={motif.mode === 'bal' ? 'bal' : (motif.offsetFrac ?? 0.5)} />
      <span className="config-card-title">{motif.label}</span>
      <span className="config-card-desc">{motif.desc}</span>
    </button>
  );
}
