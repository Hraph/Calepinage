import { interiorAngle } from './angles';
import { signedArea } from './polygon';
import { PASSAGE_DEPTH, PASSAGE_WALL } from '../constants';
import type { Pt, StoredGeometry, Vertex } from '../../types/geometry';

/**
 * Extend the room outline through a door into an adjoining room, so both rooms
 * form ONE polygon and the rows (and their joint pattern) run continuously
 * through the doorway.
 *
 * The door's wall (a → b) is split at the door jambs S / E; the outline then
 * crosses the partition (`wall` thick) through the doorway and walks around a
 * rectangular room behind it, as wide as the host wall and `depth` deep:
 *
 *   a → S → S' → a' → A → B → b' → E' → E → b      (' = across the partition)
 *
 * New corners get their 90° / 270° angle locked so editing a length keeps the
 * room square. The door itself becomes the passage and is removed; other
 * openings and the starting wall are re-indexed. Returns null when the opening
 * is unknown.
 */
export function addRoomThroughOpening(
  g: StoredGeometry,
  openingId: number,
  depth = PASSAGE_DEPTH,
  wall = PASSAGE_WALL,
): StoredGeometry | null {
  const door = g.openings.find((o) => o.id === openingId);
  if (!door) return null;
  const vs = g.vertices;
  const n = vs.length;
  const i = door.wallIndex % n;
  const a = vs[i];
  const b = vs[(i + 1) % n];
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 1) return null;
  const ux = (b.x - a.x) / len;
  const uy = (b.y - a.y) / len;
  // Interior lies left of a→b on a positive-area polygon → outward is the right.
  const ccw = signedArea(vs) > 0;
  const nx = ccw ? uy : -uy;
  const ny = ccw ? -ux : ux;
  const s0 = Math.max(0, Math.min(door.offset, len - door.width));
  const s1 = s0 + door.width;
  const at = (t: number, d: number): Pt => ({
    x: Math.round(a.x + ux * t + nx * d),
    y: Math.round(a.y + uy * t + ny * d),
  });
  const pts = [
    at(s0, 0),
    at(s0, wall),
    at(0, wall),
    at(0, wall + depth),
    at(len, wall + depth),
    at(len, wall),
    at(s1, wall),
    at(s1, 0),
  ];
  // A door flush with a corner would duplicate that corner: drop repeated points.
  const same = (p: Pt, q: Pt): boolean => Math.abs(p.x - q.x) < 1 && Math.abs(p.y - q.y) < 1;
  const ins: Pt[] = [];
  for (const p of pts) if (!same(p, ins.length ? ins[ins.length - 1] : a)) ins.push(p);
  while (ins.length && same(ins[ins.length - 1], b)) ins.pop();
  const k = ins.length;

  let id = vs.reduce((m, v) => Math.max(m, v.id), 0);
  const added: Vertex[] = ins.map((p) => ({ id: ++id, x: p.x, y: p.y }));
  // The host wall is split → its length lock is stale.
  const host: Vertex = { ...a, lenLock: null };
  const vertices = [...vs.slice(0, i), host, ...added, ...vs.slice(i + 1)];
  // Lock the new corners' angles (collinear points left free).
  const m = vertices.length;
  const ccwNew = signedArea(vertices) > 0;
  const locked = vertices.map((v, j) => {
    if (j <= i || j > i + k) return v;
    const deg = Math.round(interiorAngle(vertices[(j - 1 + m) % m], v, vertices[(j + 1) % m], ccwNew) * 10) / 10;
    return Math.abs(deg - 180) < 0.5 ? v : { ...v, angleLock: deg };
  });

  // Walls after the host shift by k; openings on the host wall past the door
  // move to its last piece (E → b).
  const openings = g.openings.flatMap((o) => {
    if (o.id === door.id) return [];
    if (o.wallIndex % n > i) return [{ ...o, wallIndex: o.wallIndex + k }];
    if (o.wallIndex % n < i) return [o];
    if (o.offset + o.width <= s0) return [o];
    if (o.offset >= s1) return [{ ...o, wallIndex: i + k, offset: o.offset - s1 }];
    return []; // overlaps the passage
  });
  const sw = g.lay.startWall % n;
  const startWall = sw > i ? sw + k : sw;

  return { ...g, vertices: locked, openings, lay: { ...g.lay, startWall } };
}
