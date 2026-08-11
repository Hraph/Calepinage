import { EPS } from '../domain/constants';
import { buildSnapshot } from '../domain/form';
import type { Block, LayoutResult, Row, RowOverrides, StockCut } from '../types/engine';
import type { PlanForm } from '../types/form';
import type { StoredGeometry } from '../types/geometry';
import type { ExportDocument } from '../types/io';

/** Builds the rich, human-readable exchange document for a computed plan. */
export class ExportService {
  static readonly FORMAT = 'calepinage-parquet';
  static readonly VERSION = 1;

  build(
    form: PlanForm,
    d: LayoutResult,
    blocks: Block[],
    rowOv: RowOverrides,
    seq: number,
    laid: Record<string, Row>,
    validated: string[],
    date: string,
    stock: StockCut[] = [],
    stockSeq = 1,
    geometry?: StoredGeometry,
  ): ExportDocument {
    const S = d.rows.reduce((a, r) => a + r.w, 0);
    const purchased = (d.planks * d.L * d.W) / 1e6;
    const dd = d.cuts.filter((o) => o.usedBy === null);
    const rnd = (x: number): number => Math.round(x * 10) / 10;
    const uH = d.uHoriz;
    const wRowTexts = [uH ? 'Haut' : 'Gauche', uH ? 'Bas' : 'Droite'];
    const wColTexts = [uH ? 'Gauche' : 'Droite', uH ? 'Droite' : 'Gauche'];
    return {
      format: ExportService.FORMAT,
      version: ExportService.VERSION,
      date,
      // All lengths in the human-readable export stay in millimetres;
      // `unit` just records the display unit chosen in the app.
      unit: form.unit,
      valueUnit: 'mm',
      room: {
        width: d.roomW,
        depth: d.roomD,
        perimeterGap: d.gap,
      },
      plank: { length: d.L, width: d.W, minCutLength: d.MIN },
      laying: {
        firstRowAgainst: wRowTexts[d.flipV ? 1 : 0],
        lengthsStart: wColTexts[d.flipU ? 1 : 0],
        mode: d.mode === 'bal' ? 'bouts equilibres' : 'decalage constant',
        offset: d.mode === 'bal' ? null : d.step,
        symmetricDistribution: d.sym,
        adjustmentStep: form.adjustStep,
      },
      blocks: blocks.map((b) => ({ name: b.nm, x: b.x, y: b.y, width: b.w, depth: b.h })),
      rows: d.rows.map((r) => ({
        name: r.name,
        width: rnd(r.w),
        ripped: r.ripped,
        manuallyAdjusted: r.ivs.some((o) => o.manual),
        intervals: r.ivs.map((iv, ix) => ({
          length: rnd(iv.total),
          firstPiece: iv.f === null ? null : rnd(iv.f),
          pieces: r.pieces
            .filter((p) => p.iv === ix)
            .map((p) => ({
              length: rnd(p.len),
              origin: p.src === 'offcut' ? 'chute ' + p.from : p.len >= d.L - EPS ? 'lame entiere' : 'lame neuve',
              offcutProduced: p.prod
                ? {
                    length: rnd(p.prod.len),
                    type: p.prod.type,
                    destination: p.prod.lostBit ? 'trop courte' : p.prod.usedBy || 'jamais utilisee',
                  }
                : null,
            })),
        })),
      })),
      offcuts: d.cuts.map((o) => ({
        origin: o.fromRow,
        length: rnd(o.len),
        type: o.type,
        reCut: !!o.reCut,
        destination: o.usedBy || 'stock',
      })),
      takeoff: {
        newPlanks: d.planks,
        cutsFromOffcuts: d.reused,
        laidArea: +d.posed.toFixed(3),
        purchasedArea: +purchased.toFixed(3),
        wastePct: +((100 * (purchased - d.posed)) / purchased).toFixed(1),
        unusedOffcuts: {
          count: dd.length,
          linearMeters: +(dd.reduce((a, o) => a + o.len, 0) / 1000).toFixed(2),
        },
        tooShortOffcutsLinearMeters: +(d.lost / 1000).toFixed(2),
        minJointStagger: Math.round(d.minGap),
        smallestCut: Math.round(d.minBout),
        edgeRowWidth: rnd(d.edge),
        rowSumCheck: `${Math.round(S)} + ${2 * d.gap} = ${Math.round(S + 2 * d.gap)}`,
      },
      _state: buildSnapshot(form, blocks, rowOv, seq, laid, validated, stock, stockSeq, geometry),
    };
  }
}
