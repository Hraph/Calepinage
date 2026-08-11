import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import { SnapshotMigrator } from './SnapshotMigrator';
import type { Snapshot } from '../types/snapshot';

/**
 * Encodes/decodes a full plan snapshot into a shareable URL fragment.
 *
 * The snapshot JSON is compressed with lz-string (URL-safe output) and carried
 * in the location hash (`#p=…`) so it never reaches the server and doesn't
 * interfere with the app's path routing. Decoding reuses `SnapshotMigrator`,
 * so links produced by older app versions still open.
 */

const HASH_KEY = 'p';
const migrator = new SnapshotMigrator();

/** Snapshot → compressed, URL-safe fragment payload. */
export function encodeSnapshot(s: Snapshot): string {
  return compressToEncodedURIComponent(JSON.stringify(s));
}

/** A full shareable URL: the current location (sans hash) + `#p=…`. */
export function buildShareUrl(s: Snapshot): string {
  const base = window.location.href.split('#')[0];
  return `${base}#${HASH_KEY}=${encodeSnapshot(s)}`;
}

/** Decompress + parse + version-migrate. Returns null on any unreadable input. */
export function decodeSnapshot(param: string): Snapshot | null {
  try {
    const json = decompressFromEncodedURIComponent(param);
    if (!json) return null;
    return migrator.migrate(JSON.parse(json));
  } catch {
    return null;
  }
}

/** Reads the snapshot carried in `window.location.hash`, or null if absent. */
export function readSnapshotFromLocation(): Snapshot | null {
  const hash = window.location.hash.replace(/^#/, '');
  const param = new URLSearchParams(hash).get(HASH_KEY);
  return param ? decodeSnapshot(param) : null;
}

/** Strips the `#p=…` fragment from the address bar without reloading. */
export function clearShareHash(): void {
  history.replaceState(null, '', window.location.href.split('#')[0]);
}
