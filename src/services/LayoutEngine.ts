import { EPS, MIN_TRIM } from '../domain/constants';
import type {
  Block,
  Cut,
  CutType,
  EngineState,
  IvInfo,
  LayoutResult,
  Piece,
  Row,
  RowOverrides,
  VoidRect,
} from '../types/engine';

/**
 * Calepinage engine — pure domain service.
 *
 * Computes the row distribution, end-joint trame, cuts and off-cut reuse for a
 * given room. `compute` is pure: all inputs are parameters, no side effects.
 */
export class LayoutEngine {
  /**
   * @param s      room and laying state
   * @param blocks placards and setbacks
   * @param OV     manual trame overrides, keyed by "row:interval"
   * @param seed   physical off-cuts owned by the user; assigned by best global
   *               fit across all still-computed rows (not the frozen, laid ones)
   * @param laid   frozen geometry of laid ("posé") rows, keyed by row name; these
   *               rows are replayed as-is instead of recomputed
   */
  compute(
    s: EngineState,
    blocks: Block[],
    OV: RowOverrides = {},
    seed: Cut[] = [],
    laid: Record<string, Row> = {},
  ): LayoutResult {
    const { L, W, U, V, jeu, uHoriz, sym, mode, step, amorce, flipU, flipV, MIN } = s;
    const gapMin = 2 * W;
    const SK = s.skew || 0;
    const Vw = V - Math.abs(SK);
    const n = Math.floor(Vw / W);
    const reste = Vw - n * W;
    const widths: number[] =
      reste < EPS
        ? Array(n).fill(W)
        : sym
          ? [(W + reste) / 2, ...Array(Math.max(n - 1, 0)).fill(W), (W + reste) / 2]
          : [...Array(n).fill(W), reste];

    // Blocks projected into the (u, v) laying frame.
    const bs = blocks.map((b) => {
      const ax = (uHoriz ? b.x : b.y) - jeu;
      const av = (uHoriz ? b.y : b.x) - jeu;
      const lu = uHoriz ? b.w : b.h;
      const lv = uHoriz ? b.h : b.w;
      const u0 = flipU ? U - (ax + lu) : ax;
      const v0 = flipV ? V - (av + lv) : av;
      return { u0, u1: u0 + lu, v0, v1: v0 + lv };
    });

    // A cut piece is worth it only if it either uses a full plank or trims off
    // enough to leave a reusable off-cut — never shaves off < MIN_TRIM to waste.
    const worthCutting = (p: number): boolean => p >= L - EPS || L - p >= MIN_TRIM;

    // Valid first-joint positions for an interval of length `total`.
    const phases = (total: number): number[] => {
      const o: number[] = [];
      for (let f = MIN; f <= Math.min(L, total); f += 10) {
        // Skip joints whose first plank would only be shaved by a few cm.
        if (!worthCutting(f)) continue;
        const e = (total - f) % L;
        // e < EPS ⇒ last plank is full (no cut). Otherwise the last plank must
        // be a usable bout (>= MIN) that is itself worth cutting.
        if (e < EPS || (e >= MIN && worthCutting(e))) o.push(f);
      }
      return o;
    };

    // Snap an arbitrary phase onto the nearest valid phase, to the mm.
    const fFix = (f: number, total: number): number => {
      f = Math.max(MIN, Math.min(Math.min(L, total), f));
      const e = (total - f) % L;
      if (e < EPS || e >= MIN) return f;
      const down = f - (MIN - e); // e -> MIN
      const up = f + e; //           e -> 0 (last piece full)
      const okD = down >= MIN;
      const okU = up <= Math.min(L, total);
      if (okD && okU) return f - down <= up - f ? down : up;
      return okD ? down : okU ? up : f;
    };

    // Off-cuts come in two kinds. EXISTING pieces physically exist from the
    // start — the user's stock plus the real leftovers of already-laid rows —
    // so they are assigned by best GLOBAL fit (phase 2 below), landing where
    // they waste least across every row instead of on whichever row happens to
    // reach them first. Off-cuts from rows that aren't laid yet only exist once
    // that row is cut, so they stay greedy top-down. Type: 'R' = downstream
    // tongue (starts a row), 'L' = upstream groove (finishes a row), 'X' = two
    // raw ends. Copied defensively — `compute` stays pure across recomputes.
    const existing: Cut[] = seed.map((c) => ({ ...c }));

    // Accumulators.
    let fresh = 0;
    let reused = 0;
    let minBout = Infinity;
    let minGap = Infinity;
    let posed = 0;
    let notched = 0;
    let forced = 0;
    let ripLoss = 0;
    let lost = 0;

    // Reuse slots: every non-full piece of a computed row, resolved in phase 2.
    // `ripped` marks a slot on a refendu (rip-cut) edge row.
    type Slot = { piece: Piece; row: string; need: number; types: CutType[]; ripped: boolean };
    const slots: Slot[] = [];

    const rows: Row[] = [];
    const voids: VoidRect[] = []; // uncovered strips on laid rows
    let v = 0;
    let prev: number[] | null = null;
    widths.forEach((w, i) => {
      const v0 = v;
      const v1 = v + w;
      const ripped = Math.abs(w - W) > EPS;
      const RN = 'R' + String(i + 1).padStart(2, '0');
      let ivs: Array<[number, number]> = [[0, U]];
      let part = false;
      bs.forEach((b) => {
        const full = b.v0 <= v0 + EPS && b.v1 >= v1 - EPS;
        if (b.v0 < v1 - EPS && b.v1 > v0 + EPS && b.u0 < U - EPS && b.u1 > EPS && !full) part = true;
        if (full) {
          const out: Array<[number, number]> = [];
          ivs.forEach(([a, c]) => {
            if (b.u1 <= a + EPS || b.u0 >= c - EPS) {
              out.push([a, c]);
              return;
            }
            if (b.u0 > a + EPS) out.push([a, Math.min(b.u0, c)]);
            if (b.u1 < c - EPS) out.push([Math.max(b.u1, a), c]);
          });
          ivs = out.filter(([a, c]) => c - a > EPS);
        }
      });
      if (part) notched++;

      // Laid row: replay its frozen geometry instead of recomputing. Its planks
      // never change; only the still-open rows below adapt. Uncovered floor
      // (moved placard / out-of-square wall) is reported as a void.
      const frozen = laid[RN];
      if (frozen) {
        // Voids = current carved intervals minus the frozen planks' coverage.
        const cov = frozen.pieces
          .map((p) => [p.u, p.u + p.len] as [number, number])
          .sort((a, b) => a[0] - b[0]);
        ivs.forEach(([a, c]) => {
          let cursor = a;
          for (const [s, e] of cov) {
            if (e <= a + EPS || s >= c - EPS) continue;
            const s2 = Math.max(s, a);
            if (s2 > cursor + EPS) voids.push({ name: RN, u: cursor, len: s2 - cursor, v0, w: frozen.w });
            cursor = Math.max(cursor, Math.min(e, c));
          }
          if (c > cursor + EPS) voids.push({ name: RN, u: cursor, len: c - cursor, v0, w: frozen.w });
        });
        // Accounting; feed the frozen row's real leftover off-cuts to the pool.
        const mineF: number[] = [];
        frozen.pieces.forEach((p) => {
          posed += p.len * frozen.w;
          if (p.src === 'chute') reused++;
          else fresh++;
          if (p.prod) {
            if (p.prod.lostBit) lost += p.prod.len;
            else existing.push({ ...p.prod, usedBy: null });
          }
          if (!p.first) mineF.push(p.u);
        });
        if (prev) mineF.forEach((j) => prev!.forEach((q) => (minGap = Math.min(minGap, Math.abs(j - q)))));
        if (mineF.length) prev = [...new Set(mineF)];
        if (frozen.ripped) ripLoss += ((W - frozen.w) * U) / 1e6;
        rows.push({ ...frozen, v0 });
        v = v0 + frozen.w;
        return;
      }

      const target =
        mode === 'bal'
          ? MIN + ((i * 0.6180339887) % 1) * (L - MIN)
          : (L - ((amorce + i * step) % L)) % L || L;
      const pieces: Piece[] = [];
      const mine: number[] = [];
      const ivInfo: IvInfo[] = [];
      ivs.forEach(([a, c], ivx) => {
        const total = c - a;
        const key = i + ':' + ivx;
        if (total < MIN - EPS) forced++;
        let cut: number[];
        let f: number | null = null;
        let manual = false;
        if (total <= L + EPS) {
          cut = [a, c];
        } else {
          const cand = phases(total);
          if (OV[key] != null) {
            f = fFix(OV[key], total);
            manual = true;
          } else if (cand.length) {
            let bs2 = Infinity;
            cand.forEach((x) => {
              const js: number[] = [];
              for (let j = a + x; j < c - EPS; j += L) js.push(j);
              let g = Infinity;
              if (prev) js.forEach((j) => prev!.forEach((q) => (g = Math.min(g, Math.abs(j - q)))));
              const sc = Math.abs(x - target) + (g < gapMin ? 600 : 0);
              if (sc < bs2) {
                bs2 = sc;
                f = x;
              }
            });
          } else f = Math.max(MIN, Math.min(L, target));
          cut = [a];
          for (let j = a + (f as number); j < c - EPS; j += L) cut.push(j);
          cut.push(c);
        }
        ivInfo.push({ a, c, total, f, key, manual });
        const segs = cut.length - 1;
        for (let k = 0; k < segs; k++) {
          const p = cut[k + 1] - cut[k];
          const first = k === 0;
          const last = k === segs - 1;
          posed += p * w;
          // Geometry only here; the reuse source (fresh / off-cut) is resolved
          // in phase 2 once the whole layout — and every reuse slot — is known.
          const piece: Piece = {
            u: cut[k],
            len: p,
            src: 'neuve',
            from: null,
            fromStock: false,
            first,
            last,
            segs,
            prod: null,
            iv: ivx,
          };
          pieces.push(piece);
          if (p >= L - EPS) {
            fresh++; // a full plank is always fresh, no reuse slot
          } else {
            const types: CutType[] = first && last ? ['X', 'R', 'L'] : first ? ['R'] : ['L'];
            slots.push({ piece, row: RN, need: p, types, ripped });
            if (total >= MIN - EPS) minBout = Math.min(minBout, p);
          }
          if (!first) mine.push(cut[k]);
        }
      });
      if (prev) mine.forEach((j) => prev!.forEach((q) => (minGap = Math.min(minGap, Math.abs(j - q)))));
      if (mine.length) prev = [...new Set(mine)];
      if (ripped) ripLoss += ((W - w) * U) / 1e6;
      rows.push({ v0, w, ripped, pieces, ivs: ivInfo, name: RN });
      v = v1;
    });

    // ── Phase 2: reuse resolution ───────────────────────────────────────────
    // Full off-cut log returned to the UI: the existing pool plus every leftover
    // generated as computed rows get cut.
    const cuts: Cut[] = [...existing];

    // (a) Global best-fit assignment of the EXISTING pool (stock + laid-row
    // off-cuts) to slots. Tightest fits are locked first, so a piece lands on
    // the row where it wastes least across the whole plan — never burnt early on
    // a loose fit while a snug row waits below. Ties break toward physical stock
    // to deplete real inventory first.
    const pairs: Array<{ ei: number; slot: Slot; slack: number; stock: number }> = [];
    existing.forEach((o, ei) =>
      slots.forEach((slot) => {
        if (!slot.types.includes(o.type) || o.len < slot.need - EPS) return;
        // Never rip a physical stock off-cut down for a refendu edge row: it
        // would waste the piece's width. Keep stock for full-width rows; the
        // edge row falls back to fresh planks (which get ripped anyway).
        if (o.stock && slot.ripped) return;
        pairs.push({ ei, slot, slack: o.len - slot.need, stock: o.stock ? 1 : 0 });
      }),
    );
    pairs.sort((x, y) => x.slack - y.slack || y.stock - x.stock);
    const takenE = new Set<number>();
    const slotE = new Map<Slot, number>();
    for (const pr of pairs) {
      if (takenE.has(pr.ei) || slotE.has(pr.slot)) continue;
      takenE.add(pr.ei);
      slotE.set(pr.slot, pr.ei);
    }

    // (b) Walk slots top-down. An existing piece assigned in (a) is used on its
    // slot; otherwise fall back to off-cuts generated by rows cut earlier in the
    // pass (greedy best fit). Every cut's leftover feeds `gen` for later slots.
    const gen: Cut[] = [];
    const emit = (rest: number, type: CutType, row: string, reCut = false): Cut | null => {
      if (rest >= MIN) {
        const made: Cut = { len: rest, type, fromRow: row, usedBy: null };
        if (reCut) made.reCut = true;
        cuts.push(made);
        gen.push(made);
        return made;
      }
      if (rest > EPS) {
        lost += rest;
        return { len: rest, type, lostBit: true };
      }
      return null;
    };
    for (const slot of slots) {
      const { piece, need, types, row } = slot;
      const ei = slotE.get(slot);
      if (ei != null) {
        const o = existing[ei];
        o.usedBy = row;
        piece.src = 'chute';
        piece.from = o.fromRow ?? null;
        piece.fromStock = !!o.stock;
        reused++;
        piece.prod = emit(o.len - need, 'X', row, true);
        continue;
      }
      // Best-fit among generated off-cuts already produced above this slot.
      let gi = -1;
      let gBest = Infinity;
      gen.forEach((o, i) => {
        if (o.usedBy != null || !types.includes(o.type) || o.len < need - EPS) return;
        const slack = o.len - need;
        if (slack < gBest - EPS) {
          gBest = slack;
          gi = i;
        }
      });
      if (gi >= 0) {
        const o = gen[gi];
        o.usedBy = row;
        piece.src = 'chute';
        piece.from = o.fromRow ?? null;
        reused++;
        piece.prod = emit(o.len - need, 'X', row, true);
      } else {
        fresh++;
        const kt: CutType = piece.first && piece.last ? 'R' : piece.first ? 'L' : 'R';
        piece.prod = emit(L - need, kt, row);
      }
    }

    const blockArea = blocks.reduce((a, b) => a + b.w * b.h, 0);
    const stock = cuts.filter((o) => o.usedBy === null);
    return {
      ...s,
      widths,
      rows,
      planks: fresh,
      reused,
      posed: posed / 1e6,
      notched,
      forced,
      ripLoss,
      lost,
      cuts,
      stock,
      voids,
      edge: widths.find((x) => Math.abs(x - W) > EPS) ?? W,
      surf: (s.lar * s.pro - blockArea) / 1e6,
      minBout: isFinite(minBout) ? minBout : L,
      minGap: isFinite(minGap) ? minGap : L,
    };
  }
}
