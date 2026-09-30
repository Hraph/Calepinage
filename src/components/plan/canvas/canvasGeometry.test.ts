import { resizeOpening } from './canvasGeometry';
import type { Opening } from '../../../types/geometry';

const door: Opening = { id: 1, kind: 'door', wallIndex: 0, offset: 1000, width: 830 };

describe('resizeOpening', () => {
  it('keeps the opening centred when widened', () => {
    expect(resizeOpening(door, 3350, 930)).toEqual({ offset: 950, width: 930 });
  });

  it('keeps the opening inside the wall', () => {
    expect(resizeOpening({ ...door, offset: 2400 }, 3350, 1200)).toEqual({ offset: 2150, width: 1200 });
    expect(resizeOpening({ ...door, offset: 0 }, 3350, 1200)).toEqual({ offset: 0, width: 1200 });
  });

  it('clamps the width to [100 mm, wall length]', () => {
    expect(resizeOpening(door, 3350, 20).width).toBe(100);
    expect(resizeOpening(door, 3350, 5000)).toEqual({ offset: 0, width: 3350 });
  });
});
