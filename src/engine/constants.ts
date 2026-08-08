/** Length comparison tolerance, in mm. */
export const EPS = 0.5;

/** Block drag snap step, in mm. */
export const SNAP = 10;

/**
 * DTU 51.2 floor for the "smallest end cut" warning, in mm.
 * Distinct from `EngineState.MIN` (user-configurable via the "minimum cut
 * length" input): this threshold stays fixed at 300 mm for the metré red flag,
 * matching the original behaviour.
 */
export const MIN_BOUT = 300;
