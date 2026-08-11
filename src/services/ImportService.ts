import { SnapshotMigrator } from './SnapshotMigrator';
import type { ImportResult } from '../types/io';

/** Raised when an imported payload cannot be read or has no usable state. */
export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportError';
  }
}

/** Parses and version-migrates an exported document (or a bare snapshot). */
export class ImportService {
  private readonly migrator = new SnapshotMigrator();

  /**
   * Pure: touches no DOM. Throws `ImportError` on unreadable JSON or a payload
   * without a usable machine state.
   */
  parse(text: string): ImportResult {
    let doc: unknown;
    try {
      doc = JSON.parse(text);
    } catch {
      throw new ImportError('JSON illisible');
    }
    if (!doc || typeof doc !== 'object') throw new ImportError('JSON illisible');
    const d = doc as Record<string, unknown>;
    // Prefer the embedded machine state; fall back to the root (bare snapshot).
    // `_state` is the current key; `_etat` is accepted for pre-EN-rename exports.
    const rawState = '_state' in d ? d._state : '_etat' in d ? d._etat : doc;
    const snapshot = this.migrator.migrate(rawState);
    if (!snapshot) throw new ImportError('JSON sans état importable');
    const stateVersion = (rawState as { v?: unknown })?.v;
    const sourceVersion =
      typeof d.version === 'number' ? d.version : typeof stateVersion === 'number' ? stateVersion : 1;
    const date = typeof d.date === 'string' ? d.date : undefined;
    return { snapshot, date, sourceVersion };
  }
}
