import type { Block } from '../../../types/engine';
import type { Opening, Pt } from '../../../types/geometry';
import type { Edit, Seg, Size } from '../../../types/planView';
import { EditOverlay } from './EditOverlay';
import { ZoomControls } from './ZoomControls';
import { DeleteHandleButton } from './DeleteHandleButton';
import { PassageButton } from './PassageButton';

/** HTML overlays layered on top of the Konva Stage (edit input, controls, delete handles). */
export function CanvasOverlays({
  edit,
  val,
  scale,
  pos,
  size,
  coarse,
  isStartWall,
  selObstacle,
  blocks,
  selOpening,
  openings,
  openingSeg,
  ccw,
  applyEdit,
  setVal,
  setEdit,
  makeWallHorizontal,
  zoom,
  setZoom,
  fit,
  removeBlock,
  setSelObstacle,
  removeOpening,
  setSelOpening,
  addRoomThroughOpening,
}: {
  edit: Edit | null;
  val: string;
  scale: number;
  pos: Pt;
  size: Size;
  coarse: boolean;
  isStartWall: boolean;
  selObstacle: number | null;
  blocks: Block[];
  selOpening: number | null;
  openings: Opening[];
  openingSeg: (o: Opening) => Seg;
  ccw: boolean;
  applyEdit: () => void;
  setVal: (v: string) => void;
  setEdit: (e: Edit | null) => void;
  makeWallHorizontal: (ref: number) => void;
  zoom: (f: number) => void;
  setZoom: (ns: number) => void;
  fit: (sz: Size) => void;
  removeBlock: (id: number) => void;
  setSelObstacle: (id: number | null) => void;
  removeOpening: (id: number) => void;
  setSelOpening: (id: number | null) => void;
  addRoomThroughOpening: (id: number) => void;
}): JSX.Element {
  const obstacle = selObstacle != null ? blocks.find((b) => b.id === selObstacle) : undefined;
  const opening = selOpening != null ? openings.find((o) => o.id === selOpening) : undefined;

  return (
    <>
      {edit && (
        <EditOverlay
          edit={edit}
          val={val}
          scale={scale}
          pos={pos}
          isStartWall={isStartWall}
          applyEdit={applyEdit}
          setVal={setVal}
          setEdit={setEdit}
          makeWallHorizontal={makeWallHorizontal}
        />
      )}

      <ZoomControls coarse={coarse} size={size} scale={scale} zoom={zoom} setZoom={setZoom} fit={fit} />

      {obstacle && (
        <DeleteHandleButton
          x={(obstacle.x + obstacle.w) * scale + pos.x}
          y={obstacle.y * scale + pos.y}
          coarse={coarse}
          title="Supprimer l'obstacle"
          onDelete={() => {
            removeBlock(obstacle.id);
            setSelObstacle(null);
          }}
        />
      )}

      {opening &&
        (() => {
          const g = openingSeg(opening);
          // Offset the button off the wall, on the opposite side from the label.
          const nx = -g.uy * (ccw ? 1 : -1);
          const ny = g.ux * (ccw ? 1 : -1);
          const x = (g.mx - nx * 18) * scale + pos.x;
          const y = (g.my - ny * 18) * scale + pos.y;
          // The "+ pièce" pill sits beside the delete button, along the wall.
          const gapPx = coarse ? 68 : 54;
          return (
            <>
              <DeleteHandleButton
                x={x}
                y={y}
                coarse={coarse}
                title={opening.kind === 'door' ? 'Supprimer la porte' : 'Supprimer la fenêtre'}
                onDelete={() => {
                  removeOpening(opening.id);
                  setSelOpening(null);
                }}
              />
              {opening.kind === 'door' && (
                <PassageButton
                  x={x + g.ux * gapPx}
                  y={y + g.uy * gapPx}
                  coarse={coarse}
                  onAdd={() => addRoomThroughOpening(opening.id)}
                />
              )}
            </>
          );
        })()}
    </>
  );
}
