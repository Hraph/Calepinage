import { useEffect, useRef, useState } from 'react';
import type Konva from 'konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { interiorAngle, signedArea } from '../../../domain/geometry';
import { usePlanStore } from '../../../store/usePlanStore';
import { useIsCoarsePointer } from '../../../hooks/useResponsive';
import { getClientXY, touchCount } from '../../../utils/pointer';
import { toDisplay, fromDisplay } from '../../../utils/units';
import type { Pt } from '../../../types/geometry';
import type { Down, DrawTool, Edit } from '../../../types/planView';
import { resizeBlock, resizeOpening } from './canvasGeometry';
import { angleCtrl, openingLabelPos, openingSeg } from './canvasLabels';
import { snapPt, snapMeasure, snapMeasureB, type SnapCtx } from './canvasSnap';
import { hitTest, hoverKey, cursorFor, type HitCtx } from './canvasHitTest';
import type { Viewport } from './useCanvasViewport';
import { useDrawTool } from './useDrawTool';

export interface PlanInteraction {
  hover: string | null;
  edit: Edit | null;
  val: string;
  setVal: (v: string) => void;
  setEdit: (e: Edit | null) => void;
  applyEdit: () => void;
  measure: { a: Pt; b: Pt } | null;
  draw: DrawTool;
  onDown: (e: KonvaEventObject<MouseEvent | TouchEvent>) => void;
  onMove: (e: KonvaEventObject<MouseEvent | TouchEvent>) => void;
  onUp: () => void;
}

/**
 * All pointer interaction for the plan editor: hit-driven tool dispatch (walls,
 * starting wall, obstacles, openings, selection, inline length/angle edits), vertex &
 * obstacle dragging, and the measure ruler. Konva shapes stay display-only; every
 * gesture is resolved here against our own geometric hit-test.
 */
export function usePlanInteraction(
  viewport: Viewport,
  stageRef: React.RefObject<Konva.Stage>,
  onOutline?: () => void,
): PlanInteraction {
  const geometry = usePlanStore((s) => s.geometry);
  const tool = usePlanStore((s) => s.tool);
  const grid = usePlanStore((s) => s.grid);
  const magnet = usePlanStore((s) => s.magnet);
  const gridStep = usePlanStore((s) => s.gridStep);
  const unit = usePlanStore((s) => s.form.unit);
  const moveVertex = usePlanStore((s) => s.moveVertex);
  const insertVertex = usePlanStore((s) => s.insertVertex);
  const setStartWall = usePlanStore((s) => s.setStartWall);
  const setWallLength = usePlanStore((s) => s.setWallLength);
  const setVertexAngle = usePlanStore((s) => s.setVertexAngle);
  const toggleAngleLock = usePlanStore((s) => s.toggleAngleLock);
  const toggleWallLock = usePlanStore((s) => s.toggleWallLock);
  const multi = usePlanStore((s) => s.multi);
  const selectedVertices = usePlanStore((s) => s.selectedVertices);
  const toggleVertexSelection = usePlanStore((s) => s.toggleVertexSelection);
  const selectVertex = usePlanStore((s) => s.selectVertex);
  const clearSelection = usePlanStore((s) => s.clearSelection);
  const deleteSelection = usePlanStore((s) => s.deleteSelection);
  const moveSelectedBy = usePlanStore((s) => s.moveSelectedBy);
  const blocks = usePlanStore((s) => s.blocks);
  const seq = usePlanStore((s) => s.seq);
  const addBlock = usePlanStore((s) => s.addBlock);
  const updateBlock = usePlanStore((s) => s.updateBlock);
  const addOpening = usePlanStore((s) => s.addOpening);
  const updateOpening = usePlanStore((s) => s.updateOpening);
  const selObstacle = usePlanStore((s) => s.selObstacle);
  const setSelObstacle = usePlanStore((s) => s.setSelObstacle);
  const setSelOpening = usePlanStore((s) => s.setSelOpening);

  const coarse = useIsCoarsePointer();
  /** Enlarge hit tolerances for finger input. */
  const hitK = coarse ? 1.6 : 1;

  const { world, wpx, setPos, pinchZoom, resetPinch } = viewport;
  const verts = geometry.vertices;
  const n = verts.length;
  const ccw = signedArea(verts) > 0;
  const font = wpx(13);
  const dotR = wpx(6);

  const snapCtx: SnapCtx = { grid, gridStep, magnet, verts, wpx };
  const hitCtx: HitCtx = { verts, openings: geometry.openings, blocks, selObstacle, ccw, unit, dotR, font, hitK };
  const draw = useDrawTool(tool === 'draw', snapCtx, unit, onOutline);

  const downRef = useRef<Down | null>(null);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [val, setVal] = useState('');
  const [hover, setHover] = useState<string | null>(null);
  // Transient measurement (measure tool): a live A→B ruler, never persisted.
  // Two ways to draw it: drag A→B, or click A then click B (click-click).
  const [measure, setMeasure] = useState<{ a: Pt; b: Pt } | null>(null);
  const measureAnchor = useRef<Pt | null>(null);
  // True while the current press is placing B (second click / drag), not A.
  const measuringB = useRef(false);

  const setCursorStyle = (c: string): void => {
    const st = stageRef.current;
    if (st) st.container().style.cursor = c;
  };

  const wallLen = (wall: number): number => {
    const a = verts[wall % n];
    const b = verts[(wall + 1) % n];
    return Math.hypot(b.x - a.x, b.y - a.y);
  };
  /** Select an opening and open the inline width editor on its label. */
  const editOpening = (id: number): void => {
    setSelOpening(id);
    const o = geometry.openings.find((op) => op.id === id);
    if (!o) return;
    const { lx, ly } = openingLabelPos(openingSeg(verts, o), ccw, font);
    openEdit({ kind: 'opening', ref: id, wx: lx, wy: ly }, String(toDisplay(o.width, unit)));
  };

  const openEdit = (ed: Edit, initial: string): void => {
    setVal(initial);
    setEdit(ed);
  };
  const applyEdit = (): void => {
    if (!edit) return;
    const num = parseFloat(val.replace(',', '.'));
    if (!Number.isNaN(num)) {
      if (edit.kind === 'wall') setWallLength(edit.ref, fromDisplay(num, unit));
      else if (edit.kind === 'opening') {
        const o = geometry.openings.find((op) => op.id === edit.ref);
        if (o && num > 0) updateOpening(o.id, resizeOpening(o, wallLen(o.wallIndex), fromDisplay(num, unit)));
      } else setVertexAngle(edit.ref, num);
    }
    setEdit(null);
  };

  // Delete / Backspace removes the current selection (not while typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      if (tool === 'draw') return; // Backspace erases the drawn outline's last point

      if (deleteSelection()) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deleteSelection, tool]);

  // Leaving the measure tool clears the transient ruler and any pending anchor.
  useEffect(() => {
    if (tool !== 'measure') {
      setMeasure(null);
      measureAnchor.current = null;
      measuringB.current = false;
    }
  }, [tool]);

  // ── Pointer interaction — everything handled here; shapes are display-only ──
  const onDown = (e: KonvaEventObject<MouseEvent | TouchEvent>): void => {
    // A second finger starts a pinch: abort any single-touch drag in progress.
    if (touchCount(e) >= 2) {
      downRef.current = null;
      resetPinch();
      return;
    }
    const p = world();
    if (!p) return;
    const { clientX, clientY } = getClientXY(e);
    downRef.current = { hit: hitTest(hitCtx, p), wx: p.x, wy: p.y, sx: clientX, sy: clientY, moved: false };
    if (tool === 'measure') {
      const a = measureAnchor.current;
      if (a) {
        // A is already placed: this press positions B (click-click or drag).
        measuringB.current = true;
        setMeasure({ a, b: snapMeasureB(snapCtx, a, p) });
      } else {
        // Fresh measurement: drop A, B follows the pointer.
        measuringB.current = false;
        const start = snapMeasure(snapCtx, p).pt;
        measureAnchor.current = start;
        setMeasure({ a: start, b: start });
      }
    }
  };
  const onMove = (e: KonvaEventObject<MouseEvent | TouchEvent>): void => {
    if (touchCount(e) >= 2) {
      e.evt.preventDefault();
      pinchZoom(e as KonvaEventObject<TouchEvent>);
      return;
    }
    const p = world();
    const d = downRef.current;
    if (tool === 'draw') {
      if (p) draw.move(p);
      setHover(null);
      setCursorStyle('crosshair');
      return;
    }
    if (tool === 'measure') {
      if (d && p && !d.moved && Math.hypot(p.x - d.wx, p.y - d.wy) > dotR) d.moved = true;
      // B tracks the pointer whenever A is placed — during a drag AND between
      // clicks (click-click), where no button is held so downRef is null.
      if (p && measureAnchor.current) {
        const a = measureAnchor.current;
        setMeasure({ a, b: snapMeasureB(snapCtx, a, p) });
      }
      setHover(null);
      setCursorStyle('crosshair');
      return;
    }
    if (d) {
      if (p && !d.moved && Math.hypot(p.x - d.wx, p.y - d.wy) > dotR) d.moved = true;
      if (tool === 'move') {
        if (selectedVertices.length && p) {
          moveSelectedBy(p.x - d.wx, p.y - d.wy);
          d.wx = p.x;
          d.wy = p.y;
        } else {
          const { clientX, clientY } = getClientXY(e);
          const dx = clientX - d.sx;
          const dy = clientY - d.sy;
          d.sx = clientX;
          d.sy = clientY;
          setPos((q) => ({ x: q.x + dx, y: q.y + dy }));
        }
      } else if (tool === 'select' && d.hit.kind === 'vertex' && d.moved && p) {
        // Pass the raw (snapped) cursor to the store; moveVertex runs the linkage
        // solver so locks flex the free corners instead of pinning the drag.
        const s = snapPt(snapCtx, p, d.hit.id);
        moveVertex(d.hit.id, Math.round(s.x), Math.round(s.y));
      } else if (d.hit.kind === 'obstacle' && d.moved && p) {
        const id = d.hit.id;
        const b = blocks.find((bl) => bl.id === id);
        if (b) {
          updateBlock(id, { x: Math.round(b.x + (p.x - d.wx)), y: Math.round(b.y + (p.y - d.wy)) });
          d.wx = p.x;
          d.wy = p.y;
        }
      } else if (d.hit.kind === 'obstacleHandle' && d.moved && p) {
        const { id, corner } = d.hit;
        const b = blocks.find((bl) => bl.id === id);
        if (b) {
          const s = snapPt(snapCtx, p);
          updateBlock(id, resizeBlock(b, corner, s.x, s.y));
        }
      } else if (d.hit.kind === 'opening' && d.moved && p) {
        const id = d.hit.id;
        const o = geometry.openings.find((op) => op.id === id);
        if (o) {
          const a = verts[o.wallIndex % n];
          const b = verts[(o.wallIndex + 1) % n];
          const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len; // along the wall
          updateOpening(id, { offset: Math.round(Math.max(0, Math.min(t - o.width / 2, len - o.width))) });
        }
      }
      return;
    }
    if (!p) return;
    const h = hitTest(hitCtx, p);
    setHover(hoverKey(h));
    setCursorStyle(cursorFor(tool, h));
  };
  const onUp = (): void => {
    resetPinch();
    const d = downRef.current;
    downRef.current = null;
    if (tool === 'measure') {
      // B is fixed on release if this press was placing B (second click) or was a
      // real drag from A. A bare first click keeps the anchor so the next click
      // places B (click-click). The live A→B was already updated in onMove.
      if (measuringB.current || d?.moved) measureAnchor.current = null;
      measuringB.current = false;
      return;
    }
    if (tool === 'draw') {
      // Every tap / click places a point (a slight finger slide still counts).
      const p = world();
      if (d && p) draw.place(p);
      return;
    }
    if (!d || d.moved || tool === 'move') return;
    const p = world();
    const h = d.hit;
    if (tool === 'walls') {
      if (h.kind === 'wall') {
        const f = snapPt(snapCtx, h.foot);
        insertVertex(h.wall, Math.round(f.x), Math.round(f.y));
      }
      return;
    }
    if (tool === 'start') {
      // The pose starts from the wall's corner nearest the click.
      if (h.kind === 'wall') {
        const a = verts[h.wall];
        const b = verts[(h.wall + 1) % n];
        setStartWall(h.wall, Math.hypot(h.foot.x - b.x, h.foot.y - b.y) < Math.hypot(h.foot.x - a.x, h.foot.y - a.y));
      }
      return;
    }
    if (tool === 'obstacle') {
      if (h.kind === 'obstacle' || h.kind === 'obstacleHandle') setSelObstacle(h.id);
      else if (p) {
        addBlock({ x: Math.round(p.x - 400), y: Math.round(p.y - 400), w: 800, h: 800 });
        setSelObstacle(seq); // the new block uses the current seq as its id
      }
      return;
    }
    if (tool === 'door' || tool === 'window') {
      if (h.kind === 'opening') editOpening(h.id);
      else if (h.kind === 'wall' && p) {
        const a = verts[h.wall];
        const b = verts[(h.wall + 1) % n];
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len;
        const width = tool === 'door' ? 830 : 1200;
        addOpening(tool, h.wall, Math.round(Math.max(0, Math.min(t - width / 2, len - width))), width);
      }
      return;
    }
    // Selection — the store setters make obstacle/opening mutually exclusive.
    if (h.kind === 'obstacle' || h.kind === 'obstacleHandle') {
      setSelObstacle(h.id);
      return;
    }
    if (h.kind === 'opening') {
      editOpening(h.id);
      return;
    }
    setSelObstacle(null);
    if (h.kind === 'vertex') {
      if (multi) toggleVertexSelection(h.id);
      else selectVertex(h.id);
      return;
    }
    if (multi) {
      if (h.kind === 'empty') clearSelection();
      return;
    }
    if (h.kind === 'lock') {
      toggleAngleLock(h.id);
    } else if (h.kind === 'wallLock') {
      toggleWallLock(h.wall);
    } else if (h.kind === 'angle') {
      const i = verts.findIndex((v) => v.id === h.id);
      const deg = interiorAngle(verts[(i - 1 + n) % n], verts[i], verts[(i + 1) % n], ccw);
      const { ax, ay } = angleCtrl(verts, i, font);
      openEdit({ kind: 'angle', ref: h.id, wx: ax, wy: ay }, deg.toFixed(1));
    } else if (h.kind === 'wall') {
      const a = verts[h.wall];
      const b = verts[(h.wall + 1) % n];
      const len = Math.round(Math.hypot(b.x - a.x, b.y - a.y));
      openEdit({ kind: 'wall', ref: h.wall, wx: p?.x ?? h.foot.x, wy: p?.y ?? h.foot.y }, String(toDisplay(len, unit)));
    } else {
      clearSelection();
    }
  };

  return { hover, edit, val, setVal, setEdit, applyEdit, measure, draw, onDown, onMove, onUp };
}
