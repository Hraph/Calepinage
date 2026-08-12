import { Card, CardCheck, CardDesc, CardTitle } from './config.styles';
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
    <Card type="button" data-active={selected} onClick={onSelect}>
      {selected && <CardCheck>✓</CardCheck>}
      <MotifGlyph pattern={motif.mode === 'bal' ? 'bal' : (motif.offsetFrac ?? 0.5)} />
      <CardTitle>{motif.label}</CardTitle>
      <CardDesc>{motif.desc}</CardDesc>
    </Card>
  );
}
