import type { Vertex } from './geometry';

/** Free-form room shape fed to `toEngineState` (when editing a polygon). */
export interface GeometryInput {
  vertices: Vertex[];
  /** Laying frame — only the starting wall and its starting corner are used here. */
  lay?: { startWall: number; startFromEnd?: boolean };
}
