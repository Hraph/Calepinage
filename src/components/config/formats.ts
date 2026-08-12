/** A predefined plank format (dimensions in mm — the engine stores millimetres). */
export interface PlankFormat {
  id: string;
  plankL: number;
  plankW: number;
  /** Flagged as the most common choice (badge "COURANT"). */
  courant?: boolean;
}

/** The four highlighted format cards. */
export const COMMON_FORMATS: PlankFormat[] = [
  { id: '1200x190', plankL: 1200, plankW: 190 },
  { id: '1285x192', plankL: 1285, plankW: 192 },
  { id: '1380x190', plankL: 1380, plankW: 190, courant: true },
  { id: '1380x244', plankL: 1380, plankW: 244 },
];

/** Additional standard formats offered in the "Autres formats standards…" menu. */
export const STANDARD_FORMATS: PlankFormat[] = [
  { id: '655x131', plankL: 655, plankW: 131 },
  { id: '1292x193', plankL: 1292, plankW: 193 },
  { id: '2000x150', plankL: 2000, plankW: 150 },
  { id: '2200x180', plankL: 2200, plankW: 180 },
  { id: '2200x240', plankL: 2200, plankW: 240 },
];

/** Human label in centimetres (product convention), e.g. "138 × 19 cm". */
export function fmtFormat(plankL: number, plankW: number): string {
  const cm = (mm: number): string => (mm / 10).toLocaleString('fr-FR');
  return `${cm(plankL)} × ${cm(plankW)} cm`;
}

/** Find the predefined format matching the given dimensions, or null ("perso"). */
export function matchFormat(plankL: number, plankW: number): PlankFormat | null {
  return (
    [...COMMON_FORMATS, ...STANDARD_FORMATS].find((f) => f.plankL === plankL && f.plankW === plankW) ?? null
  );
}
