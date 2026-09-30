import { useEffect, useRef, useState } from 'react';
import { outlineFromDrawing, snapDrawPoint } from '../../../domain/geometry';
import { usePlanStore } from '../../../store/usePlanStore';
import { fromDisplay } from '../../../utils/units';
import type { Pt } from '../../../types/geometry';
import type { DrawTool } from '../../../types/planView';
import type { Unit } from '../../../types/units';
import { snapPt, type SnapCtx } from './canvasSnap';

/**
 * The "Tracer" tool — draw the room outline segment by segment, Fusion-sketch
 * style: click to place points (direction snapped to 15° / perpendicular, ends
 * aligned with placed points), type a length + Enter to place a segment of that
 * exact (locked) length, click the first point to close. Drawn corners are
 * angle-locked; the closing wall stays free and shows any mismatch.
 *
 * Keyboard (while drawing): digits type the length, Enter places, Backspace
 * erases a digit then the last point, Escape cancels.
 */
export function useDrawTool(active: boolean, snapCtx: SnapCtx, unit: Unit, onFinish?: () => void): DrawTool {
  const setOutline = usePlanStore((s) => s.setOutline);
  const setTool = usePlanStore((s) => s.setTool);
  const [pts, setPts] = useState<Pt[]>([]);
  const [typed, setTyped] = useState<Array<number | null>>([]);
  const [preview, setPreview] = useState<{ pt: Pt; closing: boolean } | null>(null);
  const [val, setVal] = useState('');
  const lastRaw = useRef<Pt | null>(null);

  const typedLen = (v = val): number | null => {
    const num = parseFloat(v.replace(',', '.'));
    return num > 0 ? fromDisplay(num, unit) : null;
  };
  const aim = (p: Pt, v = val): { pt: Pt; closing: boolean } =>
    pts.length
      ? snapDrawPoint(pts, p, {
          fixedLen: typedLen(v),
          closeTol: snapCtx.wpx(20),
          tol: snapCtx.wpx(10),
          angleTolDeg: 6,
        })
      : { pt: snapPt(snapCtx, p), closing: false };

  const reset = (): void => {
    setPts([]);
    setTyped([]);
    setPreview(null);
    setVal('');
  };

  const finish = (): void => {
    const vertices = outlineFromDrawing(pts, typed);
    if (!vertices) return;
    onFinish?.();
    setOutline(vertices);
    reset();
    setTool('select');
  };

  const move = (p: Pt): void => {
    lastRaw.current = p;
    setPreview(aim(p));
  };

  const place = (p?: Pt): void => {
    const target = p ? aim(p) : preview;
    if (!target) return;
    if (!pts.length) {
      setPts([target.pt]);
      return;
    }
    if (target.closing) return finish();
    const last = pts[pts.length - 1];
    if (Math.hypot(target.pt.x - last.x, target.pt.y - last.y) < 1) return;
    setPts([...pts, target.pt]);
    setTyped([...typed, typedLen()]);
    setVal('');
    setPreview(null);
  };

  const undoPoint = (): void => {
    setPts(pts.slice(0, -1));
    setTyped(typed.slice(0, -1));
    setPreview(null);
  };

  const editVal = (v: string): void => {
    setVal(v);
    if (lastRaw.current && pts.length) setPreview(aim(lastRaw.current, v));
  };

  // Leaving the tool drops an unfinished outline.
  useEffect(() => {
    if (!active) reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  // Type-to-dimension anywhere on the page while drawing (not inside inputs).
  useEffect(() => {
    if (!active || !pts.length) return;
    const onKey = (e: KeyboardEvent): void => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (/^[0-9.,]$/.test(e.key)) editVal(val + e.key);
      else if (e.key === 'Backspace') val ? editVal(val.slice(0, -1)) : undoPoint();
      else if (e.key === 'Enter') place();
      else if (e.key === 'Escape') reset();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return { pts, preview, val, setVal: editVal, move, place, finish, undoPoint, cancel: reset };
}
