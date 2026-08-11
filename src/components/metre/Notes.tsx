import { EPS, MIN_BOUT } from '../../domain/constants';
import { fmtLen } from '../../utils/units';
import { usePlanStore } from '../../store/usePlanStore';
import type { LayoutResult } from '../../types/engine';

/**
 * Explanatory notes below the métré. Paragraphs carry inline markup (`<b>`,
 * `<i>`, `<sup>`) with only number-formatted interpolations, so they are
 * rendered via `dangerouslySetInnerHTML`.
 */
export function Notes({ d }: { d: LayoutResult }): JSX.Element {
  const dec = usePlanStore((s) => s.form.dec);
  const unit = usePlanStore((s) => s.form.unit);
  const gapMin = 2 * d.W;
  const boutKO = d.minBout < MIN_BOUT - EPS;
  const gapKO = d.minGap < gapMin - EPS;
  const cst = d.mode === 'const';

  const n: string[] = [];
  n.push(
    `Fais glisser les blocs sur le plan, poignée bleue pour redimensionner. Un placard ne raccourcit un rang que s'il le traverse sur toute sa largeur ; s'il n'en mord qu'une partie, la lame est entaillée et compte pour une lame entière.`,
  );
  if (boutKO) n.push(`<b>Coupe de bout de ${fmtLen(d.minBout, unit)}</b> — sous 300 mm, hors tolérance DTU 51.2.`);
  if (gapKO)
    n.push(
      `<b>Décalage de ${fmtLen(d.minGap, unit)} entre deux joints voisins</b> — la règle est 2 × la largeur de lame, soit ${fmtLen(gapMin, unit)}. Passe en bouts équilibrés, ou allonge la pièce.`,
    );
  if (d.forced)
    n.push(
      `<b>${d.forced} coupe${d.forced > 1 ? 's' : ''} imposée${d.forced > 1 ? 's' : ''}</b> : une bande de moins de 300 mm subsiste entre un mur et un placard. Ce n'est pas le calepinage, c'est la géométrie — décale le placard de quelques centimètres ou prolonge-le jusqu'au mur.`,
    );
  if (cst && dec === 0.5)
    n.push(
      `Coupe de pierre : avec ${Math.ceil(d.U / d.L)} lames en longueur, les joints s'alignent un rang sur deux — effet damier.`,
    );
  n.push(
    d.sens === 'perp'
      ? `Lames ⊥ à la baie : la lumière file dans le sens des fibres, les joints de bout s'effacent.`
      : `Lames ∥ à la baie : la lumière rase les joints de bout et les souligne.`,
  );
  if (Math.abs(d.skew || 0) >= 1)
    n.push(
      `Le mur opposé au mur de départ est désaffleuré de ${fmtLen(Math.abs(d.skew), unit)} : les rangs couvrent toute la profondeur nominale et c'est le contour qui rogne les lames du côté en biais — elles sont coupées en diagonale, plus courtes vers le mur. Le dernier rang se trace au sol, pas au mètre.`,
    );
  n.push(
    `Barre verticale sur chaque rang = premier joint du tronçon. Le pas de réglage s'applique au glissement ; maintiens <b>Maj</b> pour descendre au millimètre. Fais-la glisser pour rallonger ou raccourcir la première pièce du rang : la trame entière suit, et la pièce d'arrivée compense. La barre passe en orange quand le rang est ajusté à la main, et le rang est marqué ✋ dans la liste.`,
  );
  n.push(
    `Réemploi (↻) : une chute ne garde son usinage que sur UN bout. Celle du bout de rang garde son côté « aval » — elle ne peut donc que <i>démarrer</i> un rang, contre un mur ou un placard. Une chute recoupée une 2<sup>e</sup> fois perd ses deux bouts et ne sert plus qu'à une bande isolée entre deux obstacles.`,
  );
  n.push(
    `Les pièces intermédiaires d'un rang sont toujours à ${fmtLen(d.L, unit)} pile : impossible de raccourcir une lame sans détruire un de ses deux emboîtements.`,
  );
  n.push(`Comptage : ajoute 5 % de casse.`);

  return (
    <>
      {n.map((t, i) => (
        <p key={i} dangerouslySetInnerHTML={{ __html: t }} />
      ))}
    </>
  );
}
