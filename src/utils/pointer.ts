import type { KonvaEventObject } from 'konva/lib/Node';

/**
 * Read client coordinates uniformly from a Konva event, whether it originates
 * from a mouse or a touch. Konva `TouchEvent`s carry no top-level `clientX/Y`;
 * they live on `touches` (during the gesture) or `changedTouches` (on end).
 */
export function getClientXY(
  e: KonvaEventObject<MouseEvent | TouchEvent>,
): { clientX: number; clientY: number } {
  const ev = e.evt as MouseEvent & Partial<TouchEvent>;
  const t = ev.touches?.[0] ?? ev.changedTouches?.[0];
  if (t) return { clientX: t.clientX, clientY: t.clientY };
  return { clientX: (ev as MouseEvent).clientX, clientY: (ev as MouseEvent).clientY };
}

/** Number of active touch points on a Konva event (0 for mouse events). */
export function touchCount(e: KonvaEventObject<MouseEvent | TouchEvent>): number {
  return (e.evt as Partial<TouchEvent>).touches?.length ?? 0;
}
