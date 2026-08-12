import { locksSatisfied } from '../../domain/geometry';
import { commit } from '../history';
import type { PlanState } from '../../types/plan';

/**
 * Release locks made stale by removing `removedIds`: a surviving vertex whose
 * next neighbour is removed had its edge extended (its `lenLock` no longer
 * matches), and one whose prev/next neighbour is removed had its corner geometry
 * changed (its `angleLock` no longer matches). Returns the survivors.
 */
export const releaseAdjacentLocks = (
  vertices: PlanState['geometry']['vertices'],
  removedIds: ReadonlySet<number>,
): PlanState['geometry']['vertices'] => {
  const n = vertices.length;
  return vertices
    .map((v, i) => {
      if (removedIds.has(v.id)) return v;
      const nextGone = removedIds.has(vertices[(i + 1) % n].id);
      const prevGone = removedIds.has(vertices[(i - 1 + n) % n].id);
      let nv = v;
      if (nextGone && v.lenLock != null) nv = { ...nv, lenLock: null };
      if ((nextGone || prevGone) && v.angleLock != null) nv = { ...nv, angleLock: null };
      return nv;
    })
    .filter((v) => !removedIds.has(v.id));
};

/** Commit a validated vertex set; reject (error or silent) if a lock is broken. */
export const commitVerts = (
  s: PlanState,
  vertices: PlanState['geometry']['vertices'],
  tag: string | undefined,
  reportError: boolean,
): Partial<PlanState> => {
  if (!locksSatisfied(vertices)) {
    return reportError ? { planError: 'Verrou actif : modification impossible.' } : {};
  }
  return {
    ...commit(s, { geometry: { ...s.geometry, vertices }, rowOv: {} }, tag),
    planError: null,
  };
};
