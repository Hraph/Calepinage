import { useEffect, useRef, useState } from 'react';
import { Arc, Circle, Group, Layer, Line, Path, Rect, Stage, Text } from 'react-konva';
import type Konva from 'konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { bbox, interiorAngle, signedArea, snap } from '../../domain/geometry';
import { usePlanStore } from '../../store/usePlanStore';
import { useIsCoarsePointer } from '../../hooks/useResponsive';
import { getClientXY, touchCount } from '../../utils/pointer';
import { fmtLen, toDisplay, fromDisplay } from '../../utils/units';
import type { Block } from '../../types/engine';
import type { Pt } from '../../types/geometry';

/** Resize a block by dragging `corner` to (mx, my); the opposite corner is fixed. */
function resizeBlock(b: Block, corner: Corner, mx: number, my: number): Partial<Block> {
  let x1 = b.x;
  let y1 = b.y;
  let x2 = b.x + b.w;
  let y2 = b.y + b.h;
  if (corner === 'nw') {
    x1 = mx;
    y1 = my;
  } else if (corner === 'ne') {
    x2 = mx;
    y1 = my;
  } else if (corner === 'se') {
    x2 = mx;
    y2 = my;
  } else {
    x1 = mx;
    y2 = my;
  }
  return {
    x: Math.round(Math.min(x1, x2)),
    y: Math.round(Math.min(y1, y2)),
    w: Math.round(Math.max(Math.abs(x2 - x1), 100)),
    h: Math.round(Math.max(Math.abs(y2 - y1), 100)),
  };
}

/** Theme colours (Konva draws on canvas, so CSS variables can't be used). */
const C = {
  rule: '#2C4351',
  chalk: '#C9D8E0',
  dim: '#7C97A4',
  cote: '#6BA8BE',
  flag: '#FF6B4F',
  sel: '#8B5CF6',
  ok: '#7FC9A0',
  panel2: '#111D25',
};

interface Size {
  w: number;
  h: number;
}

function projectOnEdge(p: Pt, a: Pt, b: Pt): Pt {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: a.x + t * dx, y: a.y + t * dy };
}

type Edit = { kind: 'wall' | 'angle'; ref: number; wx: number; wy: number };

type Corner = 'nw' | 'ne' | 'se' | 'sw';

/** What lies under the pointer, from our own geometric hit-test. */
type Hit =
  | { kind: 'vertex'; id: number }
  | { kind: 'angle'; id: number }
  | { kind: 'lock'; id: number }
  | { kind: 'wallLock'; wall: number }
  | { kind: 'pillarHandle'; id: number; corner: Corner }
  | { kind: 'pillar'; id: number }
  | { kind: 'opening'; id: number }
  | { kind: 'wall'; wall: number; foot: Pt }
  | { kind: 'empty' };

/** Down-press state, used to distinguish a click from a drag. */
interface Down {
  hit: Hit;
  wx: number;
  wy: number;
  sx: number;
  sy: number;
  moved: boolean;
}

/**
 * The "mode plan" editor, rendered with react-konva. An infinite pan/zoom canvas
 * with an editable room polygon: draggable vertices, multi-point selection and
 * group move, editable wall lengths + interior angles (edit / lock), grid +
 * magnet snapping and a départ wall marker.
 */
export function PlanCanvas(): JSX.Element {
  const geometry = usePlanStore((s) => s.geometry);
  const tool = usePlanStore((s) => s.tool);
  const grid = usePlanStore((s) => s.grid);
  const magnet = usePlanStore((s) => s.magnet);
  const gridStep = usePlanStore((s) => s.gridStep);
  const moveVertex = usePlanStore((s) => s.moveVertex);
  const insertVertex = usePlanStore((s) => s.insertVertex);
  const setStartWall = usePlanStore((s) => s.setStartWall);
  const setWallLength = usePlanStore((s) => s.setWallLength);
  const makeWallHorizontal = usePlanStore((s) => s.makeWallHorizontal);
  const setVertexAngle = usePlanStore((s) => s.setVertexAngle);
  const toggleAngleLock = usePlanStore((s) => s.toggleAngleLock);
  const toggleWallLock = usePlanStore((s) => s.toggleWallLock);
  const multi = usePlanStore((s) => s.multi);
  const selectedVertices = usePlanStore((s) => s.selectedVertices);
  const toggleVertexSelection = usePlanStore((s) => s.toggleVertexSelection);
  const selectVertex = usePlanStore((s) => s.selectVertex);
  const clearSelection = usePlanStore((s) => s.clearSelection);
  const deleteSelected = usePlanStore((s) => s.deleteSelected);
  const moveSelectedBy = usePlanStore((s) => s.moveSelectedBy);
  const blocks = usePlanStore((s) => s.blocks);
  const seq = usePlanStore((s) => s.seq);
  const addBlock = usePlanStore((s) => s.addBlock);
  const updateBlock = usePlanStore((s) => s.updateBlock);
  const removeBlock = usePlanStore((s) => s.removeBlock);
  const addOpening = usePlanStore((s) => s.addOpening);
  const updateOpening = usePlanStore((s) => s.updateOpening);
  const removeOpening = usePlanStore((s) => s.removeOpening);
  const unit = usePlanStore((s) => s.form.unit);

  const coarse = useIsCoarsePointer();
  /** Enlarge hit tolerances for finger input. */
  const hitK = coarse ? 1.6 : 1;

  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const downRef = useRef<Down | null>(null);
  /** Distance between the two touches at the previous pinch frame. */
  const pinchRef = useRef<number | null>(null);
  const [size, setSize] = useState<Size>({ w: 0, h: 0 });
  const [scale, setScale] = useState(0.1);
  const [pos, setPos] = useState<Pt>({ x: 0, y: 0 });
  const [edit, setEdit] = useState<Edit | null>(null);
  const [val, setVal] = useState('');
  const [hover, setHover] = useState<string | null>(null);
  const [selPillar, setSelPillar] = useState<number | null>(null);
  const [selOpening, setSelOpening] = useState<number | null>(null);
  // Transient measurement (measure tool): a live A→B ruler, never persisted.
  const [measure, setMeasure] = useState<{ a: Pt; b: Pt } | null>(null);
  const measureAnchor = useRef<Pt | null>(null);
  const fitted = useRef(false);

  const verts = geometry.vertices;
  const n = verts.length;
  const ccw = signedArea(verts) > 0;
  /** World length of `n` screen pixels (keeps handles/labels a constant size). */
  const wpx = (px: number): number => px / scale;

  const fit = (sz: Size): void => {
    const b = bbox(verts);
    const sc = Math.min(sz.w / (b.w * 1.35 || 1), sz.h / (b.h * 1.35 || 1)) || 0.1;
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
  }, []);

  useEffect(() => {
    if (size.w > 0 && !fitted.current) {
      fitted.current = true;
      fit(size);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size]);

  const world = (): Pt | null => {
    const p = stageRef.current?.getRelativePointerPosition();
    return p ? { x: p.x, y: p.y } : null;
  };

  const snapPt = (p: Pt, exclude?: number): Pt =>
    snap(p, { grid, gridStep, magnet, vertices: verts.filter((v) => v.id !== exclude), magnetDist: wpx(14) });

  /**
   * Snap for the measure tool: prefer geometry over the grid so a point can land
   * ON a wall (vertices first, then wall edges), falling back to grid/raw. Without
   * this the grid snap would pull points off any non-grid-aligned wall.
   */
  const snapMeasure = (p: Pt): Pt => {
    if (magnet) {
      const md = wpx(14);
      let bv: Pt | null = null;
      let bvd = md;
      for (const v of verts) {
        const d = Math.hypot(p.x - v.x, p.y - v.y);
        if (d < bvd) {
          bvd = d;
          bv = { x: v.x, y: v.y };
        }
      }
      if (bv) return bv;
      let bw: Pt | null = null;
      let bwd = md;
      for (let i = 0; i < n; i++) {
        const f = projectOnEdge(p, verts[i], verts[(i + 1) % n]);
        const d = Math.hypot(p.x - f.x, p.y - f.y);
        if (d < bwd) {
          bwd = d;
          bw = { x: Math.round(f.x), y: Math.round(f.y) };
        }
      }
      if (bw) return bw;
    }
    return snapPt(p);
  };

  const onWheel = (e: KonvaEventObject<WheelEvent>): void => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    const pointer = stage?.getPointerPosition();
    if (!pointer) return;
    const mouseTo = { x: (pointer.x - pos.x) / scale, y: (pointer.y - pos.y) / scale };
    const ns = e.evt.deltaY > 0 ? scale / 1.12 : scale * 1.12;
    setScale(ns);
    setPos({ x: pointer.x - mouseTo.x * ns, y: pointer.y - mouseTo.y * ns });
  };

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
    const ns = scale * (dist / prev);
    setScale(ns);
    setPos({ x: mid.x - worldPt.x * ns, y: mid.y - worldPt.y * ns });
  };

  // Delete / Backspace removes the selected pillar or vertices (not while typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      if (selOpening != null) {
        e.preventDefault();
        removeOpening(selOpening);
        setSelOpening(null);
      } else if (selPillar != null) {
        e.preventDefault();
        removeBlock(selPillar);
        setSelPillar(null);
      } else if (selectedVertices.length) {
        e.preventDefault();
        deleteSelected();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedVertices, deleteSelected, selPillar, removeBlock, selOpening, removeOpening]);

  // Leaving the measure tool clears the transient ruler.
  useEffect(() => {
    if (tool !== 'measure') setMeasure(null);
  }, [tool]);

  const zoom = (f: number): void => {
    const cx = (size.w / 2 - pos.x) / scale;
    const cy = (size.h / 2 - pos.y) / scale;
    const ns = scale * f;
    setScale(ns);
    setPos({ x: size.w / 2 - cx * ns, y: size.h / 2 - cy * ns });
  };

  const font = wpx(13);
  const dotR = wpx(6);
  const sw = wpx(1.5);

  const setCursorStyle = (c: string): void => {
    const st = stageRef.current;
    if (st) st.container().style.cursor = c;
  };

  /** Screen positions of a vertex's angle label + lock (mirrors the render). */
  const angleCtrl = (i: number): { ax: number; ay: number; lx: number; ly: number } => {
    const cur = verts[i];
    const prev = verts[(i - 1 + n) % n];
    const next = verts[(i + 1) % n];
    let bx = prev.x - cur.x + (next.x - cur.x);
    let by = prev.y - cur.y + (next.y - cur.y);
    const bl = Math.hypot(bx, by) || 1;
    bx /= bl;
    by /= bl;
    const ax = cur.x + bx * font * 2.7;
    const ay = cur.y + by * font * 2.7;
    return { ax, ay, lx: ax + font * 1.8, ly: ay };
  };

  /** Screen position of a wall's length lock glyph (mirrors the render). */
  const wallLockPos = (i: number): { lx: number; ly: number } => {
    const a = verts[i];
    const b = verts[(i + 1) % n];
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const len = Math.round(Math.hypot(b.x - a.x, b.y - a.y));
    const label = fmtLen(len, unit);
    let nx = -(b.y - a.y);
    let ny = b.x - a.x;
    const nl = Math.hypot(nx, ny) || 1;
    nx = (nx / nl) * (ccw ? 1 : -1);
    ny = (ny / nl) * (ccw ? 1 : -1);
    return {
      lx: mid.x + nx * font * 1.2 + label.length * font * 0.27 + font,
      ly: mid.y + ny * font * 1.2,
    };
  };

  /** Endpoints + direction of an opening's segment on its wall. */
  const openingSeg = (
    o: { wallIndex: number; offset: number; width: number },
  ): { sx: number; sy: number; ex: number; ey: number; mx: number; my: number; ux: number; uy: number } => {
    const a = verts[o.wallIndex % n];
    const b = verts[(o.wallIndex + 1) % n];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const ux = (b.x - a.x) / len;
    const uy = (b.y - a.y) / len;
    const off = Math.max(0, Math.min(o.offset, len - o.width));
    const sx = a.x + ux * off;
    const sy = a.y + uy * off;
    const ex = a.x + ux * (off + o.width);
    const ey = a.y + uy * (off + o.width);
    return { sx, sy, ex, ey, mx: (sx + ex) / 2, my: (sy + ey) / 2, ux, uy };
  };

  /** Our own geometric hit-test — deterministic, no Konva hit-graph quirks. */
  const hitTest = (p: Pt): Hit => {
    for (const v of verts) if (Math.hypot(p.x - v.x, p.y - v.y) < dotR * 3.5 * hitK) return { kind: 'vertex', id: v.id };
    // Resize handles of the selected pillar (corners).
    if (selPillar != null) {
      const b = blocks.find((bl) => bl.id === selPillar);
      if (b) {
        const corners: Array<[Corner, number, number]> = [
          ['nw', b.x, b.y],
          ['ne', b.x + b.w, b.y],
          ['se', b.x + b.w, b.y + b.h],
          ['sw', b.x, b.y + b.h],
        ];
        for (const [corner, cx, cy] of corners)
          if (Math.hypot(p.x - cx, p.y - cy) < dotR * 2.6 * hitK) return { kind: 'pillarHandle', id: b.id, corner };
      }
    }
    for (let i = 0; i < n; i++) {
      const { ax, ay, lx, ly } = angleCtrl(i);
      if (Math.hypot(p.x - lx, p.y - ly) < font * 1.2 * hitK) return { kind: 'lock', id: verts[i].id };
      if (Math.hypot(p.x - ax, p.y - ay) < font * 1.6 * hitK) return { kind: 'angle', id: verts[i].id };
      const wl = wallLockPos(i);
      if (Math.hypot(p.x - wl.lx, p.y - wl.ly) < font * 1.2 * hitK) return { kind: 'wallLock', wall: i };
    }
    for (const b of blocks)
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return { kind: 'pillar', id: b.id };
    for (const o of geometry.openings) {
      const g = openingSeg(o);
      const foot = projectOnEdge(p, { x: g.sx, y: g.sy }, { x: g.ex, y: g.ey });
      if (Math.hypot(p.x - foot.x, p.y - foot.y) < dotR * 2.6 * hitK) return { kind: 'opening', id: o.id };
    }
    for (let i = 0; i < n; i++) {
      const foot = projectOnEdge(p, verts[i], verts[(i + 1) % n]);
      if (Math.hypot(p.x - foot.x, p.y - foot.y) < dotR * 2.6 * hitK) return { kind: 'wall', wall: i, foot };
    }
    return { kind: 'empty' };
  };

  const hoverKey = (h: Hit): string | null => {
    switch (h.kind) {
      case 'vertex':
        return `v:${h.id}`;
      case 'angle':
        return `ang:${h.id}`;
      case 'lock':
        return `lock:${h.id}`;
      case 'wallLock':
        return `wlock:${h.wall}`;
      case 'wall':
        return `wall:${h.wall}`;
      case 'pillar':
      case 'pillarHandle':
        return `pil:${h.id}`;
      case 'opening':
        return `op:${h.id}`;
      default:
        return null;
    }
  };
  const cursorFor = (h: Hit): string => {
    if (tool === 'measure') return 'crosshair';
    if (tool === 'move') return 'grab';
    if (tool === 'door' || tool === 'window') return h.kind === 'wall' || h.kind === 'opening' ? 'copy' : 'default';
    if (h.kind === 'vertex') return tool === 'select' ? 'grab' : 'pointer';
    if (h.kind === 'lock' || h.kind === 'wallLock') return 'pointer';
    if (h.kind === 'angle') return 'text';
    if (h.kind === 'pillarHandle') return h.corner === 'nw' || h.corner === 'se' ? 'nwse-resize' : 'nesw-resize';
    if (h.kind === 'pillar') return 'move';
    if (h.kind === 'opening') return 'move';
    if (h.kind === 'wall') return tool === 'walls' ? 'copy' : tool === 'start' ? 'pointer' : 'text';
    return 'default';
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
      else setVertexAngle(edit.ref, num);
    }
    setEdit(null);
  };

  // ── Pointer interaction — everything handled here; shapes are display-only ──
  const onDown = (e: KonvaEventObject<MouseEvent | TouchEvent>): void => {
    // A second finger starts a pinch: abort any single-touch drag in progress.
    if (touchCount(e) >= 2) {
      downRef.current = null;
      pinchRef.current = null;
      return;
    }
    const p = world();
    if (!p) return;
    const { clientX, clientY } = getClientXY(e);
    downRef.current = { hit: hitTest(p), wx: p.x, wy: p.y, sx: clientX, sy: clientY, moved: false };
    if (tool === 'measure') {
      const a = snapMeasure(p);
      measureAnchor.current = a;
      setMeasure({ a, b: a });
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
    if (tool === 'measure') {
      if (d && p) {
        if (!d.moved && Math.hypot(p.x - d.wx, p.y - d.wy) > dotR) d.moved = true;
        if (measureAnchor.current) setMeasure({ a: measureAnchor.current, b: snapMeasure(p) });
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
        const s = snapPt(p, d.hit.id);
        moveVertex(d.hit.id, Math.round(s.x), Math.round(s.y));
      } else if (d.hit.kind === 'pillar' && d.moved && p) {
        const id = d.hit.id;
        const b = blocks.find((bl) => bl.id === id);
        if (b) {
          updateBlock(id, { x: Math.round(b.x + (p.x - d.wx)), y: Math.round(b.y + (p.y - d.wy)) });
          d.wx = p.x;
          d.wy = p.y;
        }
      } else if (d.hit.kind === 'pillarHandle' && d.moved && p) {
        const { id, corner } = d.hit;
        const b = blocks.find((bl) => bl.id === id);
        if (b) {
          const s = snapPt(p);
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
    const h = hitTest(p);
    setHover(hoverKey(h));
    setCursorStyle(cursorFor(h));
  };
  const onUp = (): void => {
    pinchRef.current = null;
    const d = downRef.current;
    downRef.current = null;
    if (tool === 'measure') {
      // The live A→B was updated in onMove; keep it after a drag, clear a bare click.
      measureAnchor.current = null;
      if (!d?.moved) setMeasure(null);
      return;
    }
    if (!d || d.moved || tool === 'move') return;
    const p = world();
    const h = d.hit;
    if (tool === 'walls') {
      if (h.kind === 'wall') {
        const f = snapPt(h.foot);
        insertVertex(h.wall, Math.round(f.x), Math.round(f.y));
      }
      return;
    }
    if (tool === 'start') {
      if (h.kind === 'wall') setStartWall(h.wall);
      return;
    }
    if (tool === 'pillar') {
      if (h.kind === 'pillar' || h.kind === 'pillarHandle') setSelPillar(h.id);
      else if (p) {
        addBlock({ x: Math.round(p.x - 400), y: Math.round(p.y - 400), w: 800, h: 800 });
        setSelPillar(seq); // the new block uses the current seq as its id
      }
      return;
    }
    if (tool === 'door' || tool === 'window') {
      if (h.kind === 'opening') setSelOpening(h.id);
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
    // Selection
    if (h.kind === 'pillar' || h.kind === 'pillarHandle') {
      setSelPillar(h.id);
      setSelOpening(null);
      return;
    }
    if (h.kind === 'opening') {
      setSelOpening(h.id);
      setSelPillar(null);
      return;
    }
    setSelPillar(null);
    setSelOpening(null);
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
      const { ax, ay } = angleCtrl(i);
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

  return (
    <div
      ref={wrapRef}
      style={{
        position: 'relative',
        width: '100%',
        background: C.panel2,
        borderRadius: 8,
        overflow: 'hidden',
        // One-finger drags edit/pan the canvas instead of scrolling the page.
        touchAction: 'none',
      }}
    >
      <Stage
        ref={stageRef}
        width={size.w}
        height={size.h}
        x={pos.x}
        y={pos.y}
        scaleX={scale}
        scaleY={scale}
        onWheel={onWheel}
        onMouseDown={onDown}
        onMouseMove={onMove}
        onMouseUp={onUp}
        onMouseLeave={onUp}
        onTouchStart={onDown}
        onTouchMove={onMove}
        onTouchEnd={onUp}
        style={{ background: C.panel2 }}
      >
        <Layer>
          {/* Grid */}
          {grid && <GridLines size={size} pos={pos} scale={scale} step={gridStep} sw={sw} />}

          {/* Floor polygon fill — not interactive (walls handle the clicks). */}
          <Line points={verts.flatMap((v) => [v.x, v.y])} closed fill="rgba(107,168,190,0.10)" listening={false} />

          {/* Walls: one clickable line per edge + a display-only length label. */}
          {verts.map((a, i) => {
            const b = verts[(i + 1) % n];
            const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
            const len = Math.round(Math.hypot(b.x - a.x, b.y - a.y));
            let nx = -(b.y - a.y);
            let ny = b.x - a.x;
            const nl = Math.hypot(nx, ny) || 1;
            nx = (nx / nl) * (ccw ? 1 : -1);
            ny = (ny / nl) * (ccw ? 1 : -1);
            const isStart = geometry.lay.startWall % n === i;
            const hovered = hover === `wall:${i}`;
            const lenLocked = a.lenLock != null;
            const label = fmtLen(len, unit);
            return (
              <Group key={`wall${i}`}>
                <Line
                  points={[a.x, a.y, b.x, b.y]}
                  stroke={isStart ? C.flag : hovered ? '#fff' : C.chalk}
                  strokeWidth={isStart || hovered ? sw * 3 : sw * 1.6}
                  lineCap="round"
                  listening={false}
                />
                <Text
                  x={mid.x + nx * font * 1.2}
                  y={mid.y + ny * font * 1.2}
                  text={label}
                  fontSize={font}
                  fill={hovered ? '#fff' : lenLocked ? C.flag : C.chalk}
                  fontStyle={hovered || lenLocked ? 'bold' : 'normal'}
                  offsetX={label.length * font * 0.27}
                  offsetY={font / 2}
                  listening={false}
                />
                <LockGlyph
                  cx={mid.x + nx * font * 1.2 + label.length * font * 0.27 + font}
                  cy={mid.y + ny * font * 1.2}
                  size={font * (hover === `wlock:${i}` ? 1.35 : 1.1)}
                  locked={lenLocked}
                />
                {isStart && (
                  <Text
                    x={mid.x - nx * font * 1.6}
                    y={mid.y - ny * font * 1.6}
                    text="DÉPART"
                    fontSize={font}
                    fontStyle="bold"
                    fill={C.flag}
                    offsetX={font * 1.7}
                    offsetY={font / 2}
                    listening={false}
                  />
                )}
              </Group>
            );
          })}

          {/* Pillars (no-placement zones); selected one shows resize handles. */}
          {blocks.map((b) => {
            const sel = selPillar === b.id;
            const hov = hover === `pil:${b.id}`;
            const corners: Array<[Corner, number, number]> = [
              ['nw', b.x, b.y],
              ['ne', b.x + b.w, b.y],
              ['se', b.x + b.w, b.y + b.h],
              ['sw', b.x, b.y + b.h],
            ];
            return (
              <Group key={`pil${b.id}`} listening={false}>
                <Rect
                  x={b.x}
                  y={b.y}
                  width={b.w}
                  height={b.h}
                  fill="rgba(255,107,79,0.10)"
                  stroke={sel || hov ? C.flag : C.dim}
                  strokeWidth={sel ? sw * 2.2 : sw * 1.3}
                  dash={[dotR * 1.6, dotR * 1.2]}
                />
                <Text
                  x={b.x + font * 0.4}
                  y={b.y + font * 0.4}
                  text={`${b.nm}\n${fmtLen(b.w, unit, { suffix: false })}×${fmtLen(b.h, unit)}`}
                  fontSize={font * 0.82}
                  lineHeight={1.25}
                  fill={C.chalk}
                />
                {sel &&
                  corners.map(([c, cx, cy]) => (
                    <Rect
                      key={c}
                      x={cx - dotR}
                      y={cy - dotR}
                      width={dotR * 2}
                      height={dotR * 2}
                      fill={C.flag}
                      stroke="#fff"
                      strokeWidth={sw}
                    />
                  ))}
              </Group>
            );
          })}

          {/* Openings (doors / windows) — visual only. */}
          {geometry.openings.map((o) => {
            const g = openingSeg(o);
            const sel = selOpening === o.id;
            const hov = hover === `op:${o.id}`;
            const col = o.kind === 'door' ? C.ok : C.cote;
            const nx = -g.uy * (ccw ? 1 : -1);
            const ny = g.ux * (ccw ? 1 : -1);
            return (
              <Group key={`op${o.id}`} listening={false}>
                {/* Cut the wall visually, then draw the opening span. */}
                <Line points={[g.sx, g.sy, g.ex, g.ey]} stroke={C.panel2} strokeWidth={sw * 4.5} />
                <Line
                  points={[g.sx, g.sy, g.ex, g.ey]}
                  stroke={sel ? '#fff' : col}
                  strokeWidth={sel || hov ? sw * 3 : sw * 2}
                />
                {o.kind === 'door' ? (
                  <Arc
                    x={g.sx}
                    y={g.sy}
                    innerRadius={0}
                    outerRadius={o.width}
                    angle={90}
                    rotation={(Math.atan2(g.uy, g.ux) * 180) / Math.PI}
                    stroke={col}
                    strokeWidth={sw}
                  />
                ) : (
                  <Line
                    points={[
                      g.sx + nx * o.width * 0.16,
                      g.sy + ny * o.width * 0.16,
                      g.ex + nx * o.width * 0.16,
                      g.ey + ny * o.width * 0.16,
                    ]}
                    stroke={col}
                    strokeWidth={sw}
                  />
                )}
                <Text
                  x={g.mx + nx * font * 1.1}
                  y={g.my + ny * font * 1.1}
                  text={`${o.kind === 'door' ? 'Porte' : 'Fenêtre'} ${fmtLen(o.width, unit)}`}
                  fontSize={font * 0.72}
                  fill={col}
                  align="center"
                  offsetX={font * 2.4}
                  offsetY={font / 2}
                />
              </Group>
            );
          })}

          {/* Angle labels + lock glyph */}
          {verts.map((cur, i) => {
            const prev = verts[(i - 1 + n) % n];
            const next = verts[(i + 1) % n];
            const label = `${interiorAngle(prev, cur, next, ccw).toFixed(1)}°`;
            const locked = cur.angleLock != null;
            let bx = prev.x - cur.x + (next.x - cur.x);
            let by = prev.y - cur.y + (next.y - cur.y);
            const bl = Math.hypot(bx, by) || 1;
            bx /= bl;
            by /= bl;
            const axp = cur.x + bx * font * 2.7;
            const ayp = cur.y + by * font * 2.7;
            return (
              <Group key={`ang${i}`} listening={false}>
                <Text
                  x={axp}
                  y={ayp}
                  text={label}
                  fontSize={font * 0.9}
                  fontStyle={locked || hover === `ang:${cur.id}` ? 'bold' : 'normal'}
                  fill={hover === `ang:${cur.id}` ? '#fff' : locked ? C.flag : C.dim}
                  offsetX={label.length * font * 0.9 * 0.27}
                  offsetY={font / 2}
                />
                <LockGlyph
                  cx={axp + font * 1.8}
                  cy={ayp}
                  size={font * (hover === `lock:${cur.id}` ? 1.55 : 1.3)}
                  locked={locked}
                />
              </Group>
            );
          })}

          {/* Vertices — display only; interaction is handled at the Stage. */}
          {verts.map((v) => {
            const selected = selectedVertices.includes(v.id);
            return (
              <Circle
                key={`v${v.id}`}
                x={v.x}
                y={v.y}
                radius={(selected ? dotR * 1.7 : dotR) * (hover === `v:${v.id}` ? 1.4 : 1)}
                fill={selected ? C.sel : C.cote}
                stroke={selected || hover === `v:${v.id}` ? '#fff' : C.chalk}
                strokeWidth={selected || hover === `v:${v.id}` ? sw * 1.5 : sw}
                listening={false}
              />
            );
          })}

          {/* Measure tool — transient A→B ruler with a distance label. */}
          {tool === 'measure' &&
            measure &&
            (() => {
              const { a, b } = measure;
              const len = Math.hypot(b.x - a.x, b.y - a.y);
              if (len < 1) return null;
              const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
              const label = fmtLen(len, unit);
              let nx = -(b.y - a.y);
              let ny = b.x - a.x;
              const nl = Math.hypot(nx, ny) || 1;
              nx /= nl;
              ny /= nl;
              return (
                <Group listening={false}>
                  <Line
                    points={[a.x, a.y, b.x, b.y]}
                    stroke={C.ok}
                    strokeWidth={sw * 1.6}
                    dash={[wpx(6), wpx(4)]}
                    lineCap="round"
                  />
                  <Circle x={a.x} y={a.y} radius={dotR} fill={C.ok} />
                  <Circle x={b.x} y={b.y} radius={dotR} fill={C.ok} />
                  <Text
                    x={mid.x + nx * font * 1.2}
                    y={mid.y + ny * font * 1.2}
                    text={label}
                    fontSize={font}
                    fill={C.ok}
                    fontStyle="bold"
                    offsetX={label.length * font * 0.27}
                    offsetY={font / 2}
                  />
                </Group>
              );
            })()}
        </Layer>
      </Stage>

      {/* HTML numeric editor overlaid at the label's screen position */}
      {edit && (
        <input
          autoFocus
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') applyEdit();
            if (e.key === 'Escape') setEdit(null);
          }}
          onBlur={applyEdit}
          style={{
            position: 'absolute',
            left: edit.wx * scale + pos.x - 34,
            top: edit.wy * scale + pos.y - 13,
            width: 68,
            fontSize: 13,
            textAlign: 'center',
            border: `1px solid ${C.cote}`,
            borderRadius: 4,
            background: '#16242E',
            color: C.chalk,
          }}
        />
      )}

      {/* "Make the départ wall horizontal" — rotates the whole polygon rigidly.
          Offered only for the départ wall (the layout's reference edge). */}
      {edit && edit.kind === 'wall' && edit.ref === geometry.lay.startWall % n && (
        <button
          type="button"
          title="Rendre le mur de départ horizontal (fait pivoter tout le plan)"
          // mousedown (not click) + preventDefault so the input keeps focus and
          // doesn't blur-close this button away before the action fires.
          onMouseDown={(e) => {
            e.preventDefault();
            makeWallHorizontal(edit.ref);
            setEdit(null);
          }}
          style={{
            position: 'absolute',
            left: edit.wx * scale + pos.x + 38,
            top: edit.wy * scale + pos.y - 14,
            width: 26,
            height: 26,
            fontSize: 15,
            lineHeight: '24px',
            textAlign: 'center',
            border: `1px solid ${C.cote}`,
            borderRadius: 4,
            background: '#16242E',
            color: C.chalk,
            cursor: 'pointer',
            padding: 0,
          }}
        >
          ↔
        </button>
      )}

      {/* Zoom / fit controls */}
      <div style={{ position: 'absolute', right: 12, bottom: 12, display: 'flex', gap: 4, padding: 4, background: '#16242E', border: `1px solid ${C.rule}`, borderRadius: 10 }}>
        {(
          [
            ['−', () => zoom(1 / 1.2)],
            ['+', () => zoom(1.2)],
            ['⤢', () => fit(size)],
          ] as const
        ).map(([label, fn]) => (
          <button
            key={label}
            type="button"
            onClick={fn}
            style={{ width: coarse ? 40 : 30, height: coarse ? 40 : 30, border: `1px solid ${C.rule}`, borderRadius: 8, background: C.panel2, color: C.chalk, cursor: 'pointer', fontSize: 16 }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Delete button for the selected pillar (Suppr also works). */}
      {selPillar != null &&
        (() => {
          const b = blocks.find((bl) => bl.id === selPillar);
          if (!b) return null;
          return (
            <button
              type="button"
              title="Supprimer le pilier"
              onClick={() => {
                removeBlock(selPillar);
                setSelPillar(null);
              }}
              style={{
                position: 'absolute',
                left: (b.x + b.w) * scale + pos.x - (coarse ? 16 : 11),
                top: b.y * scale + pos.y - (coarse ? 16 : 11),
                width: coarse ? 32 : 22,
                height: coarse ? 32 : 22,
                borderRadius: coarse ? 16 : 11,
                border: '2px solid #fff',
                background: C.flag,
                color: '#fff',
                cursor: 'pointer',
                fontWeight: 'bold',
                fontSize: 13,
                lineHeight: 1,
                padding: 0,
              }}
            >
              ×
            </button>
          );
        })()}
    </div>
  );
}

/** A small vector padlock — red & closed when locked, grey & open otherwise. */
function LockGlyph({
  cx,
  cy,
  size,
  locked,
}: {
  cx: number;
  cy: number;
  size: number;
  locked: boolean;
}): JSX.Element {
  const s = size / 22;
  const color = locked ? C.flag : C.dim;
  return (
    <Group x={cx} y={cy} scaleX={s} scaleY={s} offsetX={11} offsetY={11} listening={false}>
      <Rect x={3} y={10} width={16} height={11} cornerRadius={2} fill={color} listening={false} />
      <Path
        data={locked ? 'M6 10 V7 a5 5 0 0 1 10 0 V10' : 'M6 10 V7 a5 5 0 0 1 10 0'}
        stroke={color}
        strokeWidth={2.4}
        listening={false}
      />
    </Group>
  );
}

/** Grid lines covering the visible world, with an adaptive step. */
function GridLines({ size, pos, scale, step, sw }: { size: Size; pos: Pt; scale: number; step: number; sw: number }): JSX.Element {
  const x0 = (0 - pos.x) / scale;
  const y0 = (0 - pos.y) / scale;
  const x1 = (size.w - pos.x) / scale;
  const y1 = (size.h - pos.y) / scale;
  let s = step;
  while ((x1 - x0) / s > 160) s *= 5;
  const lines: JSX.Element[] = [];
  for (let x = Math.ceil(x0 / s) * s; x <= x1; x += s)
    lines.push(<Line key={`gx${x}`} points={[x, y0, x, y1]} stroke={C.rule} strokeWidth={sw * 0.5} listening={false} />);
  for (let y = Math.ceil(y0 / s) * s; y <= y1; y += s)
    lines.push(<Line key={`gy${y}`} points={[x0, y, x1, y]} stroke={C.rule} strokeWidth={sw * 0.5} listening={false} />);
  return <>{lines}</>;
}
