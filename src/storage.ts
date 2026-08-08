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

interface Snapshot {
  v: number;
  f: Record<string, string>;
  b: Record<string, boolean>;
  blocks: Block[];
  rowOv: RowOverrides;
  seq: number;
}

const snap = (): Snapshot => ({
  v: 1,
  f: Object.fromEntries(FIELDS.map((k) => [k, $(k).value])),
  b: Object.fromEntries(FLAGS.map((k) => [k, $(k).checked])),
  blocks: store.blocks,
  rowOv: store.rowOv,
  seq: store.seq,
});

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

/** Load a snapshot from Claude storage or localStorage. */
async function get(): Promise<Snapshot | null> {
  try {
    if (window.storage?.get) {
      const r = await window.storage.get(KEY);
      if (r?.value) return JSON.parse(r.value) as Snapshot;
    }
  } catch {
    /* storage unavailable — fall through */
  }
  try {
    const t = localStorage.getItem(KEY);
    if (t) return JSON.parse(t) as Snapshot;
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

/** Restore inputs, blocks and overrides from a saved snapshot. */
export async function restore(): Promise<void> {
  const d = await get();
  if (d && d.f) {
    FIELDS.forEach((k) => {
      if (d.f[k] !== undefined) $(k).value = d.f[k];
    });
    FLAGS.forEach((k) => {
      if (d.b && d.b[k] !== undefined) $(k).checked = d.b[k];
    });
    if (Array.isArray(d.blocks)) store.blocks = d.blocks;
    if (d.rowOv) store.rowOv = d.rowOv;
    if (d.seq) store.seq = d.seq;
    $('savest').textContent = 'Plan restauré depuis la sauvegarde';
  } else {
    $('savest').textContent =
      'Aucune sauvegarde — les réglages seront enregistrés à la première modification';
  }
}
