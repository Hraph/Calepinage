import type { RowOverrides } from '../types/engine';

/** Keep only the overrides whose row is locked (pinned) — drop the rest. */
export function keepLocked(rowOv: RowOverrides, locked: Record<string, boolean>): RowOverrides {
  const out: RowOverrides = {};
  for (const key of Object.keys(rowOv)) if (locked[key]) out[key] = rowOv[key];
  return out;
}
