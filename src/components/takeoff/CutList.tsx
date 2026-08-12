import { useState } from 'react';
import { EPS } from '../../domain/constants';
import { fmtLen } from '../../utils/units';
import { usePlanStore } from '../../store/usePlanStore';
import { Duo } from '../ui/primitives';
import { Metre } from './takeoff.styles';
import type { CutType, LayoutResult, Piece } from '../../types/engine';

const TY: Record<CutType, string> = {
  R: 'bout mâle (languette)',
  L: 'bout femelle (rainure)',
  X: 'deux bouts bruts',
};

/**
 * Detailed cut list (shown when per-plank labels are on), split into two tabs:
 * "Coupes" (per-row plank lengths) and "Chutes" (never-reused off-cuts + the
 * off-cut journal). The dense per-row markup is generated as HTML and injected.
 */
export function CutList({ d }: { d: LayoutResult }): JSX.Element {
  const unit = usePlanStore((s) => s.form.unit);
  const [tab, setTab] = useState<'cuts' | 'offcuts'>('cuts');
  /** Bare length in the active unit (no suffix — the table is dense). */
  const L = (mm: number): string => fmtLen(mm, unit, { suffix: false });
  const li = d.rows
    .map((r) => {
      const w = `<b class="rw">${L(r.w)}</b>`;
      const one = (p: Piece): string =>
        p.len >= d.L - EPS
          ? `<i>${L(p.len)}</i>`
          : `${L(p.len)}${p.src === 'offcut' ? `<b class="re">↻${p.from}</b>` : ''}`;
      const groups = r.ivs
        .map((iv, ix) => {
          const pp = r.pieces.filter((p) => p.iv === ix);
          if (!pp.length) return null;
          const sum = pp.reduce((a, p) => a + p.len, 0);
          const ok = Math.abs(sum - iv.total) < 1;
          return { txt: pp.map(one).join(' · '), sum, ok, total: iv.total };
        })
        .filter((x): x is { txt: string; sum: number; ok: boolean; total: number } => x !== null);
      const tot = groups.reduce((a, g0) => a + g0.sum, 0);
      const ps =
        groups.length === 1
          ? `${groups[0].txt} <b class="sm ${groups[0].ok ? '' : 'flag'}">= ${L(groups[0].sum)}</b>`
          : groups.map((g0) => `${g0.txt} <b class="sm ${g0.ok ? '' : 'flag'}">= ${L(g0.sum)}</b>`).join(' <b class="sp">‖</b> ') +
            ` <b class="sm">· Σ ${L(tot)}</b>`;
      const man = r.ivs.some((o) => o.manual) ? '<b class="mn"> ✋</b>' : '';
      const pr = r.pieces
        .filter((p) => p.prod)
        .map((p) => {
          const o = p.prod!;
          const fate = o.lostBit
            ? '<b class="dead">✗ trop courte</b>'
            : o.usedBy
              ? `<b class="re">→ ${o.usedBy}</b>`
              : '<b class="dead">→ jamais utilisée</b>';
          return `${L(o.len)}<sub>${o.type}</sub> ${fate}`;
        })
        .join(' &nbsp;+&nbsp; ');
      return `<div class="cut"><span>${r.name} ${w}${r.ripped ? ' ✂' : ''}${man}</span>
        <span>${ps}${pr ? `<br><b class="pr">⇢ chutes ${pr}</b>` : ''}</span></div>`;
    })
    .join('');

  const jl =
    d.cuts
      .map(
        (o) => `<div class="cut"><span>${o.fromRow} → ${fmtLen(o.len, unit)}${o.reCut ? ' (recoupée)' : ''}</span>
      <span>${TY[o.type]} · ${o.usedBy ? `<b class="re">utilisée ${o.usedBy}</b>` : '<b class="mn">stock</b>'}</span></div>`,
      )
      .join('') || `<div class="cut"><span>aucune chute</span><span></span></div>`;

  const dead = d.cuts.filter((o) => o.usedBy === null);
  const dl = dead.length
    ? dead
        .map(
          (o) => `<div class="cut"><span>${o.fromRow} → ${fmtLen(o.len, unit)}${o.reCut ? ' (recoupée)' : ''}</span>
        <span><b class="dead">${o.type === 'X' ? 'deux bouts bruts — inutilisable en champ' : 'encore emboîtable, mais aucun emploi dans ce plan'}</b></span></div>`,
        )
        .join('')
    : `<div class="cut"><span>aucune</span><span>toutes les chutes sont réemployées</span></div>`;
  const dLin = dead.reduce((a, o) => a + o.len, 0);
  const dSum = `<div class="cut"><span>Total</span><span>${dead.length} chute${dead.length > 1 ? 's' : ''} · ${(dLin / 1000).toFixed(2)} m linéaires · ${((dLin * d.W) / 1e6).toFixed(2)} m²</span></div>`;

  const cutsHtml = `<h2>Liste de coupes — longueurs du départ vers l'arrivée puis somme du rang · ‖ sépare deux tronçons de part et d'autre d'un obstacle · R bout mâle, L bout femelle, X deux bouts bruts</h2>${li}`;
  const offcutsHtml =
    `<h2>Chutes jamais réutilisées — à jeter, ou à garder pour un autre chantier</h2>${dl}${dSum}` +
    `<h2 style="border-top:1px solid var(--rule)">Journal des chutes</h2>${jl}`;

  const tabBtn = (id: 'cuts' | 'offcuts', label: string): JSX.Element => (
    <button
      onClick={() => setTab(id)}
      style={{
        borderColor: tab === id ? 'var(--cote)' : 'var(--rule)',
        color: tab === id ? 'var(--chalk)' : 'var(--dim)',
        fontWeight: tab === id ? 'bold' : 'normal',
      }}
    >
      {label}
    </button>
  );

  return (
    <Metre>
      <Duo style={{ padding: 9 }}>
        {tabBtn('cuts', 'Coupes')}
        {tabBtn('offcuts', `Chutes${dead.length ? ` · ${dead.length} perdue${dead.length > 1 ? 's' : ''}` : ''}`)}
      </Duo>
      <div dangerouslySetInnerHTML={{ __html: tab === 'cuts' ? cutsHtml : offcutsHtml }} />
    </Metre>
  );
}
