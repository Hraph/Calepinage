import type { StockEnd } from '../../types/engine';

/** The intact end of a physical off-cut, with its long and short French labels. */
export const END_LABELS: Record<StockEnd, string> = {
  male: 'Mâle — languette (démarre un rang)',
  female: 'Femelle — rainure (finit un rang)',
  none: 'Rien — deux bouts bruts',
};

export const END_SHORT: Record<StockEnd, string> = { male: 'Mâle', female: 'Femelle', none: 'Rien' };

export const ENDS: StockEnd[] = ['male', 'female', 'none'];
