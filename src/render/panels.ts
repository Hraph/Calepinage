import { EPS, MIN_BOUT } from '../engine/constants';
import { layout } from '../engine/layout';
import { bench } from '../engine/bench';
import { $, fmt, PAS } from '../dom';
import { state } from '../state';
import { store } from '../store';
import { scheduleSave } from '../storage';
import { draw } from './draw';
import type { LayoutResult, Piece } from '../engine/types';

/** Rebuild the placards/setbacks side panel from the store. */
export function blockUI(): void {
  $('blocks').innerHTML =
    store.blocks
      .map(
        (b) => `
    <div class="bk"><div class="top"><span class="nm">${b.nm}</span>
      <button class="del" data-del="${b.id}">suppr.</button></div>
      <div class="quad">
        <label><span>X</span><input type="number" data-f="x" data-id="${b.id}" value="${Math.round(b.x)}" step="10"></label>
        <label><span>Y</span><input type="number" data-f="y" data-id="${b.id}" value="${Math.round(b.y)}" step="10"></label>
        <label><span>Largeur</span><input type="number" data-f="w" data-id="${b.id}" value="${Math.round(b.w)}" step="10"></label>
        <label><span>Profondeur</span><input type="number" data-f="h" data-id="${b.id}" value="${Math.round(b.h)}" step="10"></label>
      </div></div>`,
      )
      .join('') ||
    `<p style="color:var(--dim);font-size:12px;margin:9px 0 0">Aucun bloc — la pièce est un rectangle plein.</p>`;
}

/** Relabel the "first row" / "lengths start" selects for the current orientation. */
function wallOpts(): void {
  const b = $('baie').value;
  const uH = $('sens').value === 'perp' ? b === 'E' || b === 'W' : !(b === 'E' || b === 'W');
  const set = (id: string, a: string, c: string): void => {
    const e = $<HTMLSelectElement>(id);
    e.options[0].text = a;
    e.options[1].text = c;
  };
  set('wRow', uH ? 'Haut' : 'Gauche', uH ? 'Bas' : 'Droite');
  set('wCol', uH ? 'Gauche' : 'Droite', uH ? 'Droite' : 'Gauche');
}

/** Sync the "selected row" side panel with the current selection. */
function selUI(d: LayoutResult): void {
  const hit = d.rows.map((r) => ({ r, iv: r.ivs.find((o) => o.f !== null) })).find((o) => o.iv && o.iv.key === store.sel);
  if (!hit) {
    store.sel = null;
    $('selbox').style.display = 'none';
    return;
  }
  const iv = hit.iv!;
  $('selbox').style.display = '';
  $('sellbl').innerHTML = `${hit.r.name} · longueur de la 1<sup>re</sup> pièce (mm)`;
  $('selval').step = String(PAS());
  $('selval').min = String(d.MIN);
  $('selval').max = String(Math.min(d.L, iv.total));
  if (document.activeElement !== $('selval')) $('selval').value = String(Math.round(iv.f!));
}

/** Build the "métré" summary table. */
function renderMetre(d: LayoutResult): void {
  const pleins = d.widths.filter((w) => Math.abs(w - d.W) < EPS).length;
  const coupes = d.widths.length - pleins;
  const gapMin = 2 * d.W;
  const rangKO = d.edge < d.W / 2;
  const boutKO = d.minBout < MIN_BOUT - EPS;
  const gapKO = d.minGap < gapMin - EPS;

  const rows: Array<[string, string]> = [
    ['Rangs', `${d.widths.length} — ${pleins} plein${pleins > 1 ? 's' : ''} + ${coupes} refendu${coupes > 1 ? 's' : ''}`],
    ['Largeur des rangs refendus', `<span class="${rangKO ? 'flag' : ''}">${fmt(d.edge)} mm</span>`],
    [
      'Rang de rive côté mur désaffleuré',
      Math.abs(d.skew || 0) < 1
        ? '—'
        : `<span class="flag">${fmt(d.rows[d.rows.length - 1].w)} → ${fmt(d.rows[d.rows.length - 1].w + Math.abs(d.skew))} mm</span> à scriber`,
    ],
    ['Longueur de pose max', `${fmt(d.U)} mm`],
    [
      'Contrôle Σ rangs',
      (() => {
        const S = d.rows.reduce((a, r) => a + r.w, 0);
        const SK2 = Math.abs(d.skew || 0);
        const tot = S + 2 * d.jeu + SK2;
        const ref = d.uHoriz ? d.pro : d.lar;
        const ok = Math.abs(tot - ref) < 1;
        return `<span class="${ok ? 'ok' : 'flag'}">${fmt(S)} + ${fmt(2 * d.jeu)} + ${fmt(SK2)} = ${fmt(tot)}</span>
          <br><span style="font-size:11px;color:var(--dim)">rangs + jeu + hors d'aplomb — relevé ${fmt(ref)}</span>`;
      })(),
    ],
    ['Plus petite coupe de bout', `<span class="${boutKO ? 'flag' : 'ok'}">${fmt(d.minBout)} mm</span>`],
    [`Décalage mini entre joints voisins (≥ ${gapMin})`, `<span class="${gapKO ? 'flag' : 'ok'}">${fmt(d.minGap)} mm</span>`],
    ['Coupes imposées par un placard', `<span class="${d.forced ? 'flag' : ''}">${d.forced}</span>`],
    ["Lames entaillées autour d'un placard", `${d.notched}`],
    [`Lames ${fmt(d.L)} × ${fmt(d.W)} à acheter`, `${d.planks}`],
    ['Coupes prises dans une chute', `${d.reused}`],
    [
      'Chutes restantes en fin de pose',
      `${d.stock.length} — dont ${d.stock.filter((o) => o.type !== 'X').length} encore emboîtable${d.stock.filter((o) => o.type !== 'X').length > 1 ? 's' : ''}`,
    ],
    ['Chutes trop courtes (perdues)', `${(d.lost / 1000).toFixed(2)} m linéaires`],
    [
      'Chutes jamais réutilisées',
      (() => {
        const dd = d.cuts.filter((o) => o.usedBy === null);
        const lin = dd.reduce((a, o) => a + o.len, 0);
        return `<span class="${dd.length ? 'flag' : 'ok'}">${dd.length} · ${(lin / 1000).toFixed(2)} m lin.</span>`;
      })(),
    ],
    ['Surface posée', `${d.posed.toFixed(2)} m²`],
    ['Perte de refente + chutes courtes', `${(d.ripLoss + (d.lost * d.W) / 1e6).toFixed(2)} m²`],
  ];
  $('out').innerHTML = rows.map(([k, v]) => `<div class="row"><span>${k}</span><span>${v}</span></div>`).join('');
}

/** Build the explanatory notes below the métré. */
function renderNotes(d: LayoutResult, cst: boolean): void {
  const gapMin = 2 * d.W;
  const boutKO = d.minBout < MIN_BOUT - EPS;
  const gapKO = d.minGap < gapMin - EPS;
  const n: string[] = [];
  n.push(
    `Fais glisser les blocs sur le plan, poignée bleue pour redimensionner. Un placard ne raccourcit un rang que s'il le traverse sur toute sa largeur ; s'il n'en mord qu'une partie, la lame est entaillée et compte pour une lame entière.`,
  );
  if (boutKO) n.push(`<b>Coupe de bout de ${fmt(d.minBout)} mm</b> — sous 300 mm, hors tolérance DTU 51.2.`);
  if (gapKO)
    n.push(
      `<b>Décalage de ${fmt(d.minGap)} mm entre deux joints voisins</b> — la règle est 2 × la largeur de lame, soit ${gapMin} mm. Passe en bouts équilibrés, ou allonge la pièce.`,
    );
  if (d.forced)
    n.push(
      `<b>${d.forced} coupe${d.forced > 1 ? 's' : ''} imposée${d.forced > 1 ? 's' : ''}</b> : une bande de moins de 300 mm subsiste entre un mur et un placard. Ce n'est pas le calepinage, c'est la géométrie — décale le placard de quelques centimètres ou prolonge-le jusqu'au mur.`,
    );
  if (cst && +$('dec').value === 0.5)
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
      `Le mur opposé au mur de départ est désaffleuré de ${fmt(Math.abs(d.skew))} mm : la répartition en largeur est calculée sur la cote la plus courte, et le dernier rang se trace au sol, pas au mètre.`,
    );
  n.push(
    `Barre verticale sur chaque rang = premier joint du tronçon. Le pas de réglage s'applique au glissement ; maintiens <b>Maj</b> pour descendre au millimètre. Fais-la glisser pour rallonger ou raccourcir la première pièce du rang : la trame entière suit, et la pièce d'arrivée compense. La barre passe en orange quand le rang est ajusté à la main, et le rang est marqué ✋ dans la liste.`,
  );
  n.push(
    `Réemploi (↻) : une chute ne garde son usinage que sur UN bout. Celle du bout de rang garde son côté « aval » — elle ne peut donc que <i>démarrer</i> un rang, contre un mur ou un placard. Une chute recoupée une 2<sup>e</sup> fois perd ses deux bouts et ne sert plus qu'à une bande isolée entre deux obstacles.`,
  );
  n.push(`Les pièces intermédiaires d'un rang sont toujours à ${fmt(d.L)} mm pile : impossible de raccourcir une lame sans détruire un de ses deux emboîtements.`);
  n.push(`Comptage : ajoute 5 % de casse.`);
  $('notes').innerHTML = n.map((t) => `<p>${t}</p>`).join('');
}

/** Build the mode comparison panel. */
function renderBench(d: LayoutResult): void {
  const st = state();
  const b = bench(st, store.blocks, store.rowOv);
  const gapMin2 = 2 * st.W;
  const min = Math.min(...b.runs.map((r) => r.planks));
  const li = b.runs
    .map((r) => {
      const win = r.planks === min;
      const ko = r.gap < gapMin2 - EPS;
      return `<div class="cut"><span>${win ? '◆ ' : '  '}${r.nm}</span><span>${r.planks} lames · ${r.pct.toFixed(1)} % de perte · décalage <b class="${ko ? 'flag' : 'ok'}">${fmt(r.gap)}</b></span></div>`;
    })
    .join('');
  const dpl = b.flipPlanks - d.planks;
  const fl =
    dpl === 0
      ? `Inverser le départ des longueurs ne change rien ici.`
      : dpl < 0
        ? `<b>Inverser le départ des longueurs économise ${-dpl} lame${-dpl > 1 ? 's' : ''}.</b>`
        : `Le départ des longueurs actuel est le bon (l'autre sens coûte ${dpl} lame${dpl > 1 ? 's' : ''}).`;
  $('bench').innerHTML =
    `<h2>Comparatif des modes — mode courant, cotes courantes</h2>${li}` +
    `<div class="notes"><p>${fl}</p><p>◆ = moins de lames achetées. Un décalage en rouge est sous 2 × la largeur de lame (${gapMin2} mm).</p></div>`;
}

/** Build the detailed cut list (only when the "lbls" checkbox is on). */
function renderCuts(d: LayoutResult): void {
  if (!$('lbls').checked) {
    $('cuts').style.display = 'none';
    return;
  }
  const li = d.rows
    .map((r) => {
      const w = `<b class="rw">${fmt(r.w)}</b>`;
      const one = (p: Piece): string =>
        p.len >= d.L - EPS
          ? `<i>${fmt(p.len)}</i>`
          : `${fmt(p.len)}${p.src === 'chute' ? `<b class="re">↻${p.from}</b>` : ''}`;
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
          ? `${groups[0].txt} <b class="sm ${groups[0].ok ? '' : 'flag'}">= ${fmt(groups[0].sum)}</b>`
          : groups.map((g0) => `${g0.txt} <b class="sm ${g0.ok ? '' : 'flag'}">= ${fmt(g0.sum)}</b>`).join(' <b class="sp">‖</b> ') +
            ` <b class="sm">· Σ ${fmt(tot)}</b>`;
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
          return `${fmt(o.len)}<sub>${o.type}</sub> ${fate}`;
        })
        .join(' &nbsp;+&nbsp; ');
      return `<div class="cut"><span>${r.name} ${w}${r.ripped ? ' ✂' : ''}${man}</span>
        <span>${ps}${pr ? `<br><b class="pr">⇢ chutes ${pr}</b>` : ''}</span></div>`;
    })
    .join('');
  const TY: Record<string, string> = {
    R: 'mâle aval — démarre un rang',
    L: 'femelle amont — finit un rang',
    X: 'deux bouts bruts',
  };
  const jl =
    d.cuts
      .map(
        (o) => `<div class="cut"><span>${o.fromRow} → ${fmt(o.len)} mm${o.reCut ? ' (recoupée)' : ''}</span>
      <span>${TY[o.type]} · ${o.usedBy ? `<b class="re">utilisée ${o.usedBy}</b>` : '<b class="mn">stock</b>'}</span></div>`,
      )
      .join('') || `<div class="cut"><span>aucune chute</span><span></span></div>`;
  const dead = d.cuts.filter((o) => o.usedBy === null);
  const dl = dead.length
    ? dead
        .map(
          (o) => `<div class="cut"><span>${o.fromRow} → ${fmt(o.len)} mm${o.reCut ? ' (recoupée)' : ''}</span>
        <span><b class="dead">${o.type === 'X' ? 'deux bouts bruts — inutilisable en champ' : 'encore emboîtable, mais aucun emploi dans ce plan'}</b></span></div>`,
        )
        .join('')
    : `<div class="cut"><span>aucune</span><span>toutes les chutes sont réemployées</span></div>`;
  const dLin = dead.reduce((a, o) => a + o.len, 0);
  const dSum = `<div class="cut"><span>Total</span><span>${dead.length} chute${dead.length > 1 ? 's' : ''} · ${(dLin / 1000).toFixed(2)} m linéaires · ${((dLin * d.W) / 1e6).toFixed(2)} m²</span></div>`;
  $('cuts').innerHTML =
    `<h2>Liste de coupes — longueurs du départ vers l'arrivée puis somme du rang · ‖ sépare deux tronçons de part et d'autre d'un placard · L femelle amont, R mâle aval, X deux bouts bruts</h2>${li}` +
    `<h2 style="border-top:1px solid var(--rule)">Chutes jamais réutilisées — à jeter, ou à garder pour un autre chantier</h2>${dl}${dSum}` +
    `<h2 style="border-top:1px solid var(--rule)">Journal des chutes</h2>${jl}`;
  $('cuts').style.display = '';
}

/**
 * Main render pass: read state, run the engine, redraw and rebuild every panel.
 *
 * @param rebuild whether to also rebuild the blocks side panel (skipped while
 *                dragging to avoid clobbering focused inputs)
 */
export function render(rebuild = true): void {
  wallOpts();
  const cst = $('mode').value === 'const';
  $('dec').disabled = !cst;
  $('amo').disabled = !cst;
  const st = state();
  const d = layout(st, store.blocks, store.rowOv);
  $('amoval').textContent = fmt(d.amorce) + ' mm';
  $('amo').max = String(d.L - 100);
  $('amo').step = String(PAS());
  draw(d, store.blocks, store.sel, $('lbls').checked);
  if (rebuild) blockUI();

  renderMetre(d);
  renderNotes(d, cst);
  renderBench(d);
  renderCuts(d);
  selUI(d);
  if (!store.loading) scheduleSave();
}
