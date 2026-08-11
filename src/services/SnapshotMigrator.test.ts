import { describe, expect, it } from 'vitest';
import { SnapshotMigrator } from './SnapshotMigrator';
import { SNAPSHOT_VERSION } from '../domain/constants';

const migrator = new SnapshotMigrator();

/**
 * A v8 (pre-English) snapshot with every French code identifier the v8→v9 step
 * must translate: form field keys in `f`, the enum VALUES frozen inside a `laid`
 * row's piece (`src`, per-face `kind`/`face`) and the physical `stock` end.
 */
const oldSnap = {
  v: 8,
  f: { jeu: '8', lameL: '2200', lameW: '180', amo: '0', pas: '5', dec: '0.3333', mode: 'bal', minL: '300', unit: 'mm' },
  b: { sym: true, lbls: false, avoidSelfReuse: true, minLAuto: false },
  blocks: [],
  rowOv: {},
  laid: {
    R01: {
      name: 'R01',
      v0: 0,
      w: 180,
      ripped: false,
      ivs: [],
      pieces: [
        {
          u: 0,
          len: 2200,
          src: 'chute',
          from: 'R00',
          first: true,
          last: true,
          segs: 1,
          iv: 0,
          prod: null,
          faces: {
            top: { kind: 'court', compass: 'N', face: 'femelle' },
            bottom: { kind: 'court', compass: 'S', face: 'mâle' },
            left: { kind: 'long', compass: 'W', face: 'femelle' },
            right: { kind: 'long', compass: 'E', face: 'mâle' },
          },
        },
      ],
    },
  },
  validated: [],
  seq: 2,
  stock: [{ id: 1, code: 'S01', len: 800, end: 'femelle' }],
  stockSeq: 2,
};

describe('SnapshotMigrator — v8 → v9 French→English rename', () => {
  it('renames the form field keys and drops the French ones', () => {
    const s = migrator.migrate(oldSnap)!;
    expect(s).not.toBeNull();
    expect(s.v).toBe(SNAPSHOT_VERSION); // 9

    // New English keys carry the old values…
    expect(s.f.gap).toBe('8');
    expect(s.f.plankL).toBe('2200');
    expect(s.f.plankW).toBe('180');
    expect(s.f.seed).toBe('0');
    expect(s.f.adjustStep).toBe('5');
    expect(s.f.offsetFrac).toBe('0.3333');
    // …and the untouched keys stay put.
    expect(s.f.mode).toBe('bal');
    expect(s.f.minL).toBe('300');
    expect(s.f.unit).toBe('mm');

    // …while the old French keys have disappeared.
    expect(s.f.jeu).toBeUndefined();
    expect(s.f.lameL).toBeUndefined();
    expect(s.f.lameW).toBeUndefined();
    expect(s.f.amo).toBeUndefined();
    expect(s.f.pas).toBeUndefined();
    expect(s.f.dec).toBeUndefined();
  });

  it('translates the enum values frozen inside the laid rows', () => {
    const s = migrator.migrate(oldSnap)!;
    const piece = s.laid.R01.pieces[0];

    expect(piece.src).toBe('offcut');

    const { top, bottom, left, right } = piece.faces;
    // Short ends N/S carry the joint genders; long edges W/E keep kind 'long'.
    expect(top).toMatchObject({ kind: 'short', compass: 'N', face: 'female' });
    expect(bottom).toMatchObject({ kind: 'short', compass: 'S', face: 'male' });
    expect(left).toMatchObject({ kind: 'long', compass: 'W', face: 'female' });
    expect(right).toMatchObject({ kind: 'long', compass: 'E', face: 'male' });
  });

  it('translates the physical stock end', () => {
    const s = migrator.migrate(oldSnap)!;
    expect(s.stock[0].end).toBe('female');
  });
});
