import { SnapshotMigrator } from './SnapshotMigrator';
import type { Snapshot } from '../types/snapshot';

/** Persists a snapshot to Claude storage or localStorage, and reads it back. */
export class StorageService {
  private readonly migrator = new SnapshotMigrator();

  constructor(private readonly key = 'calepinage-parquet-v1') {}

  /** Persist a snapshot; returns a human label of where it landed, or null. */
  async save(o: Snapshot): Promise<string | null> {
    const t = JSON.stringify(o);
    try {
      if (window.storage?.set) {
        await window.storage.set(this.key, t);
        return 'espace Claude';
      }
    } catch {
      /* storage unavailable — fall through */
    }
    try {
      localStorage.setItem(this.key, t);
      return 'navigateur';
    } catch {
      /* localStorage unavailable */
    }
    return null;
  }

  /** Load and migrate the saved snapshot, or null when none is usable. */
  async load(): Promise<Snapshot | null> {
    return this.migrator.migrate(await this.readRaw());
  }

  /** Erase the saved snapshot. */
  async wipe(): Promise<void> {
    try {
      if (window.storage?.delete) await window.storage.delete(this.key);
    } catch {
      /* storage unavailable */
    }
    try {
      localStorage.removeItem(this.key);
    } catch {
      /* localStorage unavailable */
    }
  }

  private async readRaw(): Promise<unknown> {
    try {
      if (window.storage?.get) {
        const r = await window.storage.get(this.key);
        if (r?.value) return JSON.parse(r.value);
      }
    } catch {
      /* storage unavailable — fall through */
    }
    try {
      const t = localStorage.getItem(this.key);
      if (t) return JSON.parse(t);
    } catch {
      /* localStorage unavailable */
    }
    return null;
  }
}
