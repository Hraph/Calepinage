import type { EndFace, PlankEdge } from '../../../types/engine';
import type { Side, Rect } from '../../../types/planView';

/** Edge segment centre, outward normal (nx,ny), tangent (tx,ty) and length. */
export function sideGeom(
  B: Rect,
  side: Side,
): { cx: number; cy: number; nx: number; ny: number; tx: number; ty: number; len: number } {
  switch (side) {
    case 'top':
      return { cx: B.x + B.w / 2, cy: B.y, nx: 0, ny: -1, tx: 1, ty: 0, len: B.w };
    case 'bottom':
      return { cx: B.x + B.w / 2, cy: B.y + B.h, nx: 0, ny: 1, tx: 1, ty: 0, len: B.w };
    case 'left':
      return { cx: B.x, cy: B.y + B.h / 2, nx: -1, ny: 0, tx: 0, ty: 1, len: B.h };
    default:
      return { cx: B.x + B.w, cy: B.y + B.h / 2, nx: 1, ny: 0, tx: 0, ty: 1, len: B.h };
  }
}

export const poly = (pts: number[][]): string => pts.map((p) => `${p[0]},${p[1]}`).join(' ');

export const FACE_FR: Record<EndFace, string> = { male: 'mâle', female: 'femelle', cut: 'coupe' };

export const edgeText = (e: PlankEdge): string => {
  const kind = e.kind === 'long' ? 'long' : 'court';
  if (e.face === 'cut') return `${kind} · coupe`;
  const role = e.face === 'male' ? 'donneur' : 'receveur';
  return `${kind} · ${FACE_FR[e.face]} (${role}) · ${e.compass}`;
};
