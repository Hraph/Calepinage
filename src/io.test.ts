import { describe, expect, it } from 'vitest';
import { ImportError, parseImport } from './io';
import { migrateSnapshot, SNAPSHOT_VERSION, type Snapshot } from './storage';

const sampleSnapshot = (over: Partial<Snapshot> = {}): Snapshot => ({
  v: SNAPSHOT_VERSION,
  f: { lar: '3350', pro: '3530', baie: 'E', lameL: '2200', lameW: '180' },
  b: { sym: true, lbls: false },
  blocks: [{ id: 1, x: 0, y: 0, w: 600, h: 900, nm: 'Bloc' }],
  rowOv: { '0:0': 900 },
  seq: 4,
  ...over,
});

describe('migrateSnapshot', () => {
  it('accepts a current snapshot and normalizes its version', () => {
    const s = migrateSnapshot(sampleSnapshot());
    expect(s).not.toBeNull();
    expect(s!.v).toBe(SNAPSHOT_VERSION);
    expect(s!.blocks).toHaveLength(1);
    expect(s!.rowOv).toEqual({ '0:0': 900 });
    expect(s!.seq).toBe(4);
  });

  it('is lenient with a newer version: keeps known fields', () => {
    const future = { ...sampleSnapshot({ v: 99 }), unknownFutureField: 'ignored' };
    const s = migrateSnapshot(future);
    expect(s).not.toBeNull();
    expect(s!.v).toBe(SNAPSHOT_VERSION); // clamped to what we understand
    expect(s!.f.lar).toBe('3350');
  });

  it('fills in defaults for missing optional fields', () => {
    const s = migrateSnapshot({ v: 1, f: { lar: '3000' } });
    expect(s).not.toBeNull();
    expect(s!.b).toEqual({});
    expect(s!.blocks).toEqual([]);
    expect(s!.rowOv).toEqual({});
    expect(s!.seq).toBe(1);
  });

  it('rejects a payload without a field map', () => {
    expect(migrateSnapshot({ v: 1, blocks: [] })).toBeNull();
    expect(migrateSnapshot(null)).toBeNull();
    expect(migrateSnapshot('nope')).toBeNull();
  });
});

describe('parseImport', () => {
  it('reads the embedded machine state from a full export document', () => {
    const doc = {
      format: 'calepinage-parquet',
      version: 1,
      date: '2026-08-08T10:00:00.000Z',
      piece: { largeur: 3350 },
      _etat: sampleSnapshot(),
    };
    const res = parseImport(JSON.stringify(doc));
    expect(res.sourceVersion).toBe(1);
    expect(res.date).toBe('2026-08-08T10:00:00.000Z');
    expect(res.snapshot.f.lar).toBe('3350');
    expect(res.snapshot.blocks).toHaveLength(1);
  });

  it('falls back to a bare snapshot at the root (legacy)', () => {
    const res = parseImport(JSON.stringify(sampleSnapshot({ v: 1 })));
    expect(res.snapshot.f.pro).toBe('3530');
    expect(res.sourceVersion).toBe(1);
    expect(res.date).toBeUndefined();
  });

  it('imports a document declaring a future version', () => {
    const doc = { format: 'calepinage-parquet', version: 42, _etat: sampleSnapshot({ v: 42 }) };
    const res = parseImport(JSON.stringify(doc));
    expect(res.sourceVersion).toBe(42);
    expect(res.snapshot.v).toBe(SNAPSHOT_VERSION);
    expect(res.snapshot.f.lameW).toBe('180');
  });

  it('round-trips a snapshot through JSON', () => {
    const original = sampleSnapshot();
    const res = parseImport(JSON.stringify({ _etat: original }));
    expect(res.snapshot).toEqual(original);
  });

  it('throws ImportError on unreadable JSON', () => {
    expect(() => parseImport('{ not json')).toThrow(ImportError);
  });

  it('throws ImportError when no usable state is present', () => {
    expect(() => parseImport(JSON.stringify({ format: 'x', version: 1 }))).toThrow(ImportError);
  });
});
