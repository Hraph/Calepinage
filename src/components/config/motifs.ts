import type { Mode } from '../../types/engine';

/** A selectable joint pattern (motif) — a `mode` plus, for constant offset, a fraction. */
export interface Motif {
  id: string;
  mode: Mode;
  /** Offset fraction of a plank, for `mode === 'const'` only. */
  offsetFrac?: number;
  label: string;
  desc: string;
}

export const MOTIFS: Motif[] = [
  { id: 'bal', mode: 'bal', label: 'Bouts équilibrés', desc: 'Décalage automatique et naturel' },
  { id: 'const-3', mode: 'const', offsetFrac: 0.3333, label: '1/3 de lame', desc: 'Décalage régulier au tiers' },
  { id: 'const-2', mode: 'const', offsetFrac: 0.5, label: 'Coupe de pierre', desc: 'Demi-lame (1/2)' },
  { id: 'const-4', mode: 'const', offsetFrac: 0.25, label: '1/4 de lame', desc: 'Décalage au quart' },
];

/** The motif matching the current form state, or the balanced default. */
export function matchMotif(mode: Mode, offsetFrac: number): Motif {
  if (mode === 'bal') return MOTIFS[0];
  return MOTIFS.find((m) => m.mode === 'const' && Math.abs((m.offsetFrac ?? 0) - offsetFrac) < 0.02) ?? MOTIFS[1];
}
