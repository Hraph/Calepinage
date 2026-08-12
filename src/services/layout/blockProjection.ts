import type { Block } from '../../types/engine';
import type { ProjectedBlock } from '../../types/layout';

/**
 * Projects room blocks into the (u, v) laying frame — normalised by the polygon
 * origin so they line up with `polyLay` (which starts at the bbox min).
 *
 * Pure: each block's room coordinates are shifted by the origin, rotated when
 * the u-axis is horizontal, offset by the gap and optionally flipped along u/v.
 */
export function projectBlocks(
  blocks: Block[],
  U: number,
  V: number,
  gap: number,
  originX: number,
  originY: number,
  uHoriz: boolean,
  flipU: boolean,
  flipV: boolean,
): ProjectedBlock[] {
  return blocks.map((b) => {
    const bx = b.x - originX;
    const by = b.y - originY;
    const ax = (uHoriz ? bx : by) - gap;
    const av = (uHoriz ? by : bx) - gap;
    const lu = uHoriz ? b.w : b.h;
    const lv = uHoriz ? b.h : b.w;
    const u0 = flipU ? U - (ax + lu) : ax;
    const v0 = flipV ? V - (av + lv) : av;
    return { u0, u1: u0 + lu, v0, v1: v0 + lv };
  });
}
