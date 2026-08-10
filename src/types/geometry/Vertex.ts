/** A polygon corner of the room, in the room frame (mm). */
export interface Vertex {
  /** Stable internal id. */
  id: number;
  /** Position (mm). */
  x: number;
  y: number;
  /**
   * Locked interior angle in degrees (e.g. 90), kept while adjacent vertices are
   * dragged. `null`/absent = free corner.
   */
  angleLock?: number | null;
  /**
   * Locked length (mm) of the wall that starts at this vertex (edge
   * vertices[i] → vertices[i+1]), kept while adjacent vertices are dragged.
   * `null`/absent = free wall.
   */
  lenLock?: number | null;
}
