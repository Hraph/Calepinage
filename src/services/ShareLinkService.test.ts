import { describe, expect, it } from 'vitest';
import { buildShareUrl, decodeSnapshot, encodeSnapshot } from './ShareLinkService';
import { SNAPSHOT_VERSION } from '../domain/constants';
import type { Snapshot } from '../types/snapshot';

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

describe('ShareLinkService', () => {
  it('round-trips a snapshot through encode → decode', () => {
    const s = sampleSnapshot();
    const decoded = decodeSnapshot(encodeSnapshot(s));
    expect(decoded).not.toBeNull();
    expect(decoded).toEqual(s);
  });

  it('produces a payload noticeably smaller than the raw JSON', () => {
    const s = sampleSnapshot();
    const raw = JSON.stringify(s);
    const encoded = encodeSnapshot(s);
    expect(encoded.length).toBeLessThan(raw.length);
  });

  it('builds a URL carrying the snapshot in the #p= fragment', () => {
    const url = buildShareUrl(sampleSnapshot());
    expect(url).toContain('#p=');
    const param = url.split('#p=')[1];
    expect(decodeSnapshot(param)).not.toBeNull();
  });

  it('returns null for unreadable input', () => {
    expect(decodeSnapshot('')).toBeNull();
    expect(decodeSnapshot('not-a-valid-payload!!!')).toBeNull();
  });

  it('migrates a snapshot encoded by an older app version', () => {
    // A v5 payload (pre-unit, pre-minLAuto) must still open.
    const legacy = { v: 5, f: { lar: '3000', pro: '3000' }, blocks: [] };
    const decoded = decodeSnapshot(encodeSnapshot(legacy as unknown as Snapshot));
    expect(decoded).not.toBeNull();
    expect(decoded!.v).toBe(SNAPSHOT_VERSION);
  });
});
