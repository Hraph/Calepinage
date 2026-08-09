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
   * @param seed   physical off-cuts owned by the user; reused first by the rows
   *               that are still being computed (not the frozen, laid ones)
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

    // Off-cuts: a single machined end. 'R' = intact downstream tongue (starts a
    // row), 'L' = intact upstream groove (finishes a row), 'X' = two raw ends.
    // Seeded with the user's physical stock (copied defensively — `compute`
    // stays pure and never mutates the caller's objects between recomputes).
    const cuts: Cut[] = seed.map((c) => ({ ...c })); // off-cut log

    // Accumulators (declared before `pick`, which writes `lost` via closure).
    let fresh = 0;
    let reused = 0;
    let minBout = Infinity;
    let minGap = Infinity;
    let posed = 0;
    let notched = 0;
    let forced = 0;
    let ripLoss = 0;
    let lost = 0;

    const pick = (
      types: CutType[],
      need: number,
      row: string,
    ): { o: Cut; made: Cut | null } | null => {
      // Best fit wins across every source (physical stock, off-cuts from laid
      // rows, off-cuts from computed rows): the smallest sufficient piece is
      // used so a longer one never displaces a better-adapted, already-existing
      // off-cut. Ties break toward physical stock, to deplete real inventory.
      let bi = -1;
      let bBest = Infinity;
      cuts.forEach((o, i) => {
        if (o.usedBy !== null || !types.includes(o.type) || o.len < need - EPS) return;
        const slack = o.len - need;
        if (bi < 0 || slack < bBest - EPS) {
          bBest = slack;
          bi = i;
        } else if (slack <= bBest + EPS && o.stock && !cuts[bi].stock) {
          bBest = slack;
          bi = i;
        }
      });
      if (bi < 0) return null;
      const o = cuts[bi];
      o.usedBy = row;
      const rest = o.len - need;
      let made: Cut | null = null;
      if (rest >= MIN) {
        made = { len: rest, type: 'X', fromRow: row, usedBy: null, reCut: true };
        cuts.push(made);
      } else if (rest > EPS) {
        lost += rest;
        made = { len: rest, type: 'X', lostBit: true };
      }
      return { o, made };
    };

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
            else cuts.push({ ...p.prod, usedBy: null });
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
          let src: Piece['src'] = 'neuve';
          let from: string | null = null;
          let fromStock = false;
          let prod: Cut | null = null;
          if (p >= L - EPS) fresh++;
          else {
            const keep = (t: CutType) => {
              const rest = L - p;
              if (rest >= MIN) {
                prod = { len: rest, type: t, fromRow: RN, usedBy: null };
                cuts.push(prod);
              } else if (rest > EPS) {
                lost += rest;
                prod = { len: rest, type: t, lostBit: true };
              }
            };
            let g0: { o: Cut; made: Cut | null } | null = null;
            if (first && last) g0 = pick(['X', 'R', 'L'], p, RN);
            else if (first) g0 = pick(['R'], p, RN);
            else if (last) g0 = pick(['L'], p, RN);
            const o = g0 && g0.o;
            if (o) {
              src = 'chute';
              from = o.fromRow ?? null;
              fromStock = !!o.stock;
              reused++;
              prod = g0!.made;
            } else {
              fresh++;
              keep(first && last ? 'R' : first ? 'L' : 'R');
            }
            if (total >= MIN - EPS) minBout = Math.min(minBout, p);
          }
          pieces.push({ u: cut[k], len: p, src, from, fromStock, first, last, segs, prod, iv: ivx });
          if (!first) mine.push(cut[k]);
        }
      });
      if (prev) mine.forEach((j) => prev!.forEach((q) => (minGap = Math.min(minGap, Math.abs(j - q)))));
      if (mine.length) prev = [...new Set(mine)];
      if (ripped) ripLoss += ((W - w) * U) / 1e6;
      rows.push({ v0, w, ripped, pieces, ivs: ivInfo, name: RN });
      v = v1;
    });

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
