/** Length comparison tolerance, in mm. */
export const EPS = 0.5;

/** Block drag snap step, in mm. */
export const SNAP = 10;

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
 *   femelle     │                    │ mâle  ◄── TOUJOURS contre le mur de départ
 *   (rainure)   │                    │ (languette)
 *               └────────────────────┘
 *                 S · bord court · mâle (languette · donneur)
 *
 *   E (Est)   bord long  · mâle    · languette — TOUJOURS contre le mur de départ
 *   W (Ouest) bord long  · femelle · rainure   — mur opposé
 *   S (Sud)   bord court · mâle    · donneur   — bout « aval »  (high-u, sens de pose)
 *   N (Nord)  bord court · femelle · receveur  — bout « amont » (low-u, départ des longueurs)
 *
 * The genders above NEVER move relative to the board; only which physical wall
 * is E and which end is N depends on the départ wall and the lengths-start side
 * (`wCol` → `flipV`, `flipU`). The `PlankEditorPopover` schematic draws exactly this.
 *
 * Off-cut reuse (phase 2) keys off the SHORT ends only: an off-cut that keeps
 * its intact mâle end (S) is `CutType` `R`, one that keeps its femelle end (N)
 * is `L`, two raw ends `X` (see `types/engine`, `stock.ts`, `reuseResolver.ts`).
 */
export const PLANK_END = { downstream: 'L', upstream: 'R' } as const;

/** Compass letter of a plank edge, per the orientation above. */
export function plankCompass(kind: 'long' | 'court', gender: 'mâle' | 'femelle'): 'N' | 'S' | 'E' | 'W' {
  if (kind === 'long') return gender === 'mâle' ? 'E' : 'W';
  return gender === 'mâle' ? 'S' : 'N';
}

/**
 * Smallest amount worth trimming off a full plank, in mm. The engine never
 * picks a joint that would only shave less than this off a fresh plank (e.g.
 * cutting 5 cm straight to waste): it prefers a full plank or a real cut that
 * leaves a reusable off-cut. See `LayoutEngine.phases`.
 */
export const MIN_TRIM = 50;

/** Current machine-snapshot schema version. Bump on shape changes. */
export const SNAPSHOT_VERSION = 8;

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
