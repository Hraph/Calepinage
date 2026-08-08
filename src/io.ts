import { EPS } from './engine/constants';
import { layout } from './engine/layout';
import { $, PAS } from './dom';
import { state } from './state';
import { store } from './store';
import { snap, migrateSnapshot, type Snapshot } from './storage';
import type { Baie, CutType } from './engine/types';

/** Exchange-document identity. Bump `EXPORT_VERSION` on breaking shape changes. */
export const EXPORT_FORMAT = 'calepinage-parquet';
export const EXPORT_VERSION = 1;

export interface ExportPieceInfo {
  largeur: number;
  profondeur: number;
  horsAplombMurOppose: number;
  jeuPeripherique: number;
  murBaie: Baie;
}

export interface ExportLameInfo {
  longueur: number;
  largeur: number;
  longueurMiniCoupe: number;
}

export interface ExportPoseInfo {
  sens: string;
  premierRangContre: string;
  departLongueurs: string;
  mode: string;
  /** Constant offset (mm), or null in balanced mode. */
  decalage: number | null;
  repartitionSymetrique: boolean;
  pasDeReglage: number;
}

export interface ExportBloc {
  nom: string;
  x: number;
  y: number;
  largeur: number;
  profondeur: number;
}

/** Off-cut produced when cutting a segment. */
export interface ExportOffcut {
  longueur: number;
  type: CutType;
  destination: string;
}

export interface ExportSegment {
  longueur: number;
  origine: string;
  chuteEngendree: ExportOffcut | null;
}

export interface ExportTroncon {
  longueur: number;
  /** First-piece length (position of the first joint), or null. */
  premierePiece: number | null;
  pieces: ExportSegment[];
}

export interface ExportRang {
  nom: string;
  largeur: number;
  refendu: boolean;
  ajusteManuellement: boolean;
  troncons: ExportTroncon[];
}

export interface ExportChuteLog {
  origine: string | undefined;
  longueur: number;
  type: CutType;
  recoupee: boolean;
  destination: string;
}

export interface ExportMetre {
  lamesNeuves: number;
  coupesDansChute: number;
  surfacePosee: number;
  surfaceAchetee: number;
  pertePct: number;
  chutesJamaisReutilisees: { nombre: number; metresLineaires: number };
  chutesTropCourtesMetresLineaires: number;
  decalageMiniEntreJoints: number;
  plusPetiteCoupe: number;
  rangDeRive: number;
  controleSommeRangs: string;
}

/** Full, typed exchange document produced by `buildExport()`. */
export interface ExportDocument {
  format: typeof EXPORT_FORMAT;
  version: number;
  date: string;
  piece: ExportPieceInfo;
  lame: ExportLameInfo;
  pose: ExportPoseInfo;
  blocs: ExportBloc[];
  rangs: ExportRang[];
  chutes: ExportChuteLog[];
  metre: ExportMetre;
  /** Machine state for a faithful round-trip re-import. */
  _etat: Snapshot;
}

/** Build the rich, human-readable export document for the current plan. */
export function buildExport(): ExportDocument {
  const d = layout(state(), store.blocks, store.rowOv);
  const SK2 = Math.abs(d.skew || 0);
  const S = d.rows.reduce((a, r) => a + r.w, 0);
  const achat = (d.planks * d.L * d.W) / 1e6;
  const dd = d.cuts.filter((o) => o.usedBy === null);
  const rnd = (x: number): number => Math.round(x * 10) / 10;
  const wRow = $<HTMLSelectElement>('wRow');
  const wCol = $<HTMLSelectElement>('wCol');
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    date: new Date().toISOString(),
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
      premierRangContre: wRow.options[wRow.selectedIndex].text,
      departLongueurs: wCol.options[wCol.selectedIndex].text,
      mode: d.mode === 'bal' ? 'bouts equilibres' : 'decalage constant',
      decalage: d.mode === 'bal' ? null : d.step,
      repartitionSymetrique: d.sym,
      pasDeReglage: PAS(),
    },
    blocs: store.blocks.map((b) => ({ nom: b.nm, x: b.x, y: b.y, largeur: b.w, profondeur: b.h })),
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
    _etat: snap(),
  };
}

/** Raised when an imported payload cannot be read or has no usable state. */
export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportError';
  }
}

export interface ImportResult {
  snapshot: Snapshot;
  /** ISO export date, when present in the document. */
  date?: string;
  /** Declared version of the source document (best-effort). */
  sourceVersion: number;
}

/**
 * Parse and version-migrate an exported document (or a bare snapshot).
 *
 * Pure: touches no DOM, so it is unit-testable. Throws `ImportError` on
 * unreadable JSON or a payload without a usable machine state.
 */
export function parseImport(text: string): ImportResult {
  let doc: unknown;
  try {
    doc = JSON.parse(text);
  } catch {
    throw new ImportError('JSON illisible');
  }
  if (!doc || typeof doc !== 'object') throw new ImportError('JSON illisible');
  const d = doc as Record<string, unknown>;
  // Prefer the embedded machine state; fall back to the root (bare snapshot).
  const rawState = '_etat' in d ? d._etat : doc;
  const snapshot = migrateSnapshot(rawState);
  if (!snapshot) throw new ImportError("JSON sans état importable");
  const stateVersion = (rawState as { v?: unknown })?.v;
  const sourceVersion =
    typeof d.version === 'number' ? d.version : typeof stateVersion === 'number' ? stateVersion : 1;
  const date = typeof d.date === 'string' ? d.date : undefined;
  return { snapshot, date, sourceVersion };
}
