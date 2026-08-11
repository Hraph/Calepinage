import type { ReactNode } from 'react';
import { EPS, MIN_BOUT } from '../../domain/constants';
import { fmtLen } from '../../utils/units';
import { usePlanStore } from '../../store/usePlanStore';
import type { LayoutResult } from '../../types/engine';

/** The "Métré" summary table. */
export function MetreTable({ d }: { d: LayoutResult }): JSX.Element {
  const unit = usePlanStore((s) => s.form.unit);
  const pleins = d.widths.filter((w) => Math.abs(w - d.W) < EPS).length;
  const coupes = d.widths.length - pleins;
  const gapMin = 2 * d.W;
  const rangKO = d.edge < d.W / 2;
  const boutKO = d.minBout < MIN_BOUT - EPS;
  const gapKO = d.minGap < gapMin - EPS;
  const emboitables = d.stock.filter((o) => o.type !== 'X').length;
  const jamais = d.cuts.filter((o) => o.usedBy === null);
  const jamaisLin = jamais.reduce((a, o) => a + o.len, 0);
  const lastW = d.rows[d.rows.length - 1].w;
  const SK = Math.abs(d.skew || 0);
  const S = d.rows.reduce((a, r) => a + r.w, 0);
  const controlTot = S + 2 * d.jeu + SK;
  const controlRef = d.uHoriz ? d.pro : d.lar;
  const controlOk = Math.abs(controlTot - controlRef) < 1;

  const rows: Array<[string, ReactNode]> = [
    ['Rangs', `${d.widths.length} — ${pleins} plein${pleins > 1 ? 's' : ''} + ${coupes} refendu${coupes > 1 ? 's' : ''}`],
    ['Largeur des rangs refendus', <span className={rangKO ? 'flag' : undefined}>{fmtLen(d.edge, unit)}</span>],
    [
      'Rang de rive côté mur désaffleuré',
      SK < 1 ? (
        '—'
      ) : (
        <>
          <span className="flag">
            {fmtLen(lastW, unit, { suffix: false })} → {fmtLen(lastW + SK, unit)}
          </span>{' '}
          à scriber
        </>
      ),
    ],
    ['Longueur de pose max', fmtLen(d.U, unit)],
    [
      'Contrôle Σ rangs',
      <>
        <span className={controlOk ? 'ok' : 'flag'}>
          {fmtLen(S, unit, { suffix: false })} + {fmtLen(2 * d.jeu, unit, { suffix: false })} +{' '}
          {fmtLen(SK, unit, { suffix: false })} = {fmtLen(controlTot, unit)}
        </span>
        <br />
        <span style={{ fontSize: 11, color: 'var(--dim)' }}>
          rangs + jeu + hors d'aplomb — relevé {fmtLen(controlRef, unit)}
        </span>
      </>,
    ],
    ['Plus petite coupe de bout', <span className={boutKO ? 'flag' : 'ok'}>{fmtLen(d.minBout, unit)}</span>],
    [
      `Décalage mini entre joints voisins (≥ ${fmtLen(gapMin, unit)})`,
      <span className={gapKO ? 'flag' : 'ok'}>{fmtLen(d.minGap, unit)}</span>,
    ],
    ['Coupes imposées par un placard', <span className={d.forced ? 'flag' : undefined}>{d.forced}</span>],
    ["Lames entaillées autour d'un placard", `${d.notched}`],
    [`Lames ${fmtLen(d.L, unit, { suffix: false })} × ${fmtLen(d.W, unit)} à acheter`, `${d.planks}`],
    ['Coupes prises dans une chute', `${d.reused}`],
    [
      'Chutes restantes en fin de pose',
      `${d.stock.length} — dont ${emboitables} encore emboîtable${emboitables > 1 ? 's' : ''}`,
    ],
    ['Chutes trop courtes (perdues)', `${(d.lost / 1000).toFixed(2)} m linéaires`],
    [
      'Chutes jamais réutilisées',
      <span className={jamais.length ? 'flag' : 'ok'}>
        {jamais.length} · {(jamaisLin / 1000).toFixed(2)} m lin.
      </span>,
    ],
    ['Surface posée', `${d.posed.toFixed(2)} m²`],
    ['Perte de refente + chutes courtes', `${(d.ripLoss + (d.lost * d.W) / 1e6).toFixed(2)} m²`],
  ];

  return (
    <>
      {rows.map(([k, v], i) => (
        <div className="row" key={i}>
          <span>{k}</span>
          <span>{v}</span>
        </div>
      ))}
    </>
  );
}
