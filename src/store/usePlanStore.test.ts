import { beforeEach, describe, expect, it } from 'vitest';
import { usePlanStore } from './usePlanStore';
import { DEFAULT_FORM } from '../domain/form';

const reset = (): void =>
  usePlanStore.setState({ form: DEFAULT_FORM, rowOv: {}, locked: {}, sel: null });

describe('usePlanStore — locking', () => {
  beforeEach(reset);

  it('pins the current first-piece length when a row is locked', () => {
    usePlanStore.getState().toggleLock('0:0', 640);
    expect(usePlanStore.getState().locked['0:0']).toBe(true);
    expect(usePlanStore.getState().rowOv['0:0']).toBe(640);
  });

  it('unlocks without clearing the override', () => {
    usePlanStore.getState().toggleLock('0:0', 640);
    usePlanStore.getState().toggleLock('0:0', 640);
    expect(usePlanStore.getState().locked['0:0']).toBeUndefined();
    expect(usePlanStore.getState().rowOv['0:0']).toBe(640);
  });

  it('keeps locked overrides but drops the rest when an input changes', () => {
    usePlanStore.setState({ rowOv: { '0:0': 640, '1:0': 700 }, locked: { '0:0': true } });
    usePlanStore.getState().setField('lar', 4000);
    expect(usePlanStore.getState().form.lar).toBe(4000);
    expect(usePlanStore.getState().rowOv).toEqual({ '0:0': 640 });
  });

  it('resetOverrides keeps the pinned (locked) rows', () => {
    usePlanStore.setState({ rowOv: { '0:0': 640, '1:0': 700 }, locked: { '0:0': true } });
    usePlanStore.getState().resetOverrides();
    expect(usePlanStore.getState().rowOv).toEqual({ '0:0': 640 });
  });

  it('unlockAll clears every laid mark', () => {
    usePlanStore.setState({ locked: { '0:0': true, '1:0': true } });
    usePlanStore.getState().unlockAll();
    expect(usePlanStore.getState().locked).toEqual({});
  });
});
