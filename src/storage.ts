import { $ } from './dom';
import { store } from './store';
import type { Block, RowOverrides } from './engine/types';

/** Input fields persisted verbatim (by id). */
const FIELDS = [
  'lar', 'pro', 'skew', 'jeu', 'baie', 'lameL', 'lameW', 'minL',
  'sens', 'mode', 'dec', 'amo', 'pas', 'wRow', 'wCol',
];
/** Checkbox flags persisted (by id). */
const FLAGS = ['sym', 'lbls'];
const KEY = 'calepinage-parquet-v1';

/** Current machine-snapshot version. Bump when the shape below changes. */
export const SNAPSHOT_VERSION = 1;

/** Machine-readable state round-tripped through storage and JSON export. */
export interface Snapshot {
  /** Snapshot schema version. */
  v: number;
  /** Input field values, by id. */
  f: Record<string, string>;
  /** Checkbox flag values, by id. */
  b: Record<string, boolean>;
  blocks: Block[];
  rowOv: RowOverrides;
  seq: number;
}

/** Build a snapshot of the current UI + store state. */
export const snap = (): Snapshot => ({
  v: SNAPSHOT_VERSION,
  f: Object.fromEntries(FIELDS.map((k) => [k, $(k).value])),
  b: Object.fromEntries(FLAGS.map((k) => [k, $(k).checked])),
  blocks: store.blocks,
  rowOv: store.rowOv,
  seq: store.seq,
});

/**
 * Migration steps, keyed by the version they upgrade *from*. When the schema
 * changes, add e.g. `MIGRATIONS[1] = (d) => ({ ...d, v: 2, newField: ... })`;
 * `migrateSnapshot` then chains them up to the current version.
 */
const MIGRATIONS: Record<number, (raw: Record<string, unknown>) => Record<string, unknown>> = {};

/**
 * Bring a raw, untrusted snapshot (from storage or an imported file, possibly
 * from an older or newer app version) to the current shape.
 *
 * - Older versions are stepped up through `MIGRATIONS`.
 * - Newer-than-known versions are accepted leniently: known fields are kept,
 *   so a file exported by a future version still loads what this version
 *   understands.
 * - Returns `null` when the payload carries no usable field map.
 */
export function migrateSnapshot(raw: unknown): Snapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  let doc = raw as Record<string, unknown>;
  if (!doc.f || typeof doc.f !== 'object') return null;
  let v = typeof doc.v === 'number' ? doc.v : 1;
  while (v < SNAPSHOT_VERSION && MIGRATIONS[v]) {
    doc = MIGRATIONS[v](doc);
    v = typeof doc.v === 'number' ? doc.v : v + 1;
  }
  return {
    v: SNAPSHOT_VERSION,
    f: doc.f as Record<string, string>,
    b: (doc.b as Record<string, boolean>) ?? {},
    blocks: Array.isArray(doc.blocks) ? (doc.blocks as Block[]) : [],
    rowOv: (doc.rowOv as RowOverrides) ?? {},
    seq: typeof doc.seq === 'number' ? doc.seq : 1,
  };
}

/** Apply a snapshot to the DOM inputs and the store. */
export function applySnapshot(s: Snapshot): void {
  FIELDS.forEach((k) => {
    if (s.f[k] !== undefined) $(k).value = s.f[k];
  });
  FLAGS.forEach((k) => {
    if (s.b && s.b[k] !== undefined) $(k).checked = s.b[k];
  });
  store.blocks = s.blocks;
  store.rowOv = s.rowOv;
  if (s.seq) store.seq = s.seq;
}

/** Persist a snapshot; returns a human label of where it landed, or null. */
async function put(o: Snapshot): Promise<string | null> {
  const t = JSON.stringify(o);
  try {
    if (window.storage?.set) {
      await window.storage.set(KEY, t);
      return 'espace Claude';
    }
  } catch {
    /* storage unavailable — fall through */
  }
  try {
    localStorage.setItem(KEY, t);
    return 'navigateur';
  } catch {
    /* localStorage unavailable */
  }
  return null;
}

/** Load a raw snapshot from Claude storage or localStorage. */
async function get(): Promise<unknown> {
  try {
    if (window.storage?.get) {
      const r = await window.storage.get(KEY);
      if (r?.value) return JSON.parse(r.value);
    }
  } catch {
    /* storage unavailable — fall through */
  }
  try {
    const t = localStorage.getItem(KEY);
    if (t) return JSON.parse(t);
  } catch {
    /* localStorage unavailable */
  }
  return null;
}

let saveT: ReturnType<typeof setTimeout> | undefined;

/** Debounced auto-save (600 ms). */
export function scheduleSave(): void {
  clearTimeout(saveT);
  saveT = setTimeout(async () => {
    const where = await put(snap());
    const h = new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    $('savest').textContent = where ? `Enregistré à ${h} — ${where}` : 'Sauvegarde indisponible ici';
  }, 600);
}

/** Erase the saved snapshot. */
export async function wipe(): Promise<void> {
  try {
    if (window.storage?.delete) await window.storage.delete(KEY);
  } catch {
    /* storage unavailable */
  }
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* localStorage unavailable */
  }
  $('savest').textContent = "Sauvegarde effacée — recharge la page pour repartir des valeurs d'usine";
}

/** Restore inputs, blocks and overrides from the saved snapshot. */
export async function restore(): Promise<void> {
  const snapshot = migrateSnapshot(await get());
  if (snapshot) {
    applySnapshot(snapshot);
    $('savest').textContent = 'Plan restauré depuis la sauvegarde';
  } else {
    $('savest').textContent =
      'Aucune sauvegarde — les réglages seront enregistrés à la première modification';
  }
}
