import { rectPolygon } from './geometry';
import type { EngineState } from '../types/engine';
import type { PlanForm } from '../types/form';

/**
 * Derive the pure engine input from the typed form — port of the original
 * `state()`, reading `form` instead of the DOM. Pure and testable.
 *
 * The room floor polygon is passed to the engine as `polyLay` (laying frame). A
 * rectangular room reduces to `[0,0]→[U,0]→[U,V]→[0,V]`, so the engine carves
 * exactly `[[0, U]]` per row — identical to the historical rectangular path.
 * Free-form polygons feed a real `polyLay` in a later phase.
 */
export function toEngineState(form: PlanForm): EngineState {
  const L = form.lameL;
  const W = form.lameW;
  const { lar, pro, jeu, baie, sens } = form;
  const uHoriz = sens === 'perp' ? baie === 'E' || baie === 'W' : !(baie === 'E' || baie === 'W');
  const U = (uHoriz ? lar : pro) - 2 * jeu;
  const V = (uHoriz ? pro : lar) - 2 * jeu;
  return {
    L,
    W,
    lar,
    pro,
    jeu,
    baie,
    sens,
    uHoriz,
    mode: form.mode,
    MIN: Math.max(80, form.minL || 300),
    flipV: form.wRow === '1',
    flipU: form.wCol === '1',
    step: Math.round(L * form.dec),
    amorce: form.amo,
    sym: form.sym,
    skew: form.skew || 0,
    U,
    V,
    polyLay: rectPolygon(U, V),
  };
}
