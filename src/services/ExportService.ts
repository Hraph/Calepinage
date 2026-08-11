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
    const SK2 = Math.abs(d.skew || 0);
    const S = d.rows.reduce((a, r) => a + r.w, 0);
    const achat = (d.planks * d.L * d.W) / 1e6;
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
      // `unite` just records the display unit chosen in the app.
      unite: form.unit,
      uniteValeurs: 'mm',
      piece: {
        largeur: d.lar,
        profondeur: d.pro,
        horsAplombMurOppose: d.skew,
        jeuPeripherique: d.jeu,
        murBaie: d.baie,
      },
      lame: { longueur: d.L, largeur: d.W, longueurMiniCoupe: d.MIN },
      pose: {
        sens: d.sens === 'perp' ? 'perpendiculaire a la baie' : 'parallele a la baie',
        premierRangContre: wRowTexts[form.wRow === '1' ? 1 : 0],
        departLongueurs: wColTexts[form.wCol === '1' ? 1 : 0],
        mode: d.mode === 'bal' ? 'bouts equilibres' : 'decalage constant',
        decalage: d.mode === 'bal' ? null : d.step,
        repartitionSymetrique: d.sym,
        pasDeReglage: form.pas,
      },
      blocs: blocks.map((b) => ({ nom: b.nm, x: b.x, y: b.y, largeur: b.w, profondeur: b.h })),
      rangs: d.rows.map((r) => ({
        nom: r.name,
        largeur: rnd(r.w),
        refendu: r.ripped,
        ajusteManuellement: r.ivs.some((o) => o.manual),
        troncons: r.ivs.map((iv, ix) => ({
          longueur: rnd(iv.total),
          premierePiece: iv.f === null ? null : rnd(iv.f),
          pieces: r.pieces
            .filter((p) => p.iv === ix)
            .map((p) => ({
              longueur: rnd(p.len),
              origine: p.src === 'chute' ? 'chute ' + p.from : p.len >= d.L - EPS ? 'lame entiere' : 'lame neuve',
              chuteEngendree: p.prod
                ? {
                    longueur: rnd(p.prod.len),
                    type: p.prod.type,
                    destination: p.prod.lostBit ? 'trop courte' : p.prod.usedBy || 'jamais utilisee',
                  }
                : null,
            })),
        })),
      })),
      chutes: d.cuts.map((o) => ({
        origine: o.fromRow,
        longueur: rnd(o.len),
        type: o.type,
        recoupee: !!o.reCut,
        destination: o.usedBy || 'stock',
      })),
      metre: {
        lamesNeuves: d.planks,
        coupesDansChute: d.reused,
        surfacePosee: +d.posed.toFixed(3),
        surfaceAchetee: +achat.toFixed(3),
        pertePct: +((100 * (achat - d.posed)) / achat).toFixed(1),
        chutesJamaisReutilisees: {
          nombre: dd.length,
          metresLineaires: +(dd.reduce((a, o) => a + o.len, 0) / 1000).toFixed(2),
        },
        chutesTropCourtesMetresLineaires: +(d.lost / 1000).toFixed(2),
        decalageMiniEntreJoints: Math.round(d.minGap),
        plusPetiteCoupe: Math.round(d.minBout),
        rangDeRive: rnd(d.edge),
        controleSommeRangs: `${Math.round(S)} + ${2 * d.jeu} + ${SK2} = ${Math.round(S + 2 * d.jeu + SK2)}`,
      },
      _etat: buildSnapshot(form, blocks, rowOv, seq, laid, validated, stock, stockSeq, geometry),
    };
  }
}
