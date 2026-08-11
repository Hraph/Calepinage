import type { LayFrame } from './LayFrame';
import type { Opening } from './Opening';
import type { Pillar } from './Pillar';
import type { Vertex } from './Vertex';

/**
 * The free-form room: an ordered polygon (the floor / interior wall face), plus
 * openings, pillars, the laying frame and the perimeter expansion gap. This is
 * the geometric source of truth that drives the calepinage.
 */
export interface RoomGeometry {
  /** Ordered polygon vertices (>= 3). */
  vertices: Vertex[];
  openings: Opening[];
  pillars: Pillar[];
  lay: LayFrame;
  /** Perimeter expansion gap (mm), inset from the walls. */
  gap: number;
}
