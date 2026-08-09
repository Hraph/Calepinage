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
 * Smallest amount worth trimming off a full plank, in mm. The engine never
 * picks a joint that would only shave less than this off a fresh plank (e.g.
 * cutting 5 cm straight to waste): it prefers a full plank or a real cut that
 * leaves a reusable off-cut. See `LayoutEngine.phases`.
 */
export const MIN_TRIM = 50;

/** Current machine-snapshot schema version. Bump on shape changes. */
export const SNAPSHOT_VERSION = 4;

// Cut-quality thresholds (parquet). A fragment breaching any of these is flagged
// red on the plan and counted by the optimizer. Tune here if norms differ.
/** A cut shorter than this along the board is a "small cut", in mm. */
export const SMALL_CUT_LEN = 100;
/** A row ripped narrower than this is a "narrow cut", in mm. */
export const NARROW_CUT_W = 50;
/** A fragment smaller than this area also counts as a "small cut", in mm². */
export const SMALL_CUT_AREA = 5000;
