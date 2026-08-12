import type { LayFrame } from './LayFrame';
import type { Opening } from './Opening';
import type { Vertex } from './Vertex';

/**
 * The room shape edited in "mode plan" and persisted alongside the form: the
 * polygon vertices, wall openings and the laying frame. Obstacles stay in the
 * store's `blocks` and the perimeter gap in the form, so this is `RoomGeometry`
 * minus those two.
 */
export interface StoredGeometry {
  vertices: Vertex[];
  openings: Opening[];
  lay: LayFrame;
}
