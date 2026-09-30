import { locksSatisfied, solveConstraints, violatedLocks } from '../../domain/geometry';
import { commit } from '../history';
import type { PlanState } from '../../types/plan';
import type { Driver } from '../../types/geometry';

type Vertices = PlanState['geometry']['vertices'];

/**
 * Solve a typed edit (wall length or angle) so the typed value ALWAYS wins: when
 * the other locks make it impossible (or the linkage doesn't converge), the
 * conflicting locks are released ONE AT A TIME — the worst-violated angle lock
 * first, then lengths — re-solving from the original pose each time, so as many
 * locks as possible survive. The edited lock itself (`keepId`) is never
 * released. Returns the solved vertices and how many locks were released, or
 * null when even a lock-free linkage can't realise the edit.
 */
export const solveEdit = (
  base: Vertices,
  driver: Driver,
  keepId: number,
): { vertices: Vertices; released: number } | null => {
  let cur = base;
  let released = 0;
  const worst = (m: Map<number, number>): number | null => {
    let id: number | null = null;
    for (const [k, e] of m) if (k !== keepId && (id == null || e > m.get(id)!)) id = k;
    return id;
  };
  for (let round = 0; round <= 2 * base.length; round++) {
    const { vertices } = solveConstraints(cur, [driver], { iterations: 64 });
    if (locksSatisfied(vertices)) return { vertices, released };
    const bad = violatedLocks(vertices);
    const a = worst(bad.angle);
    const l = a == null ? worst(bad.len) : null;
    if (a == null && l == null) break; // only the edited lock fails → nothing left to relax
    cur = cur.map((v) =>
      v.id === a ? { ...v, angleLock: null } : v.id === l ? { ...v, lenLock: null } : v,
    );
    released++;
  }
  return null;
};

/** Informational message after an edit released `n` conflicting locks. */
export const releasedNotice = (n: number): string | null =>
  n > 0 ? `Cote appliquée : ${n} verrou${n > 1 ? 's' : ''} en conflit relâché${n > 1 ? 's' : ''}.` : null;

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
