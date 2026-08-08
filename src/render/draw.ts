import { EPS } from '../engine/constants';
import { fmt } from '../dom';
import type { Baie, Block, LayoutResult, Row } from '../engine/types';

/**
 * Render the laying plan into the `#plan` SVG element.
 *
 * @param d          engine result to draw
 * @param blocks     placards and setbacks
 * @param sel        selected phase-handle key, or null
 * @param showLabels whether to label each plank (the "lbls" checkbox)
 */
export function draw(d: LayoutResult, blocks: Block[], sel: string | null, showLabels: boolean): void {
  const s = document.getElementById('plan') as unknown as SVGSVGElement;
  const Wm = d.lar;
  const Pm = d.pro;
  const sc = 3;
  const M = 680;
  const px = (u: number, v: number): [number, number] => {
    const a = d.flipU ? d.U - u : u;
    const b = d.flipV ? d.V - v : v;
    return d.uHoriz ? [d.jeu + a, d.jeu + b] : [d.jeu + b, d.jeu + a];
  };
  const SK = Math.abs(d.skew || 0);
  const poly = ([[0, 0], [d.U, 0], [d.U, d.V], [0, d.V - SK]] as Array<[number, number]>).map(([u, v]) =>
    px(u, v),
  );
  const outline = 'M' + poly.map((q) => q.join(' ')).join(' L') + ' Z';
  let g = '';
  const inBlk = (x: number, y: number): boolean =>
    blocks.some((b) => x > b.x - EPS && x < b.x + b.w + EPS && y > b.y - EPS && y < b.y + b.h + EPS);
  const lbl = showLabels;
  let tx = '';
  const keyOf = (r: Row): string | undefined => r.ivs.find((o) => o.f !== null)?.key;
  d.rows.forEach((r, i) =>
    r.pieces.forEach((p, k) => {
      const vEnd = i === d.rows.length - 1 ? d.V : r.v0 + r.w;
      const [x1, y1] = px(p.u, r.v0);
      const [x2, y2] = px(p.u + p.len, vEnd);
      const x = Math.min(x1, x2);
      const y = Math.min(y1, y2);
      const w = Math.abs(x2 - x1);
      const h = Math.abs(y2 - y1);
      const tone = ['var(--oak-a)', 'var(--oak-b)', 'var(--oak-c)'][(i * 2 + k) % 3];
      g += `<rect class="pk" data-key="${keyOf(r) || ''}" x="${x}" y="${y}" width="${w}" height="${h}"
          fill="${tone}" stroke="${sel && sel === keyOf(r) ? 'var(--cote)' : '#0F1A21'}" stroke-width="${sel && sel === keyOf(r) ? sc * 2.5 : sc}"/>`;
      if (r.ripped) g += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#hatch)"/>`;
      if (p.src === 'chute') {
        g += `<rect x="${x + sc * 1.5}" y="${y + sc * 1.5}" width="${w - sc * 3}" height="${h - sc * 3}"
            fill="url(#reuse)" stroke="var(--ok)" stroke-width="${sc * 2.2}"/>`;
        if (!lbl)
          g += `<text x="${x + w / 2}" y="${y + h / 2 + 38}" font-size="105" text-anchor="middle"
            fill="#0B2C1E" pointer-events="none">↻</text>`;
      }
      if (lbl) {
        const cx = x + w / 2;
        const cy = y + h / 2;
        const full = p.len >= d.L - EPS;
        if (!inBlk(cx, cy)) {
          const fs = p.len < 420 ? 62 : 92;
          const rot = d.uHoriz ? '' : `transform="rotate(-90 ${cx} ${cy})"`;
          tx += `<text x="${cx}" y="${cy + fs * 0.36}" ${rot} font-size="${fs}" text-anchor="middle"
              fill="#0F1A21" opacity="${full ? 0.45 : 1}" font-weight="${full ? 'normal' : 'bold'}"
              pointer-events="none">${p.src === 'chute' ? '↻' : ''}${fmt(p.len)}</text>`;
        }
      }
    }),
  );
  g = `<g clip-path="url(#floor)">${g}</g>` + tx;
  g += `<path d="${outline}" fill="none" stroke="var(--chalk)" stroke-width="${sc * 3}"/>`;
  const bw = (
    {
      E: [Wm, Pm * 0.12, Wm, Pm * 0.85],
      W: [0, Pm * 0.12, 0, Pm * 0.85],
      N: [Wm * 0.12, 0, Wm * 0.85, 0],
      S: [Wm * 0.12, Pm, Wm * 0.85, Pm],
    } as Record<Baie, number[]>
  )[d.baie];
  g += `<line x1="${bw[0]}" y1="${bw[1]}" x2="${bw[2]}" y2="${bw[3]}" stroke="var(--cote)" stroke-width="${sc * 7}"/>`;
  blocks.forEach((b) => {
    g += `<rect class="blk" data-id="${b.id}" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}"
          fill="var(--panel2)" fill-opacity=".93" stroke="var(--dim)" stroke-width="${sc * 1.6}" stroke-dasharray="60 40"/>
        <text x="${b.x + b.w / 2}" y="${b.y + b.h / 2 - 10}" fill="var(--dim)" font-size="105" text-anchor="middle" pointer-events="none">${b.nm.toUpperCase()}</text>
        <text x="${b.x + b.w / 2}" y="${b.y + b.h / 2 + 120}" fill="var(--dim)" font-size="88" text-anchor="middle" pointer-events="none">${fmt(b.w)} × ${fmt(b.h)}</text>
        <rect class="hdl" data-id="${b.id}" data-mode="size" x="${b.x + b.w - 110}" y="${b.y + b.h - 110}" width="110" height="110" fill="var(--cote)"/>`;
  });
  // Phase handles: one per interval, drags the row's trame.
  d.rows.forEach((r) =>
    r.ivs.forEach((iv) => {
      if (iv.f === null) return;
      const [x1, y1] = px(iv.a + iv.f, r.v0);
      const [x2, y2] = px(iv.a + iv.f, r.v0 + r.w);
      const col = sel === iv.key ? '#EAF2F6' : iv.manual ? 'var(--flag)' : 'var(--cote)';
      g += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${sc * 3}" pointer-events="none"/>
        <rect class="ph" data-key="${iv.key}" data-a="${iv.a}" x="${Math.min(x1, x2) - 70}" y="${Math.min(y1, y2)}"
          width="${d.uHoriz ? 140 : Math.abs(x2 - x1)}" height="${d.uHoriz ? Math.abs(y2 - y1) : 140}" fill="transparent"/>`;
    }),
  );
  const [a1, b1] = px(d.U * 0.3, d.V * 0.5);
  const [a2, b2] = px(d.U * 0.7, d.V * 0.5);
  g += `<line x1="${a1}" y1="${b1}" x2="${a2}" y2="${b2}" stroke="#0F1A21" stroke-width="${sc * 4}" marker-end="url(#ar)" opacity=".7" pointer-events="none"/>`;
  {
    const last = d.rows[d.rows.length - 1];
    const gs: Array<{ w: number; n: number; v0: number; v1: number; tap: boolean }> = [];
    d.rows.forEach((r) => {
      const tap = r === last && SK > 0;
      const g0 = gs[gs.length - 1];
      if (g0 && !g0.tap && !tap && Math.abs(g0.w - r.w) < EPS) {
        g0.n++;
        g0.v1 = r.v0 + r.w;
      } else gs.push({ w: r.w, n: 1, v0: r.v0, v1: r.v0 + r.w, tap });
    });
    const A = d.uHoriz ? Wm + 300 : -300;
    const pos = (v: number): number => {
      const q = px(0, v);
      return d.uHoriz ? q[1] : q[0];
    };
    const seg = (a: number, b: number, txt: string, em: boolean): string => {
      const p1 = pos(a);
      const p2 = pos(b);
      const m = (p1 + p2) / 2;
      const col = em ? 'var(--flag)' : 'var(--cote)';
      if (d.uHoriz)
        return `<line x1="${A}" y1="${p1}" x2="${A}" y2="${p2}" stroke="${col}" stroke-width="${sc * 1.4}"/>
        <line x1="${A - 55}" y1="${p1}" x2="${A + 55}" y2="${p1}" stroke="${col}" stroke-width="${sc}"/>
        <line x1="${A - 55}" y1="${p2}" x2="${A + 55}" y2="${p2}" stroke="${col}" stroke-width="${sc}"/>
        <text x="${A + 120}" y="${m}" fill="${col}" font-size="98" text-anchor="middle"
          transform="rotate(-90 ${A + 120} ${m})">${txt}</text>`;
      return `<line x1="${p1}" y1="${A}" x2="${p2}" y2="${A}" stroke="${col}" stroke-width="${sc * 1.4}"/>
        <line x1="${p1}" y1="${A - 55}" x2="${p1}" y2="${A + 55}" stroke="${col}" stroke-width="${sc}"/>
        <line x1="${p2}" y1="${A - 55}" x2="${p2}" y2="${A + 55}" stroke="${col}" stroke-width="${sc}"/>
        <text x="${m}" y="${A - 60}" fill="${col}" font-size="98" text-anchor="middle">${txt}</text>`;
    };
    gs.forEach((o) => {
      const t = o.tap
        ? `${fmt(o.w)}→${fmt(o.w + SK)}`
        : o.n > 1
          ? `${o.n} × ${fmt(o.w)} = ${fmt(o.n * o.w)}`
          : `${fmt(o.w)}`;
      g += seg(o.v0, o.v1, t, o.tap || Math.abs(o.w - d.W) > EPS);
    });
    const S = d.rows.reduce((a, r) => a + r.w, 0);
    const mm = (pos(0) + pos(d.V - SK)) / 2;
    const B = d.uHoriz ? A + 330 : A - 300;
    g += d.uHoriz
      ? `<text x="${B}" y="${mm}" fill="var(--chalk)" font-size="112" text-anchor="middle"
           transform="rotate(-90 ${B} ${mm})">Σ rangs ${fmt(S)}</text>`
      : `<text x="${mm}" y="${B}" fill="var(--chalk)" font-size="112" text-anchor="middle">Σ rangs ${fmt(S)}</text>`;
  }
  const cy = Pm + 320;
  const cx = -320;
  g += `<line x1="0" y1="${cy}" x2="${Wm}" y2="${cy}" stroke="var(--cote)" stroke-width="${sc * 1.4}"/>
      <text x="${Wm / 2}" y="${cy - 60}" fill="var(--cote)" font-size="130" text-anchor="middle">${fmt(Wm)}</text>
      <line x1="${cx}" y1="0" x2="${cx}" y2="${Pm}" stroke="var(--cote)" stroke-width="${sc * 1.4}"/>
      <text x="${cx - 60}" y="${Pm / 2}" fill="var(--cote)" font-size="130" text-anchor="middle" transform="rotate(-90 ${cx - 60} ${Pm / 2})">${fmt(Pm)}</text>`;
  [d.rows[0], d.rows[d.rows.length - 1]].forEach((r) => {
    if (!r) return;
    const [x1, y1] = px(d.U * 0.5, r.v0);
    const [x2, y2] = px(d.U * 0.5, r.v0 + r.w);
    g += `<text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 + 45}" fill="#0F1A21" font-size="115" text-anchor="middle" font-weight="bold" pointer-events="none">${fmt(r.w)}</text>`;
  });
  const holes = blocks.map((b) => `M${b.x} ${b.y} h${b.w} v${b.h} h${-b.w} Z`).join(' ');
  s.setAttribute(
    'viewBox',
    d.uHoriz
      ? `${-M} ${-M * 0.55} ${Wm + M * 2.5} ${Pm + M * 1.7}`
      : `${-M} ${-M * 1.15} ${Wm + M * 1.8} ${Pm + M * 2.3}`,
  );
  s.innerHTML = `<defs>
      <clipPath id="floor"><path clip-rule="evenodd" d="${outline} ${holes}"/></clipPath>
      <pattern id="hatch" width="90" height="90" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="90" stroke="#0F1A21" stroke-width="16" opacity=".55"/></pattern>
      <pattern id="reuse" width="120" height="120" patternUnits="userSpaceOnUse">
        <circle cx="30" cy="30" r="13" fill="var(--ok)" opacity=".55"/></pattern>
      <marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
        <path d="M0 0 L10 5 L0 10 z" fill="#0F1A21"/></marker>
    </defs>${g}`;
}
