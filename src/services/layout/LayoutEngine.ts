import { EPS, MIN_TRIM, layPlankFaces } from '../../domain/constants';
import { bandIntervals } from '../../domain/geometry';
import { plankShape } from '../../domain/plankShape';
import { evaluate } from '../../domain/ivOverride';
import { resolveReuse } from './reuseResolver';
import type {
  Block,
  Cut,
  EngineState,
  IvInfo,
  LayoutResult,
  Piece,
  Row,
  RowOverrides,
  Slot,
  VoidRect,
} from '../../types/engine';

/**
 * Calepinage engine — pure domain service.
 *
 * Computes the row distribution, end-joint pattern, cuts and off-cut reuse for a
 * given room. `compute` is pure: all inputs are parameters, no side effects.
 */
export class LayoutEngine {
  /**
   * @param s      room and laying state
   * @param blocks placards and setbacks
   * @param OV     manual pattern overrides, keyed by "row:interval"
   * @param seed   physical off-cuts owned by the user; assigned by best global
   *               fit across all still-computed rows (not the frozen, laid ones)
   * @param laid   frozen geometry of laid ("posé") rows, keyed by row name; these
   *               rows are replayed as-is instead of recomputed
   * @param validated  names of rows validated as laid by hand but stock-neutral:
   *               computed & rendered (planks count as fresh), but they neither
   *               consume the reuse pool nor feed their own off-cuts back into it
   */
  compute(
    s: EngineState,
    blocks: Block[],
    OV: RowOverrides = {},
    seed: Cut[] = [],
    laid: Record<string, Row> = {},
    validated: Set<string> = new Set(),
  ): LayoutResult {
    const { L, W, U, V, gap, uHoriz, sym, mode, step, seed: patternSeed, flipU, flipV, MIN, polyLay } = s;
    const { originX, originY } = s;
    const gapMin = 2 * W;
    // Rows tile the full V; an out-of-square wall is expressed by the polygon
    // (`polyLay`) and clipped per row via `bandIntervals`, not by narrowing rows.
    const Vw = V;
    const n = Math.floor(Vw / W);
    const rest = Vw - n * W;
    const widths: number[] =
      rest < EPS
        ? Array(n).fill(W)
        : sym
          ? [(W + rest) / 2, ...Array(Math.max(n - 1, 0)).fill(W), (W + rest) / 2]
          : [...Array(n).fill(W), rest];

    // Blocks projected into the (u, v) laying frame — normalised by the polygon
    // origin so they line up with `polyLay` (which starts at the bbox min).
    const bs = blocks.map((b) => {
      const bx = b.x - originX;
      const by = b.y - originY;
      const ax = (uHoriz ? bx : by) - gap;
      const av = (uHoriz ? by : bx) - gap;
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
        // be a usable interval (>= MIN) that is itself worth cutting.
        if (e < EPS || (e >= MIN && worthCutting(e))) o.push(f);
      }
      return o;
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

    // Reuse slots (resolved in phase 2 by `resolveReuse`): every non-full piece
    // of a computed row.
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
      // Stock-neutral validated row: its planks still count as fresh (below), but
      // they create no reuse slot and produce no off-cut, so the pool is untouched.
      const neutral = validated.has(RN);
      // Row coverage carved from the room polygon (a rectangle yields [[0, U]]),
      // then pillars carve their full-span footprint out of it.
      let ivs: Array<[number, number]> = bandIntervals(polyLay, v0, v1, U);
      // Polygon wall spans at the centreline BEFORE block carving — their ends
      // are the real walls (block edges, carved below, never become bevels).
      const wallSpans = ivs.map((s2) => [...s2] as [number, number]);
      // Placards that poke into this row without spanning its full width: they do
      // NOT carve the row, so planks run over them and get NOTCHED. Collected here
      // to count each notched plank (not the row) once the pieces are known.
      const partBlocks: Array<{ u0: number; u1: number }> = [];
      bs.forEach((b) => {
        const full = b.v0 <= v0 + EPS && b.v1 >= v1 - EPS;
        if (b.v0 < v1 - EPS && b.v1 > v0 + EPS && b.u0 < U - EPS && b.u1 > EPS && !full)
          partBlocks.push({ u0: b.u0, u1: b.u1 });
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
      // A plank is notched when a partial placard overlaps its u-span.
      const notchedBy = (u: number, len: number): boolean =>
        partBlocks.some((pb) => pb.u1 > u + EPS && pb.u0 < u + len - EPS);

      // Bevelled cuts. A boundary plank whose end wall is slanted gets an angled
      // (miter) end: we read the wall coverage at the row's v0 and v1 borders (not
      // just the centreline) so the end edge's shift top-to-bottom gives the cut
      // angle. The plank is rendered by OVERSHOOTING to the furthest reach and
      // letting the floor clipPath trim the exact shape — so any corner/notch
      // fills with no gap, while the popover reads the shift for the bevel angle.
      const ends0 = bandIntervals(polyLay, v0, v0, U).flat();
      const ends1 = bandIntervals(polyLay, v1, v1, U).flat();
      const onWall = (x: number): boolean =>
        wallSpans.some(([a2, c2]) => Math.abs(a2 - x) < EPS || Math.abs(c2 - x) < EPS);
      const nearU = (arr: number[], x: number): number =>
        arr.length ? arr.reduce((b, u2) => (Math.abs(u2 - x) < Math.abs(b - x) ? u2 : b), arr[0]) : x;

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
          if (notchedBy(p.u, p.len)) notched++;
          if (p.src === 'offcut') reused++;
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
          : (L - ((patternSeed + i * step) % L)) % L || L;
      const pieces: Piece[] = [];
      const mine: number[] = [];
      const ivInfo: IvInfo[] = [];
      ivs.forEach(([a, c], ivx) => {
        const total = c - a;
        const key = i + ':' + ivx;
        if (total < MIN - EPS) forced++;
        // Where this interval's ends meet the wall, read at the row's v0 and v1
        // borders (not just the centreline). `onWall` excludes block edges.
        const aWall = onWall(a);
        const cWall = onWall(c);
        const aC0 = aWall ? nearU(ends0, a) : a;
        const aC1 = aWall ? nearU(ends1, a) : a;
        const cC0 = cWall ? nearU(ends0, c) : c;
        const cC1 = cWall ? nearU(ends1, c) : c;
        // A boundary plank ALWAYS reaches its wall (no triangular gap): we carry
        // the top/bottom wall crossings so the end edge's shift gives the bevel
        // angle, and the renderer OVERSHOOTS to the furthest wall reach, letting
        // the floor clipPath trim the exact shape — filling any pentagon/notch.
        const startMoves = aWall && (Math.abs(aC0 - a) > EPS || Math.abs(aC1 - a) > EPS);
        const endMoves = cWall && (Math.abs(cC0 - c) > EPS || Math.abs(cC1 - c) > EPS);
        // Per-plank lengths for the interval. An override lays explicit lengths
        // verbatim; otherwise the auto trame picks a first joint and full planks.
        let lens: number[];
        let touched: boolean[];
        let f: number | null = null;
        let manual = false;
        const ovPieces = OV[key];
        if (ovPieces && ovPieces.length) {
          lens = ovPieces.map((p) => p.len);
          touched = ovPieces.map((p) => p.touched);
          manual = true;
          f = lens[0];
        } else if (total <= L + EPS) {
          lens = [total];
          touched = [false];
        } else {
          const cand = phases(total);
          if (cand.length) {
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
          const auto = [a];
          for (let j = a + (f as number); j < c - EPS; j += L) auto.push(j);
          auto.push(c);
          lens = auto.slice(1).map((x, idx) => x - auto[idx]);
          touched = lens.map(() => false);
        }

        // Cumulative offsets from `a`. The last offset may fall short of `c`
        // (under-fill → red void) or run past it (over-fill → overflow), both
        // only reachable via an override.
        const cut = [a];
        for (const len of lens) cut.push(cut[cut.length - 1] + len);
        const { gap, overflow } = evaluate(lens, total);
        if (gap > EPS) voids.push({ name: RN, u: cut[cut.length - 1], len: gap, v0, w });

        ivInfo.push({ a, c, total, f, key, manual, lens, touched, gap, overflow });
        const segs = cut.length - 1;
        for (let k = 0; k < segs; k++) {
          const p = lens[k];
          const first = k === 0;
          const last = k === segs - 1;
          // Bevel corners = the true wall crossings at v0/v1 (a wall start applies
          // to the first piece, a wall end to the last; interior joints stay
          // vertical). The renderer overshoots them to fill; the popover reads the
          // edge shift for the angle.
          const wallStart = first && startMoves;
          const wallEnd = last && endMoves;
          const s0 = wallStart ? aC0 : cut[k];
          const s1 = wallStart ? aC1 : cut[k];
          const e0 = wallEnd ? cC0 : cut[k + 1];
          const e1 = wallEnd ? cC1 : cut[k + 1];
          const bevel = wallStart || wallEnd ? { s0, s1, e0, e1 } : undefined;
          // Count only floor actually covered — an overflow piece past the wall
          // must not inflate `posed`/`surf`. Centreline length is the honest
          // measure (a bevel's two edges average to it; an overshoot must not be
          // counted), so use it uniformly.
          posed += Math.max(0, Math.min(cut[k + 1], c) - cut[k]) * w;
          // Geometry only here; the reuse source (fresh / off-cut) is resolved
          // in phase 2 once the whole layout — and every reuse slot — is known.
          const piece: Piece = {
            u: cut[k],
            len: p,
            src: 'new',
            from: null,
            fromStock: false,
            first,
            last,
            segs,
            faces: layPlankFaces(first, last, flipU, flipV, uHoriz),
            prod: null,
            iv: ivx,
            ...(bevel ? { bevel } : {}),
          };
          pieces.push(piece);
          if (notchedBy(cut[k], p)) notched++;
          if (neutral || p >= L - EPS) {
            // Full plank, or any plank of a validated (stock-neutral) row: fresh,
            // no reuse slot. A neutral cut plank keeps `prod: null` — its off-cut
            // is handled by hand, off the app's books.
            fresh++;
          } else {
            const role = first && last ? 'single' : first ? 'first' : 'last';
            slots.push({ piece, row: RN, need: p, role, ivKey: key, ripped });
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

    // ── Phase 2: reuse resolution (see `resolveReuse`) ──────────────────────
    // Assigns the existing pool + generated off-cuts to the reuse slots, picks
    // each interval's end direction, and stamps every piece's end profiles.
    const { cuts, reused: reused2, fresh: fresh2, lost: lost2 } = resolveReuse(
      slots,
      existing,
      L,
      MIN,
      s.avoidSelfReuse,
    );
    reused += reused2;
    fresh += fresh2;
    lost += lost2;

    // Post-pass: compute each piece's render+measurement geometry once, for BOTH
    // freshly-computed pieces and frozen-replayed (laid) ones — so the views read
    // `piece.cut`/`piece.faces` instead of re-deriving them. Runs after phase 2
    // (which stamps reuse profiles on the piece objects in place) and copies frozen
    // pieces defensively — they come from a persisted snapshot shared by reference,
    // and both `cut` and `faces` are derived, never trusted from storage.
    rows.forEach((r) => {
      r.pieces = r.pieces.map((p) => ({
        ...p,
        cut: plankShape(p, r, polyLay, V, W) ?? undefined,
        faces: layPlankFaces(p.first, p.last, flipU, flipV, uHoriz),
      }));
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
      surf: (s.surfGross - blockArea) / 1e6,
      minBout: isFinite(minBout) ? minBout : L,
      minGap: isFinite(minGap) ? minGap : L,
    };
  }
}
