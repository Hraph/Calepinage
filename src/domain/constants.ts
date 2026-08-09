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
 * Physical plank shape — fixed by the product, the reference for the whole
 * calepinage. Each plank has a femelle (rainure) *receveur* edge on two adjacent
 * sides and a mâle (languette) *donneur* edge on the other two; it cannot be
 * flipped, so the end-joint sense is a single global convention (there is NO
 * per-tronçon / per-row direction to choose). Laying from the départ (low-u):
 *
 *   long edges  : femelle receveur on top,        mâle donneur on bottom
 *   short ends  : mâle donneur    upstream / low-u  / "left"  → CutType `R`
 *                 femelle receveur downstream / high-u / "right" → CutType `L`
 *
 * (donneur = plugs into the PREVIOUS plank, toward the départ; receveur =
 * receives the NEXT plank.) So a row's first piece keeps a femelle joint (`L`)
 * downstream, its last piece a mâle joint (`R`) upstream; wall ends are raw cuts.
 * A mâle off-cut is reused to FINISH a row (or a single piece), a femelle to
 * START one — not two directions. Enforced in `services/layout/reuseResolver.ts`.
 *
 * Manufacturer guideline: lay the mâle *donneur* long edge (bottom) against the
 * départ wall — a row-stacking guideline ("premier rang contre le mur" / wRow),
 * independent of the end-joint reuse convention above.
 */
export const PLANK_END = { downstream: 'L', upstream: 'R' } as const;

/**
 * Smallest amount worth trimming off a full plank, in mm. The engine never
 * picks a joint that would only shave less than this off a fresh plank (e.g.
 * cutting 5 cm straight to waste): it prefers a full plank or a real cut that
 * leaves a reusable off-cut. See `LayoutEngine.phases`.
 */
export const MIN_TRIM = 50;

/** Current machine-snapshot schema version. Bump on shape changes. */
export const SNAPSHOT_VERSION = 5;

// Cut-quality thresholds (parquet). A fragment breaching any of these is flagged
// red on the plan and counted by the optimizer. Tune here if norms differ.
/** A cut shorter than this along the board is a "small cut", in mm. */
export const SMALL_CUT_LEN = 100;
/** A row ripped narrower than this is a "narrow cut", in mm. */
export const NARROW_CUT_W = 50;
/** A fragment smaller than this area also counts as a "small cut", in mm². */
export const SMALL_CUT_AREA = 5000;
