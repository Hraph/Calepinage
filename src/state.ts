import { $ } from './dom';
import type { Baie, EngineState, Mode, Sens } from './engine/types';

/** Read the DOM inputs into a plain `EngineState` for the pure engine. */
export function state(): EngineState {
  const L = +$('lameL').value;
  const W = +$('lameW').value;
  const lar = +$('lar').value;
  const pro = +$('pro').value;
  const jeu = +$('jeu').value;
  const baie = $('baie').value as Baie;
  const sens = $('sens').value as Sens;
  const uHoriz = sens === 'perp' ? baie === 'E' || baie === 'W' : !(baie === 'E' || baie === 'W');
  return {
    L,
    W,
    lar,
    pro,
    jeu,
    baie,
    sens,
    uHoriz,
    mode: $('mode').value as Mode,
    MIN: Math.max(80, +$('minL').value || 300),
    flipV: $('wRow').value === '1',
    flipU: $('wCol').value === '1',
    step: Math.round(L * +$('dec').value),
    amorce: +$('amo').value,
    sym: $('sym').checked,
    skew: +$('skew').value || 0,
    U: (uHoriz ? lar : pro) - 2 * jeu,
    V: (uHoriz ? pro : lar) - 2 * jeu,
  };
}
