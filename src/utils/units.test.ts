import { describe, expect, it } from 'vitest';
import { asUnit, fmtLen, fromDisplay, toDisplay } from './units';
import { fmt } from './format';

describe('units conversion', () => {
  it('coerces unknown values to a valid unit', () => {
    expect(asUnit('cm')).toBe('cm');
    expect(asUnit('mm')).toBe('mm');
    expect(asUnit('foo')).toBe('mm');
    expect(asUnit(undefined)).toBe('mm');
  });

  it('round-trips mm ↔ display without loss at the mm', () => {
    for (const mm of [0, 8, 180, 3350, 3355]) {
      expect(fromDisplay(toDisplay(mm, 'mm'), 'mm')).toBe(mm);
      expect(fromDisplay(toDisplay(mm, 'cm'), 'cm')).toBe(mm);
    }
  });

  it('converts mm to cm for display', () => {
    expect(toDisplay(3350, 'cm')).toBe(335);
    expect(toDisplay(3350, 'mm')).toBe(3350);
  });

  it('stores display cm back as mm', () => {
    expect(fromDisplay(340, 'cm')).toBe(3400);
    expect(fromDisplay(33.5, 'cm')).toBe(335);
  });
});

describe('fmtLen', () => {
  it('formats mm as a French integer with a unit suffix', () => {
    expect(fmtLen(3350, 'mm')).toBe(`${fmt(3350)} mm`);
    expect(fmtLen(8, 'mm')).toBe('8 mm');
  });

  it('formats cm with up to one decimal, trailing zero stripped', () => {
    expect(fmtLen(3350, 'cm')).toBe('335 cm');
    expect(fmtLen(3355, 'cm')).toBe('335,5 cm');
    expect(fmtLen(8, 'cm')).toBe('0,8 cm');
  });

  it('can omit the suffix', () => {
    expect(fmtLen(3350, 'cm', { suffix: false })).toBe('335');
    expect(fmtLen(3350, 'mm', { suffix: false })).toBe(fmt(3350));
  });
});
