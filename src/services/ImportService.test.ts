import { describe, expect, it } from 'vitest';
import { ImportError, ImportService } from './ImportService';
import { SnapshotMigrator } from './SnapshotMigrator';
import { SNAPSHOT_VERSION } from '../domain/constants';
import type { Snapshot } from '../types/snapshot';

const importer = new ImportService();
const migrator = new SnapshotMigrator();

const sampleSnapshot = (over: Partial<Snapshot> = {}): Snapshot => ({
  v: SNAPSHOT_VERSION,
  f: { lar: '3350', pro: '3530', baie: 'E', plankL: '2200', plankW: '180' },
  b: { sym: true, lbls: false },
  blocks: [{ id: 1, x: 0, y: 0, w: 600, h: 900, nm: 'Bloc' }],
  rowOv: { '0:0': [{ len: 900, touched: true }, { len: 1300, touched: false }] },
  laid: {},
  validated: [],
  seq: 4,
  stock: [{ id: 1, code: 'S01', len: 800, end: 'male' }],
  stockSeq: 2,
  ...over,
});

describe('SnapshotMigrator', () => {
  it('accepts a current snapshot and normalizes its version', () => {
    const s = migrator.migrate(sampleSnapshot());
    expect(s).not.toBeNull();
    expect(s!.v).toBe(SNAPSHOT_VERSION);
    expect(s!.blocks).toHaveLength(1);
    expect(s!.rowOv).toEqual({ '0:0': [{ len: 900, touched: true }, { len: 1300, touched: false }] });
    expect(s!.seq).toBe(4);
  });

  it('drops pre-v6 numeric row overrides (per-plank model can’t re-expand them)', () => {
    const s = migrator.migrate({
      v: 5,
      f: { lar: '3000' },
      blocks: [],
      rowOv: { '0:0': 900, '1:0': 700 },
      laid: {},
      seq: 1,
      stock: [],
      stockSeq: 1,
    });
    expect(s!.v).toBe(SNAPSHOT_VERSION);
    expect(s!.rowOv).toEqual({});
  });

  it('is lenient with a newer version: keeps known fields', () => {
    const s = migrator.migrate({ ...sampleSnapshot({ v: 99 }), unknownFutureField: 'ignored' });
    expect(s).not.toBeNull();
    expect(s!.v).toBe(SNAPSHOT_VERSION);
    expect(s!.f.lar).toBe('3350');
  });

  it('fills in defaults and runs the full v1→current chain', () => {
    const s = migrator.migrate({ v: 1, f: { lar: '3000' } });
    expect(s).not.toBeNull();
    expect(s!.b).toEqual({ minLAuto: false }); // v7→v8 pins auto off for legacy plans
    expect(s!.blocks).toEqual([]);
    expect(s!.rowOv).toEqual({});
    expect(s!.seq).toBe(1);
    expect(s!.laid).toEqual({});
    expect(s!.stock).toEqual([]);
  });

  it('migrates a v2 snapshot (no stock) by seeding an empty stock', () => {
    const s = migrator.migrate({ v: 2, f: { lar: '3000' }, blocks: [], rowOv: {}, locked: {}, seq: 3 });
    expect(s!.v).toBe(SNAPSHOT_VERSION);
    expect(s!.stock).toEqual([]);
    expect(s!.stockSeq).toBe(1);
  });

  it('migrates a v3 snapshot by dropping the old trame-key locks for laid geometry', () => {
    const s = migrator.migrate({
      v: 3,
      f: { lar: '3000' },
      blocks: [],
      rowOv: {},
      locked: { '0:0': true },
      seq: 3,
      stock: [],
      stockSeq: 1,
    });
    expect(s!.v).toBe(SNAPSHOT_VERSION);
    expect(s!.laid).toEqual({});
    expect((s as unknown as { locked?: unknown }).locked).toBeUndefined();
  });

  it('rejects a payload without a field map', () => {
    expect(migrator.migrate({ v: 1, blocks: [] })).toBeNull();
    expect(migrator.migrate(null)).toBeNull();
    expect(migrator.migrate('nope')).toBeNull();
  });
});

describe('ImportService', () => {
  it('reads the embedded machine state from a full export document', () => {
    const doc = {
      format: 'calepinage-parquet',
      version: 1,
      date: '2026-08-08T10:00:00.000Z',
      room: { width: 3350 },
      _state: sampleSnapshot(),
    };
    const res = importer.parse(JSON.stringify(doc));
    expect(res.sourceVersion).toBe(1);
    expect(res.date).toBe('2026-08-08T10:00:00.000Z');
    expect(res.snapshot.f.lar).toBe('3350');
    expect(res.snapshot.blocks).toHaveLength(1);
  });

  it('falls back to a bare snapshot at the root (legacy)', () => {
    const res = importer.parse(JSON.stringify(sampleSnapshot({ v: 1 })));
    expect(res.snapshot.f.pro).toBe('3530');
    expect(res.sourceVersion).toBe(1);
    expect(res.date).toBeUndefined();
  });

  it('imports a document declaring a future version', () => {
    const doc = { format: 'calepinage-parquet', version: 42, _state: sampleSnapshot({ v: 42 }) };
    const res = importer.parse(JSON.stringify(doc));
    expect(res.sourceVersion).toBe(42);
    expect(res.snapshot.v).toBe(SNAPSHOT_VERSION);
    expect(res.snapshot.f.plankW).toBe('180');
  });

  it('round-trips a snapshot through JSON', () => {
    const original = sampleSnapshot();
    const res = importer.parse(JSON.stringify({ _state: original }));
    expect(res.snapshot).toEqual(original);
  });

  it('throws ImportError on unreadable JSON', () => {
    expect(() => importer.parse('{ not json')).toThrow(ImportError);
  });

  it('throws ImportError when no usable state is present', () => {
    expect(() => importer.parse(JSON.stringify({ format: 'x', version: 1 }))).toThrow(ImportError);
  });
});
