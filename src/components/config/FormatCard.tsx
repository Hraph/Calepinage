import { Card, CardBadge, CardCheck, CardGlyph, CardTitle } from './config.styles';
import { fmtFormat, type PlankFormat } from './formats';

/** One selectable plank-format card: a proportional plank glyph + dimensions. */
export function FormatCard({
  format,
  selected,
  onSelect,
}: {
  format: PlankFormat;
  selected: boolean;
  onSelect: () => void;
}): JSX.Element {
  // Glyph proportions: keep length bounded, scale height by the L/W ratio.
  const ratio = format.plankW / format.plankL;
  const gw = 62;
  const gh = Math.max(7, Math.min(18, gw * ratio * 3.2));
  return (
    <Card type="button" data-active={selected} onClick={onSelect}>
      {selected && <CardCheck>✓</CardCheck>}
      <CardGlyph viewBox="0 0 100 30" aria-hidden data-active={selected}>
        <rect x={(100 - gw) / 2} y={(30 - gh) / 2} width={gw} height={gh} rx={2} />
      </CardGlyph>
      <CardTitle>{fmtFormat(format.plankL, format.plankW)}</CardTitle>
      {format.courant && <CardBadge>✦ Courant</CardBadge>}
    </Card>
  );
}
