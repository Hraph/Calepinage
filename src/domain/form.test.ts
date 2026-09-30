import { describe, expect, it } from 'vitest';
import { buildSnapshot, DEFAULT_FORM, readSnapshot, rectGeometry } from './form';
import { SnapshotMigrator } from '../services/SnapshotMigrator';
import type { Snapshot } from '../types/snapshot';

const migrator = new SnapshotMigrator();

describe('snapshot geometry round-trip', () => {
  it('persists and restores an edited polygon (geo)', () => {
    const geom = rectGeometry(4000, 2500);
    geom.vertices[2] = { id: 3, x: 3200, y: 2500 }; // make it non-rectangular
    const snap = buildSnapshot(DEFAULT_FORM, [], {}, 3, {}, [], [], 1, geom);
    expect(snap.v).toBe(9);
    expect(readSnapshot(snap).geometry.vertices).toEqual(geom.vertices);
  });

  it('derives a rectangle from a pre-v5 snapshot without geo (skew → slanted wall)', () => {
    const legacy = {
      v: 4,
      f: { lar: '3000', pro: '2000', skew: '40', jeu: '8' },
      b: {},
      blocks: [],
      rowOv: {},
      laid: {},
      seq: 1,
      stock: [],
      stockSeq: 1,
    };
    const migrated = migrator.migrate(legacy) as Snapshot;
    expect(migrated.v).toBe(9);
    expect(migrated.geo).toBeUndefined();
    const { geometry } = readSnapshot(migrated);
    // The legacy `f.skew` slants the far wall (y = pro) inward on the x = 0 side.
    const expected = rectGeometry(3000, 2000);
    expected.vertices[3] = { id: 4, x: 0, y: 2000 - 40 };
    expect(geometry).toEqual(expected);
  });
});

describe('unit round-trip', () => {
  it('persists and restores the chosen unit', () => {
    const snap = buildSnapshot({ ...DEFAULT_FORM, unit: 'cm' }, [], {}, 3, {}, [], [], 1);
    expect(snap.f.unit).toBe('cm');
    expect(readSnapshot(snap).form.unit).toBe('cm');
  });

  it('defaults to mm for a pre-v7 snapshot without a unit', () => {
    const legacy = {
      v: 6,
      f: { lar: '3000', pro: '2000' },
      b: {},
      blocks: [],
      rowOv: {},
      laid: {},
      seq: 1,
      stock: [],
      stockSeq: 1,
    };
    const migrated = migrator.migrate(legacy) as Snapshot;
    expect(migrated.v).toBe(9);
    expect(readSnapshot(migrated).form.unit).toBe('mm');
  });

  it('round-trips the row shift through a snapshot (0 when absent)', () => {
    const snap = buildSnapshot({ ...DEFAULT_FORM, rowShift: 40 }, [], {}, 3, {}, [], [], 1);
    expect(readSnapshot(snap).form.rowShift).toBe(40);
    const { rowShift: _drop, ...legacyF } = snap.f as Record<string, string>;
    expect(readSnapshot({ ...snap, f: legacyF }).form.rowShift).toBe(0);
  });
});
