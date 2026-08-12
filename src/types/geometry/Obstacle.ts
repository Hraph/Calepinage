import type { Block } from '../engine';

/**
 * An obstacle: a rectangular no-placement zone in the room (mm, room frame).
 * Structurally identical to the historical `Block` (placard/setback), so the
 * layout engine's carve code consumes it unchanged.
 */
export type Obstacle = Block;
