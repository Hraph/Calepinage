import {
  addRoomThroughOpening,
  constrainDrag,
  interiorAngle,
  locksSatisfied,
  signedArea,
  solveConstraints,
} from '../../domain/geometry';
import { DEFAULT_GEOMETRY } from '../../domain/form';
import { commit } from '../history';
import type { PlanState, StoreSet, StoreGet } from '../../types/plan';
import { commitVerts, releaseAdjacentLocks } from './geometryActions';

export const geometrySlice = (set: StoreSet, _get: StoreGet) => ({
  geometry: DEFAULT_GEOMETRY,
  planError: null as string | null,
  selectedVertices: [] as number[],
  multi: false,

  moveVertex: (id: number, x: number, y: number) =>
    set((s) => {
      const vs = s.geometry.vertices;
      let vertices: typeof vs;
      if (vs.some((v) => v.angleLock != null || v.lenLock != null)) {
        // Locks present: solve the whole linkage. The dragged vertex is pinned;
        // free corners flex to keep every lock. Always accept a drag frame, but
        // never persist one that broke a lock (keep the last valid pose instead).
        const r = solveConstraints(vs, [{ kind: 'pin', id, x, y }], { iterations: 16 });
        if (!r.ok && !locksSatisfied(r.vertices)) return {};
        vertices = r.vertices;
      } else {
        // No-lock fast path: only the dragged vertex moves (pixel-identical).
        const p = constrainDrag(vs, id, x, y);
        vertices = vs.map((v) => (v.id === id ? { ...v, x: p.x, y: p.y } : v));
      }
      return {
        ...commit(s, { geometry: { ...s.geometry, vertices }, rowOv: {} }, `vertex:${id}`),
        planError: null,
      };
    }),

  insertVertex: (wallIndex: number, x: number, y: number) =>
    set((s) => {
      const vs = s.geometry.vertices;
      const id = vs.reduce((m, v) => Math.max(m, v.id), 0) + 1;
      // Splitting a length-locked wall makes its lock stale (it now spans only the
      // first sub-edge) → release it so the solver doesn't enforce a wrong length.
      const split = wallIndex % vs.length;
      const base = vs.map((v, i) => (i === split && v.lenLock != null ? { ...v, lenLock: null } : v));
      const vertices = [...base.slice(0, wallIndex + 1), { id, x, y }, ...base.slice(wallIndex + 1)];
      return commit(s, { geometry: { ...s.geometry, vertices }, rowOv: {} });
    }),

  removeVertex: (id: number) =>
    set((s) => {
      if (s.geometry.vertices.length <= 3) return {};
      const vertices = releaseAdjacentLocks(s.geometry.vertices, new Set([id]));
      return commit(s, { geometry: { ...s.geometry, vertices }, rowOv: {} });
    }),

  setStartWall: (wallIndex: number, fromEnd = false) =>
    set((s) =>
      commit(s, {
        geometry: { ...s.geometry, lay: { ...s.geometry.lay, startWall: wallIndex, startFromEnd: fromEnd } },
        rowOv: {},
      }),
    ),

  // Openings are visual only → they never reset the trame (`rowOv`).
  addOpening: (kind: Parameters<PlanState['addOpening']>[0], wallIndex: number, offset: number, width: number) =>
    set((s) => {
      const id = s.geometry.openings.reduce((m, o) => Math.max(m, o.id), 0) + 1;
      return commit(s, {
        geometry: { ...s.geometry, openings: [...s.geometry.openings, { id, kind, wallIndex, offset, width }] },
      });
    }),
  updateOpening: (id: number, patch: Parameters<PlanState['updateOpening']>[1]) =>
    set((s) =>
      commit(
        s,
        { geometry: { ...s.geometry, openings: s.geometry.openings.map((o) => (o.id === id ? { ...o, ...patch } : o)) } },
        `opening:${id}`,
      ),
    ),
  removeOpening: (id: number) =>
    set((s) =>
      commit(s, { geometry: { ...s.geometry, openings: s.geometry.openings.filter((o) => o.id !== id) } }),
    ),
  // A new outline invalidates wall indices → openings go, the start wall resets.
  setOutline: (vertices: Parameters<PlanState['setOutline']>[0]) =>
    set((s) => {
      if (vertices.length < 3) return {};
      const geometry = { vertices, openings: [], lay: { ...s.geometry.lay, startWall: 0, startFromEnd: false } };
      return {
        ...commit(s, { geometry, rowOv: {} }),
        selectedVertices: [],
        selOpening: null,
        planError: null,
      };
    }),

  // Reshapes the polygon → resets the trame like any geometry edit.
  addRoomThroughOpening: (id: number) =>
    set((s) => {
      const geometry = addRoomThroughOpening(s.geometry, id);
      if (!geometry) return {};
      return { ...commit(s, { geometry, rowOv: {} }), selOpening: null, planError: null };
    }),

  setWallLength: (wallIndex: number, len: number) =>
    set((s) => {
      const vs = s.geometry.vertices;
      const idx = wallIndex % vs.length;
      const fromId = vs[idx].id;
      // Editing a wall's own locked length updates the lock in place (no need to
      // unlock → change → relock); the other locks still constrain the linkage.
      const base = vs.map((v, i) => (i === idx && v.lenLock != null ? { ...v, lenLock: len } : v));
      // Anchor the wall's start and drive its length; the linkage flexes the free
      // corners to keep the other locks. Over-constrained → commitVerts rejects.
      const { vertices } = solveConstraints(base, [{ kind: 'length', fromId, len }], { iterations: 64 });
      return commitVerts(s, vertices, `wall:${wallIndex}`, true);
    }),

  makeWallHorizontal: (wallIndex: number) =>
    set((s) => {
      const vs = s.geometry.vertices;
      const nn = vs.length;
      const a = vs[wallIndex % nn];
      const b = vs[(wallIndex + 1) % nn];
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      // Smallest rotation that lays the wall's line flat (either direction).
      let rot = Math.atan2(Math.sin(-ang), Math.cos(-ang));
      if (rot > Math.PI / 2) rot -= Math.PI;
      else if (rot < -Math.PI / 2) rot += Math.PI;
      if (Math.abs(rot) < 1e-9) return {}; // already horizontal
      const cos = Math.cos(rot);
      const sin = Math.sin(rot);
      // Rigid rotation about the wall's start → every length and angle (and lock)
      // is preserved; only the room's orientation changes.
      const rotate = (px: number, py: number): { x: number; y: number } => {
        const dx = px - a.x;
        const dy = py - a.y;
        return { x: a.x + dx * cos - dy * sin, y: a.y + dx * sin + dy * cos };
      };
      const vertices = vs.map((v) => {
        const p = rotate(v.x, v.y);
        return { ...v, x: Math.round(p.x), y: Math.round(p.y) };
      });
      // Obstacles ride along with the room: rotate each block's centre about the
      // same anchor and keep it axis-aligned (w/h unchanged).
      const blocks = s.blocks.map((bl) => {
        const c = rotate(bl.x + bl.w / 2, bl.y + bl.h / 2);
        return { ...bl, x: Math.round(c.x - bl.w / 2), y: Math.round(c.y - bl.h / 2) };
      });
      return commit(s, { geometry: { ...s.geometry, vertices }, blocks, rowOv: {} }, `horiz:${wallIndex}`);
    }),

  setVertexAngle: (id: number, deg: number) =>
    set((s) => {
      const vs = s.geometry.vertices;
      if (vs.findIndex((v) => v.id === id) < 0) return {};
      // Lock the value, then let the solver swing the arms (and flex the free
      // corners) to realise it while keeping every other lock.
      const locked = vs.map((v) => (v.id === id ? { ...v, angleLock: deg } : v));
      const { vertices } = solveConstraints(locked, [{ kind: 'angle', id, deg }], { iterations: 64 });
      return commitVerts(s, vertices, `angle:${id}`, true);
    }),

  toggleAngleLock: (id: number) =>
    set((s) => {
      const vs = s.geometry.vertices;
      const idx = vs.findIndex((v) => v.id === id);
      if (idx < 0) return {};
      const nn = vs.length;
      const ccw = signedArea(vs) > 0;
      const angleLock =
        vs[idx].angleLock != null
          ? null
          : Math.round(interiorAngle(vs[(idx - 1 + nn) % nn], vs[idx], vs[(idx + 1) % nn], ccw) * 10) / 10;
      const vertices = vs.map((v) => (v.id === id ? { ...v, angleLock } : v));
      return { ...commit(s, { geometry: { ...s.geometry, vertices } }), planError: null };
    }),

  toggleWallLock: (wallIndex: number) =>
    set((s) => {
      const vs = s.geometry.vertices;
      const nn = vs.length;
      const aIdx = wallIndex % nn;
      const a = vs[aIdx];
      const b = vs[(wallIndex + 1) % nn];
      const lenLock = a.lenLock != null ? null : Math.round(Math.hypot(b.x - a.x, b.y - a.y));
      const vertices = vs.map((v, i) => (i === aIdx ? { ...v, lenLock } : v));
      return { ...commit(s, { geometry: { ...s.geometry, vertices } }), planError: null };
    }),

  // ── Multi-point selection ──────────────────────────────────────────────────
  toggleMulti: () =>
    set((s) =>
      s.multi
        ? { multi: false, selectedVertices: [] }
        : { multi: true, tool: 'select', selectedVertices: [] },
    ),

  toggleVertexSelection: (id: number) =>
    set((s) => ({
      selectedVertices: s.selectedVertices.includes(id)
        ? s.selectedVertices.filter((x) => x !== id)
        : [...s.selectedVertices, id],
    })),

  selectVertex: (id: number) => set({ selectedVertices: [id] }),

  clearSelection: () => set({ selectedVertices: [] }),

  deleteSelected: () =>
    set((s) => {
      if (!s.selectedVertices.length) return {};
      const keep = releaseAdjacentLocks(s.geometry.vertices, new Set(s.selectedVertices));
      if (keep.length < 3) return {};
      return {
        ...commit(s, { geometry: { ...s.geometry, vertices: keep }, rowOv: {} }),
        selectedVertices: [],
      };
    }),

  moveSelectedBy: (dx: number, dy: number) =>
    set((s) => {
      const sel = s.selectedVertices;
      const vs = s.geometry.vertices;
      const all = sel.length === 0;
      const hasLocks = vs.some((v) => v.angleLock != null || v.lenLock != null);
      // Whole-polygon move (rigid — locks trivially preserved) or a lock-free
      // subset → plain translation. A subset that breaks a lock is silent-rejected.
      if (all || !hasLocks) {
        const vertices = vs.map((v) =>
          all || sel.includes(v.id) ? { ...v, x: Math.round(v.x + dx), y: Math.round(v.y + dy) } : v,
        );
        return commitVerts(s, vertices, 'group', false);
      }
      // Locked subset: pin the selected vertices at their translated positions and
      // let the free corners flex to keep every lock (same linkage as moveVertex).
      const drivers = sel
        .map((id) => vs.find((v) => v.id === id))
        .filter((v): v is (typeof vs)[number] => v != null)
        .map((v) => ({ kind: 'pin' as const, id: v.id, x: Math.round(v.x + dx), y: Math.round(v.y + dy) }));
      const { vertices, ok } = solveConstraints(vs, drivers, { iterations: 16 });
      if (!ok && !locksSatisfied(vertices)) return {};
      return { ...commit(s, { geometry: { ...s.geometry, vertices }, rowOv: {} }, 'group'), planError: null };
    }),
});
