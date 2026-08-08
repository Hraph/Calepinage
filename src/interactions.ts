import { SNAP } from './engine/constants';
import { layout } from './engine/layout';
import { $, PAS } from './dom';
import { state } from './state';
import { store } from './store';
import { render, blockUI } from './render/panels';
import { wipe } from './storage';
import type { LayoutResult } from './engine/types';

/** Wire every DOM event listener. Called once at startup. */
export function bindEvents(): void {
  // Inputs that reset manual overrides and re-render.
  ['lar', 'pro', 'skew', 'jeu', 'baie', 'lameL', 'lameW', 'minL', 'sens', 'mode', 'dec', 'amo', 'sym', 'wRow', 'wCol'].forEach(
    (id) =>
      $(id).addEventListener('input', () => {
        store.rowOv = {};
        render(false);
      }),
  );
  $('pas').addEventListener('input', () => render(false));
  $('lbls').addEventListener('input', () => render(false));
  $('rst').addEventListener('click', () => {
    store.rowOv = {};
    render(false);
  });
  $('add').addEventListener('click', () => {
    store.blocks.push({ id: store.seq, x: 0, y: 0, w: 1800, h: 600, nm: 'Placard ' + store.seq });
    store.seq++;
    render();
  });
  $('blocks').addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    const f = t.dataset.f;
    if (!f) return;
    const b = store.blocks.find((b) => b.id === Number(t.dataset.id));
    if (!b) return;
    const key = f as 'x' | 'y' | 'w' | 'h';
    b[key] = Math.max(key === 'w' || key === 'h' ? 100 : 0, +t.value || 0);
    render(false);
  });
  $('blocks').addEventListener('click', (e) => {
    const id = (e.target as HTMLElement).dataset.del;
    if (!id) return;
    store.blocks = store.blocks.filter((b) => b.id !== Number(id));
    render();
  });

  const svg = document.getElementById('plan') as unknown as SVGSVGElement;
  const toMM = (e: PointerEvent): DOMPoint => {
    const p = svg.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    return p.matrixTransform(svg.getScreenCTM()!.inverse());
  };
  const uFromMM = (pt: DOMPoint, d: LayoutResult): number => {
    const ax = (d.uHoriz ? pt.x : pt.y) - d.jeu;
    return d.flipU ? d.U - ax : ax;
  };

  $('selval').addEventListener('input', () => {
    if (store.sel == null) return;
    const v = +$('selval').value;
    if (!isFinite(v)) return;
    store.rowOv[store.sel] = v;
    render(false);
  });
  $('selauto').addEventListener('click', () => {
    if (store.sel != null) {
      delete store.rowOv[store.sel];
      render(false);
    }
  });
  $('selnext').addEventListener('click', () => {
    const d = layout(state(), store.blocks, store.rowOv);
    const keys = d.rows.map((r) => r.ivs.find((o) => o.f !== null)?.key).filter((k): k is string => Boolean(k));
    const i = store.sel ? keys.indexOf(store.sel) : -1;
    store.sel = keys[(i + 1) % keys.length] || null;
    render(false);
  });

  svg.addEventListener('click', (e) => {
    const k = (e.target as SVGElement).dataset?.key;
    if (k) {
      store.sel = k;
      render(false);
    }
  });
  svg.addEventListener('pointerdown', (e) => {
    const t = e.target as SVGElement;
    if (t.classList.contains('pk')) {
      store.sel = t.dataset.key || null;
    }
    if (t.classList.contains('ph')) {
      e.preventDefault();
      store.drag = { ph: t.dataset.key, a: Number(t.dataset.a) };
      return;
    }
    if (!t.classList.contains('blk') && !t.classList.contains('hdl')) return;
    const b = store.blocks.find((b) => b.id === Number(t.dataset.id));
    if (!b) return;
    e.preventDefault();
    store.drag = { b, mode: t.dataset.mode || 'move', p0: toMM(e), o: { ...b } };
  });
  window.addEventListener('pointermove', (e) => {
    const drag = store.drag;
    if (!drag) return;
    if (drag.ph) {
      const d0 = layout(state(), store.blocks, store.rowOv);
      const q = e.shiftKey ? 1 : PAS();
      store.rowOv[drag.ph] = Math.round((uFromMM(toMM(e), d0) - drag.a!) / q) * q;
      render(false);
      return;
    }
    const p = toMM(e);
    const b = drag.b!;
    const o = drag.o!;
    const p0 = drag.p0!;
    const dx = p.x - p0.x;
    const dy = p.y - p0.y;
    const sn = (v: number): number => Math.round(v / SNAP) * SNAP;
    if (drag.mode === 'move') {
      b.x = Math.min(Math.max(sn(o.x + dx), 0), +$('lar').value - b.w);
      b.y = Math.min(Math.max(sn(o.y + dy), 0), +$('pro').value - b.h);
    } else {
      b.w = Math.min(Math.max(sn(o.w + dx), 100), +$('lar').value - b.x);
      b.h = Math.min(Math.max(sn(o.h + dy), 100), +$('pro').value - b.y);
    }
    render(false);
  });
  window.addEventListener('pointerup', () => {
    if (store.drag) {
      const rebuild = !store.drag.ph;
      store.drag = null;
      if (rebuild) blockUI();
    }
  });

  $('wipe').addEventListener('click', () => {
    void wipe();
  });
}
