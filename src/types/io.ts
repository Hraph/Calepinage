import type { Baie, CutType } from './engine';
import type { Snapshot } from './snapshot';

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

/** Full, typed exchange document produced by `ExportService`. */
export interface ExportDocument {
  format: string;
  version: number;
  date: string;
  /** Display unit chosen in the app ('mm' | 'cm'). */
  unite: string;
  /** Unit of the numeric length values in this document (always 'mm'). */
  uniteValeurs: string;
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

/** Result of a successful import. */
export interface ImportResult {
  snapshot: Snapshot;
  /** ISO export date, when present in the document. */
  date?: string;
  /** Declared version of the source document (best-effort). */
  sourceVersion: number;
}
