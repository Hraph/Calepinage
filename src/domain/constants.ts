import type { PlankFaces } from '../types/engine';

/** Length comparison tolerance, in mm. */
export const EPS = 0.5;

/** Block drag snap step, in mm. */
export const SNAP = 10;

/** Partition wall thickness crossed when adding a room behind a door, in mm. */
export const PASSAGE_WALL = 100;

/** Default depth of a room added behind a door, in mm. */
export const PASSAGE_DEPTH = 3000;

/**
 * DTU 51.2 floor for the "smallest end cut" warning, in mm.
 * Distinct from `EngineState.MIN` (user-configurable via the "minimum cut
 * length" input): this threshold stays fixed at 300 mm for the metré red flag.
 */
export const MIN_BOUT = 300;

/**
 * PLANK ORIENTATION — the single reference "engraved" on every board of the
 * calepinage. A plank cannot be flipped, so it is laid in ONE global
 * orientation; we name its four edges by a fixed compass rose (N/S/E/W) so the
 * convention never depends on the pose, the flips or the row. The languette
 * (mâle · donneur) sits on the two ADJACENT edges S+E, the rainure
 * (femelle · receveur) on the opposite two N+W:
 *
 *                 N · bord court · femelle (rainure · receveur)
 *               ┌────────────────────┐
 *   W           │                    │           E
 *   bord long · │        LAME        │ bord long ·
 *   femelle     │                    │ mâle  ◄── ALWAYS against the starting wall
 *   (rainure)   │                    │ (languette)
 *               └────────────────────┘
 *                 S · bord court · mâle (languette · donneur)
 *
 *   E (Est)   bord long  · mâle    · languette — ALWAYS against the starting wall
 *   W (Ouest) bord long  · femelle · rainure   — mur opposé
 *   S (Sud)   bord court · mâle    · donneur   — bout « aval »  (high-u, sens de pose)
 *   N (Nord)  bord court · femelle · receveur  — bout « amont » (low-u, start of the lengths)
 *
 * The genders above NEVER move relative to the board; only which physical wall
 * is E and which end is N is fixed by the starting wall (which forces both
 * `flipV` and `flipU`). The `PlankEditorPopover` schematic draws exactly this.
 *
 * Off-cut reuse (phase 2) keys off the SHORT ends only: an off-cut that keeps
 * its intact mâle end (S) is `CutType` `R`, one that keeps its femelle end (N)
 * is `L`, two raw ends `X` (see `types/engine`, `stock.ts`, `reuseResolver.ts`).
 */
export const PLANK_END = { downstream: 'L', upstream: 'R' } as const;

/** Compass letter of a plank edge, per the orientation above. */
export function plankCompass(kind: 'long' | 'short', gender: 'male' | 'female'): 'N' | 'S' | 'E' | 'W' {
  if (kind === 'long') return gender === 'male' ? 'E' : 'W';
  return gender === 'male' ? 'S' : 'N';
}

/**
 * Faces of a laid plank placed on the plan's SCREEN sides, so the schematic is
 * oriented exactly like the plan (no head-twisting). The compass/genders are
 * fixed on the board (E mâle & W femelle long edges, S mâle & N femelle short
 * ends). A piece's outer ends butt a wall → raw cuts (`first` at low-u/N, `last`
 * at high-u/S); interior ends keep their real joint.
 *
 * `makePx` maps (u,v) → plan: u is the length axis, v the width. When `uHoriz`
 * the length runs left↔right (short ends land left/right, long edges top/bottom);
 * otherwise the axes swap and the plank is vertical (short ends top/bottom, long
 * edges left/right). `flipU` mirrors the length axis, `flipV` the width. Frozen
 * once by the engine.
 */
export function layPlankFaces(
  first: boolean,
  last: boolean,
  flipU: boolean,
  flipV: boolean,
  uHoriz: boolean,
): PlankFaces {
  const N = { kind: 'short', compass: 'N', face: first ? 'cut' : 'female' } as const;
  const S = { kind: 'short', compass: 'S', face: last ? 'cut' : 'male' } as const;
  const E = { kind: 'long', compass: 'E', face: 'male' } as const;
  const W = { kind: 'long', compass: 'W', face: 'female' } as const;
  if (uHoriz) {
    // Length ← → : short ends left/right, long edges top/bottom.
    return { top: flipV ? W : E, bottom: flipV ? E : W, left: flipU ? S : N, right: flipU ? N : S };
  }
  // Length ↑↓ : short ends top/bottom, long edges left/right.
  return { top: flipU ? S : N, bottom: flipU ? N : S, left: flipV ? W : E, right: flipV ? E : W };
}

/**
 * Smallest amount worth trimming off a full plank, in mm. The engine never
 * picks a joint that would only shave less than this off a fresh plank (e.g.
 * cutting 5 cm straight to waste): it prefers a full plank or a real cut that
 * leaves a reusable off-cut. See `LayoutEngine.phases`.
 */
export const MIN_TRIM = 50;

/** Current machine-snapshot schema version. Bump on shape changes. */
export const SNAPSHOT_VERSION = 9;

// Cut-quality thresholds (parquet). A fragment breaching any of these is flagged
// red on the plan and counted by the optimizer. Tune here if norms differ.
/** A cut shorter than this along the board is a "small cut", in mm. */
export const SMALL_CUT_LEN = 100;
/** A row ripped narrower than this is a "narrow cut", in mm. */
export const NARROW_CUT_W = 50;
/** A fragment smaller than this area also counts as a "small cut", in mm². */
export const SMALL_CUT_AREA = 5000;

/**
 * Minimum shift of a plank's end edge between the row's two borders (mm) to saw
 * it as a bevel (angled/miter end) rather than a square end. Below this the slant
 * is within laying tolerance — a room a hair out of square must not bevel every
 * boundary plank; only a real angle (e.g. a diagonal wall) crosses the threshold.
 * See `LayoutEngine`'s bevel detection.
 */
export const BEVEL_MIN = 10;
