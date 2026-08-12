import { useEffect, useRef, useState } from 'react';
import type Konva from 'konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { bbox } from '../../../domain/geometry';
import type { Pt, Vertex } from '../../../types/geometry';
import type { Size } from '../../../types/planView';

/** Zoom (px per mm) bounds shared by the buttons, the slider and pinch. */
export const ZOOM_MIN = 0.01;
export const ZOOM_MAX = 1.5;
const clampScale = (s: number): number => Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, s));

export interface Viewport {
  size: Size;
  scale: number;
  pos: Pt;
  setPos: React.Dispatch<React.SetStateAction<Pt>>;
  setScale: React.Dispatch<React.SetStateAction<number>>;
  /** World length of `px` screen pixels (keeps handles/labels a constant size). */
  wpx: (px: number) => number;
  /** Cursor position in world coordinates, or null if off-stage. */
  world: () => Pt | null;
  fit: (sz: Size) => void;
  /** Zoom by a multiplicative factor about the canvas centre. */
  zoom: (f: number) => void;
  /** Zoom to an absolute scale about the canvas centre (for the slider). */
  setZoom: (ns: number) => void;
  pinchZoom: (e: KonvaEventObject<TouchEvent>) => void;
  /** Forget the previous pinch frame (call on pointer up / pinch abort). */
  resetPinch: () => void;
}

/**
 * Camera for the plan canvas: container sizing, pan/zoom (wheel + pinch), the
 * initial fit-to-content, and world/pixel conversions. Owns no domain state.
 */
export function useCanvasViewport(
  wrapRef: React.RefObject<HTMLDivElement>,
  stageRef: React.RefObject<Konva.Stage>,
  verts: Vertex[],
): Viewport {
  const [size, setSize] = useState<Size>({ w: 0, h: 0 });
  const [scale, setScale] = useState(0.1);
  const [pos, setPos] = useState<Pt>({ x: 0, y: 0 });
  const pinchRef = useRef<number | null>(null);
  const fitted = useRef(false);

  const wpx = (px: number): number => px / scale;

  const world = (): Pt | null => {
    const p = stageRef.current?.getRelativePointerPosition();
    return p ? { x: p.x, y: p.y } : null;
  };

  const fit = (sz: Size): void => {
    const b = bbox(verts);
    const sc = clampScale(Math.min(sz.w / (b.w * 1.35 || 1), sz.h / (b.h * 1.35 || 1)) || 0.1);
    setScale(sc);
    setPos({ x: sz.w / 2 - (b.minX + b.w / 2) * sc, y: sz.h / 2 - (b.minY + b.h / 2) * sc });
  };

  // Measure the container; keep a 16:10-ish canvas.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      // Cap the height floor to the viewport so the canvas fits a phone screen,
      // and give narrow/portrait widths a slightly taller ratio.
      const floor = Math.min(440, Math.round(window.innerHeight * 0.5));
      setSize({ w, h: Math.max(floor, Math.round(w * (w < 520 ? 0.75 : 0.6))) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [wrapRef]);

  useEffect(() => {
    if (size.w > 0 && !fitted.current) {
      fitted.current = true;
      fit(size);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size]);

  /** Zoom about the canvas centre, keeping that world point fixed. */
  const setZoom = (ns0: number): void => {
    const ns = clampScale(ns0);
    const cx = (size.w / 2 - pos.x) / scale;
    const cy = (size.h / 2 - pos.y) / scale;
    setScale(ns);
    setPos({ x: size.w / 2 - cx * ns, y: size.h / 2 - cy * ns });
  };

  const zoom = (f: number): void => setZoom(scale * f);

  /** Two-finger pinch: zoom about the touch midpoint (mirrors onWheel's math). */
  const pinchZoom = (e: KonvaEventObject<TouchEvent>): void => {
    const stage = stageRef.current;
    const [t0, t1] = [e.evt.touches[0], e.evt.touches[1]];
    if (!stage || !t0 || !t1) return;
    const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
    const prev = pinchRef.current;
    pinchRef.current = dist;
    if (prev == null || prev === 0) return;
    const rect = stage.container().getBoundingClientRect();
    const mid = { x: (t0.clientX + t1.clientX) / 2 - rect.left, y: (t0.clientY + t1.clientY) / 2 - rect.top };
    const worldPt = { x: (mid.x - pos.x) / scale, y: (mid.y - pos.y) / scale };
    const ns = clampScale(scale * (dist / prev));
    setScale(ns);
    setPos({ x: mid.x - worldPt.x * ns, y: mid.y - worldPt.y * ns });
  };

  const resetPinch = (): void => {
    pinchRef.current = null;
  };

  return { size, scale, pos, setPos, setScale, wpx, world, fit, zoom, setZoom, pinchZoom, resetPinch };
}
