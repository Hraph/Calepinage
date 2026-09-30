import { useEffect, useRef } from 'react';
import { Group, Layer, Line, Stage } from 'react-konva';
import Konva from 'konva';
import { signedArea } from '../../../domain/geometry';
import { usePlanStore } from '../../../store/usePlanStore';
import { useIsCoarsePointer } from '../../../hooks/useResponsive';
import type { Opening } from '../../../types/geometry';
import { C } from './canvasTheme';
import { openingSeg } from './canvasLabels';
import { useCanvasViewport } from './useCanvasViewport';
import { usePlanInteraction } from './usePlanInteraction';
import { GridLines } from './GridLines';
import { Walls } from './Walls';
import { Obstacles } from './Obstacles';
import { Openings } from './Openings';
import { AngleLabels } from './AngleLabels';
import { Vertices } from './Vertices';
import { MeasureRuler } from './MeasureRuler';
import { DrawPath } from './DrawPath';
import { DrawOverlay } from './DrawOverlay';
import { CanvasOverlays } from './CanvasOverlays';
import { PlanStats } from './PlanStats';
import { SettingsGear } from '../toolbar/SettingsGear';

/**
 * The "mode plan" editor, rendered with react-konva. An infinite pan/zoom canvas
 * with an editable room polygon: draggable vertices, multi-point selection and
 * group move, editable wall lengths + interior angles (edit / lock), grid +
 * magnet snapping and a starting-wall marker.
 *
 * This component is the thin orchestrator: the camera lives in
 * {@link useCanvasViewport}, all pointer/tool logic in {@link usePlanInteraction},
 * and the pure geometry in the `canvas*` modules. It only wires those to the
 * Konva scene and the HTML overlays.
 */
export function PlanCanvas(): JSX.Element {
  const geometry = usePlanStore((s) => s.geometry);
  const tool = usePlanStore((s) => s.tool);
  const grid = usePlanStore((s) => s.grid);
  const gridStep = usePlanStore((s) => s.gridStep);
  const unit = usePlanStore((s) => s.form.unit);
  const blocks = usePlanStore((s) => s.blocks);
  const selectedVertices = usePlanStore((s) => s.selectedVertices);
  const selObstacle = usePlanStore((s) => s.selObstacle);
  const setSelObstacle = usePlanStore((s) => s.setSelObstacle);
  const selOpening = usePlanStore((s) => s.selOpening);
  const setSelOpening = usePlanStore((s) => s.setSelOpening);
  const removeBlock = usePlanStore((s) => s.removeBlock);
  const removeOpening = usePlanStore((s) => s.removeOpening);
  const makeWallHorizontal = usePlanStore((s) => s.makeWallHorizontal);
  const addRoomThroughOpening = usePlanStore((s) => s.addRoomThroughOpening);

  const coarse = useIsCoarsePointer();
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);

  const verts = geometry.vertices;
  const n = verts.length;
  const ccw = signedArea(verts) > 0;

  const viewport = useCanvasViewport(wrapRef, stageRef, verts);
  const { size, scale, pos, wpx, zoom, setZoom, fit } = viewport;
  // After aligning (the room rotated), adding a room behind a door or drawing a
  // new outline, re-fit the view once the new vertices land.
  const wantRecenter = useRef(false);
  const { hover, edit, val, setVal, setEdit, applyEdit, measure, draw, onDown, onMove, onUp } = usePlanInteraction(
    viewport,
    stageRef,
    () => {
      wantRecenter.current = true;
    },
  );

  // Constant-size (world units) label/handle metrics — a function of the zoom.
  const font = wpx(13);
  const dotR = wpx(6);
  const sw = wpx(1.5);
  const seg = (o: Opening): ReturnType<typeof openingSeg> => openingSeg(verts, o);

  // Is the starting wall off-horizontal? Its edge runs verts[sw] -> verts[sw+1];
  // the deviation from a flat wall is the angle of that edge, in degrees.
  const startWall = geometry.lay.startWall % n;
  const sa = verts[startWall];
  const sb = verts[(startWall + 1) % n];
  const startWallCrooked = (Math.atan2(Math.abs(sb.y - sa.y), Math.abs(sb.x - sa.x)) * 180) / Math.PI > 0.1;

  // Konva paints its scene canvas at the device pixel ratio; pin it explicitly so
  // the plan stays crisp on high-DPR phones (some engines report DPR 1 at load).
  useEffect(() => {
    const dpr = window.devicePixelRatio || 1;
    Konva.pixelRatio = dpr;
    const stage = stageRef.current;
    if (!stage) return;
    stage.getLayers().forEach((l) => l.getCanvas().setPixelRatio(dpr));
    stage.batchDraw();
  }, [size]);

  useEffect(() => {
    if (!wantRecenter.current) return;
    wantRecenter.current = false;
    fit(size);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verts]);
  const alignStartWall = (): void => {
    wantRecenter.current = true;
    makeWallHorizontal(startWall);
  };
  const addRoomBehindDoor = (id: number): void => {
    wantRecenter.current = true;
    setEdit(null);
    addRoomThroughOpening(id);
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

          {/* The current room fades out while a new outline is being drawn. */}
          <Group opacity={tool === 'draw' && draw.pts.length ? 0.25 : 1}>
            {/* Walls: one line per edge + a display-only length label. */}
            <Walls
              verts={verts}
              n={n}
              ccw={ccw}
              startWall={geometry.lay.startWall}
              startFromEnd={!!geometry.lay.startFromEnd}
              hover={hover}
              sw={sw}
              font={font}
              unit={unit}
            />

            {/* Obstacles (no-placement zones); selected one shows resize handles. */}
            <Obstacles blocks={blocks} selObstacle={selObstacle} hover={hover} sw={sw} dotR={dotR} font={font} unit={unit} />

            {/* Openings (doors / windows) — visual only. */}
            <Openings
              openings={geometry.openings}
              seg={seg}
              selOpening={selOpening}
              hover={hover}
              ccw={ccw}
              sw={sw}
              font={font}
              unit={unit}
            />

            {/* Angle labels + lock glyph */}
            <AngleLabels verts={verts} n={n} ccw={ccw} hover={hover} font={font} />

            {/* Vertices — display only; interaction is handled at the Stage. */}
            <Vertices verts={verts} selectedVertices={selectedVertices} hover={hover} dotR={dotR} sw={sw} />
          </Group>

          {/* Tracer tool — the outline being drawn. */}
          {tool === 'draw' && <DrawPath draw={draw} unit={unit} sw={sw} font={font} dotR={dotR} wpx={wpx} />}

          {/* Measure tool — transient A→B ruler with a distance label. */}
          {tool === 'measure' && measure && (
            <MeasureRuler measure={measure} unit={unit} sw={sw} font={font} dotR={dotR} wpx={wpx} />
          )}
        </Layer>
      </Stage>

      <CanvasOverlays
        edit={edit}
        val={val}
        scale={scale}
        pos={pos}
        size={size}
        coarse={coarse}
        isStartWall={edit?.kind === 'wall' && edit.ref === geometry.lay.startWall % n}
        selObstacle={selObstacle}
        blocks={blocks}
        selOpening={selOpening}
        openings={geometry.openings}
        openingSeg={seg}
        ccw={ccw}
        applyEdit={applyEdit}
        setVal={setVal}
        setEdit={setEdit}
        makeWallHorizontal={makeWallHorizontal}
        zoom={zoom}
        setZoom={setZoom}
        fit={fit}
        removeBlock={removeBlock}
        setSelObstacle={setSelObstacle}
        removeOpening={removeOpening}
        setSelOpening={setSelOpening}
        addRoomThroughOpening={addRoomBehindDoor}
      />

      {tool === 'draw' && <DrawOverlay draw={draw} unit={unit} />}

      <PlanStats verts={verts} />

      <SettingsGear />

      {startWallCrooked && (
        <button
          type="button"
          onClick={alignStartWall}
          style={{
            position: 'absolute',
            left: 12,
            bottom: 12,
            zIndex: 20,
            padding: '5px 10px',
            fontSize: 11,
            borderRadius: 8,
            border: '1px solid var(--cote)',
            background: 'var(--panel2)',
            color: 'var(--cote)',
          }}
        >
          ↔ Aligner le mur de départ
        </button>
      )}
    </div>
  );
}
