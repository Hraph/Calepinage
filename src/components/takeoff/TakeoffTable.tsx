import type { ReactNode } from 'react';
import { EPS, MIN_BOUT } from '../../domain/constants';
import { fmtLen } from '../../utils/units';
import { usePlanStore } from '../../store/usePlanStore';
import { Row } from './takeoff.styles';
import type { LayoutResult } from '../../types/engine';

/** The "Métré" summary table. */
export function TakeoffTable({ d }: { d: LayoutResult }): JSX.Element {
  const unit = usePlanStore((s) => s.form.unit);
  const full = d.widths.filter((w) => Math.abs(w - d.W) < EPS).length;
  const ripped = d.widths.length - full;
  const gapMin = 2 * d.W;
  const edgeKO = d.edge < d.W / 2;
  const endKO = d.minBout < MIN_BOUT - EPS;
  const gapKO = d.minGap < gapMin - EPS;
  const reusable = d.stock.filter((o) => o.type !== 'X').length;
  const unused = d.cuts.filter((o) => o.usedBy === null);
  const unusedLin = unused.reduce((a, o) => a + o.len, 0);
  const S = d.rows.reduce((a, r) => a + r.w, 0);
  const controlTot = S + 2 * d.gap;
  const controlRef = d.uHoriz ? d.roomD : d.roomW;
  const controlOk = Math.abs(controlTot - controlRef) < 1;

  const rows: Array<[string, ReactNode]> = [
    ['Rangs', `${d.widths.length} — ${full} plein${full > 1 ? 's' : ''} + ${ripped} refendu${ripped > 1 ? 's' : ''}`],
    ['Largeur des rangs refendus', <span className={edgeKO ? 'flag' : undefined}>{fmtLen(d.edge, unit)}</span>],
    ['Longueur de pose max', fmtLen(d.U, unit)],
    [
      'Contrôle Σ rangs',
      <>
        <span className={controlOk ? 'ok' : 'flag'}>
          {fmtLen(S, unit, { suffix: false })} + {fmtLen(2 * d.gap, unit, { suffix: false })} ={' '}
          {fmtLen(controlTot, unit)}
        </span>
        <br />
        <span style={{ fontSize: 11, color: 'var(--dim)' }}>
          rangs + jeu — relevé {fmtLen(controlRef, unit)}
        </span>
      </>,
    ],
    ['Plus petite coupe de bout', <span className={endKO ? 'flag' : 'ok'}>{fmtLen(d.minBout, unit)}</span>],
    [
      `Décalage mini entre joints voisins (≥ ${fmtLen(gapMin, unit)})`,
      <span className={gapKO ? 'flag' : 'ok'}>{fmtLen(d.minGap, unit)}</span>,
    ],
    ['Bandes forcées (< mini)', <span className={d.forced ? 'flag' : undefined}>{d.forced}</span>],
    ["Lames entaillées autour d'un obstacle", `${d.notched}`],
    [`Lames ${fmtLen(d.L, unit, { suffix: false })} × ${fmtLen(d.W, unit)} à acheter`, `${d.planks}`],
    ['Coupes prises dans une chute', `${d.reused}`],
    [
      'Chutes restantes en fin de pose',
      `${d.stock.length} — dont ${reusable} encore emboîtable${reusable > 1 ? 's' : ''}`,
    ],
    ['Chutes trop courtes (perdues)', `${(d.lost / 1000).toFixed(2)} m linéaires`],
    [
      'Chutes jamais réutilisées',
      <span className={unused.length ? 'flag' : 'ok'}>
        {unused.length} · {(unusedLin / 1000).toFixed(2)} m lin.
      </span>,
    ],
    ['Surface posée', `${d.posed.toFixed(2)} m²`],
    ['Perte de refente + chutes courtes', `${(d.ripLoss + (d.lost * d.W) / 1e6).toFixed(2)} m²`],
  ];

  return (
    <>
      {rows.map(([k, v], i) => (
        <Row key={i}>
          <span>{k}</span>
          <span>{v}</span>
        </Row>
      ))}
    </>
  );
}
