import { useEffect, useRef, useState } from 'react';
import { Circle, Group, Layer, Line, Path, Rect, Stage, Text } from 'react-konva';
import type Konva from 'konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { bbox, interiorAngle, signedArea, snap } from '../../domain/geometry';
import { usePlanStore } from '../../store/usePlanStore';
import type { Pt } from '../../types/geometry';

/** Theme colours (Konva draws on canvas, so CSS variables can't be used). */
const C = {
  rule: '#2C4351',
  chalk: '#C9D8E0',
  dim: '#7C97A4',
  cote: '#6BA8BE',
  flag: '#FF6B4F',
  sel: '#8B5CF6',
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
  const setVertexAngle = usePlanStore((s) => s.setVertexAngle);
  const toggleAngleLock = usePlanStore((s) => s.toggleAngleLock);
  const multi = usePlanStore((s) => s.multi);
  const selectedVertices = usePlanStore((s) => s.selectedVertices);
  const toggleVertexSelection = usePlanStore((s) => s.toggleVertexSelection);
  const selectVertex = usePlanStore((s) => s.selectVertex);
  const clearSelection = usePlanStore((s) => s.clearSelection);
  const deleteSelected = usePlanStore((s) => s.deleteSelected);
  const moveSelectedBy = usePlanStore((s) => s.moveSelectedBy);

  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const groupRef = useRef<Pt | null>(null);
  const [size, setSize] = useState<Size>({ w: 0, h: 0 });
  const [scale, setScale] = useState(0.1);
  const [pos, setPos] = useState<Pt>({ x: 0, y: 0 });
  const [edit, setEdit] = useState<Edit | null>(null);
  const [val, setVal] = useState('');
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
      setSize({ w: el.clientWidth, h: Math.max(440, Math.round(el.clientWidth * 0.6)) });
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

  // Delete / Backspace removes the selected vertices (never while typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedVertices.length) {
        e.preventDefault();
        deleteSelected();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedVertices, deleteSelected]);

  const zoom = (f: number): void => {
    const cx = (size.w / 2 - pos.x) / scale;
    const cy = (size.h / 2 - pos.y) / scale;
    const ns = scale * f;
    setScale(ns);
    setPos({ x: size.w / 2 - cx * ns, y: size.h / 2 - cy * ns });
  };

  const panning = tool === 'move' && selectedVertices.length === 0;

  const onStageMouseDown = (): void => {
    if (tool === 'move' && selectedVertices.length) {
      const w = world();
      if (w) groupRef.current = w;
    }
  };
  const onStageMouseMove = (): void => {
    if (!groupRef.current) return;
    const w = world();
    if (!w) return;
    moveSelectedBy(w.x - groupRef.current.x, w.y - groupRef.current.y);
    groupRef.current = w;
  };
  const endGroup = (): void => {
    groupRef.current = null;
  };

  const openEdit = (ed: Edit, initial: string): void => {
    if (tool === 'move' || multi) return;
    setVal(initial);
    setEdit(ed);
  };
  const applyEdit = (): void => {
    if (!edit) return;
    const num = parseFloat(val.replace(',', '.'));
    if (!Number.isNaN(num)) {
      if (edit.kind === 'wall') setWallLength(edit.ref, Math.round(num * 10));
      else setVertexAngle(edit.ref, num);
    }
    setEdit(null);
  };

  const font = wpx(13);
  const dotR = wpx(6);
  const sw = wpx(1.5);

  return (
    <div
      ref={wrapRef}
      style={{
        position: 'relative',
        width: '100%',
        background: C.panel2,
        borderRadius: 8,
        overflow: 'hidden',
        cursor: panning ? 'grab' : 'default',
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
        draggable={panning}
        onWheel={onWheel}
        onDragMove={(e) => {
          if (e.target === stageRef.current) setPos({ x: e.target.x(), y: e.target.y() });
        }}
        onMouseDown={onStageMouseDown}
        onMouseMove={onStageMouseMove}
        onMouseUp={endGroup}
        onClick={(e) => {
          // A click on empty canvas clears the selection.
          if (e.target === e.target.getStage()) clearSelection();
        }}
        style={{ background: C.panel2, cursor: panning ? 'grab' : 'default' }}
      >
        <Layer>
          {/* Grid */}
          {grid && <GridLines size={size} pos={pos} scale={scale} step={gridStep} sw={sw} />}

          {/* Floor polygon */}
          <Line
            points={verts.flatMap((v) => [v.x, v.y])}
            closed
            fill="rgba(107,168,190,0.12)"
            stroke={C.chalk}
            strokeWidth={sw * 1.6}
          />

          {/* Départ wall highlight */}
          {(() => {
            const i = geometry.lay.startWall % n;
            const a = verts[i];
            const b = verts[(i + 1) % n];
            return <Line points={[a.x, a.y, b.x, b.y]} stroke={C.flag} strokeWidth={sw * 3} lineCap="round" />;
          })()}

          {/* Edge hit lines (insert / start wall / pan) */}
          {verts.map((a, i) => {
            const b = verts[(i + 1) % n];
            return (
              <Line
                key={`hit${i}`}
                points={[a.x, a.y, b.x, b.y]}
                stroke="rgba(0,0,0,0.001)"
                strokeWidth={dotR * 2.2}
                onMouseDown={(e) => {
                  if (tool === 'move') return; // let the stage pan/group
                  e.cancelBubble = true;
                  if (tool === 'walls') {
                    const w = world();
                    if (w) {
                      const foot = snapPt(projectOnEdge(w, a, b));
                      insertVertex(i, Math.round(foot.x), Math.round(foot.y));
                    }
                  } else {
                    setStartWall(i);
                  }
                }}
              />
            );
          })}

          {/* Wall length labels + DÉPART text */}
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
            const label = `${(len / 10).toFixed(1)} cm`;
            return (
              <Group key={`lbl${i}`}>
                <Text
                  x={mid.x + nx * font * 1.2}
                  y={mid.y + ny * font * 1.2}
                  text={label}
                  fontSize={font}
                  fill={C.chalk}
                  align="center"
                  offsetX={label.length * font * 0.27}
                  offsetY={font / 2}
                  onClick={(e) => {
                    e.cancelBubble = true;
                    openEdit({ kind: 'wall', ref: i, wx: mid.x + nx * font * 1.2, wy: mid.y + ny * font * 1.2 }, (len / 10).toFixed(1));
                  }}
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

          {/* Angle labels + lock glyph */}
          {verts.map((cur, i) => {
            const prev = verts[(i - 1 + n) % n];
            const next = verts[(i + 1) % n];
            const deg = Math.round(interiorAngle(prev, cur, next, ccw));
            const locked = cur.angleLock != null;
            let bx = prev.x - cur.x + (next.x - cur.x);
            let by = prev.y - cur.y + (next.y - cur.y);
            const bl = Math.hypot(bx, by) || 1;
            bx /= bl;
            by /= bl;
            const axp = cur.x + bx * font * 1.8;
            const ayp = cur.y + by * font * 1.8;
            return (
              <Group key={`ang${i}`}>
                <Text
                  x={axp}
                  y={ayp}
                  text={`${deg}°`}
                  fontSize={font * 0.9}
                  fontStyle={locked ? 'bold' : 'normal'}
                  fill={locked ? C.flag : C.dim}
                  offsetX={font * 0.9}
                  offsetY={font / 2}
                  onClick={(e) => {
                    e.cancelBubble = true;
                    openEdit({ kind: 'angle', ref: cur.id, wx: axp, wy: ayp }, String(deg));
                  }}
                />
                <LockGlyph
                  cx={axp + font * 1.6}
                  cy={ayp}
                  size={font * 1.25}
                  locked={locked}
                  onClick={(e) => {
                    e.cancelBubble = true;
                    toggleAngleLock(cur.id);
                  }}
                />
              </Group>
            );
          })}

          {/* Vertices */}
          {verts.map((v) => {
            const selected = selectedVertices.includes(v.id);
            return (
              <Circle
                key={`v${v.id}`}
                x={v.x}
                y={v.y}
                radius={selected ? dotR * 1.7 : dotR}
                fill={selected ? C.sel : C.cote}
                stroke={selected ? '#fff' : C.chalk}
                strokeWidth={selected ? sw * 1.5 : sw}
                draggable={tool === 'select' && !multi}
                onDragMove={(e) => {
                  const sp = snapPt({ x: e.target.x(), y: e.target.y() }, v.id);
                  e.target.position(sp);
                  moveVertex(v.id, Math.round(sp.x), Math.round(sp.y));
                }}
                onClick={(e) => {
                  if (tool === 'move') return; // stage pans / group-moves
                  e.cancelBubble = true;
                  if (multi) toggleVertexSelection(v.id);
                  else selectVertex(v.id);
                }}
              />
            );
          })}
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
            style={{ width: 30, height: 30, border: `1px solid ${C.rule}`, borderRadius: 8, background: C.panel2, color: C.chalk, cursor: 'pointer', fontSize: 16 }}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** A small vector padlock — red & closed when locked, grey & open otherwise. */
function LockGlyph({
  cx,
  cy,
  size,
  locked,
  onClick,
}: {
  cx: number;
  cy: number;
  size: number;
  locked: boolean;
  onClick: (e: KonvaEventObject<MouseEvent>) => void;
}): JSX.Element {
  const s = size / 22;
  const color = locked ? C.flag : C.dim;
  return (
    <Group x={cx} y={cy} scaleX={s} scaleY={s} offsetX={11} offsetY={11} onClick={onClick}>
      <Rect x={-3} y={-3} width={28} height={28} fill="rgba(0,0,0,0.001)" />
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
