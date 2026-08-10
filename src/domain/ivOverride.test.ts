import { describe, expect, it } from 'vitest';
import { evaluate, materialize, resetPiece, setPiece } from './ivOverride';

const MIN = 300;
const lens = (ov: ReturnType<typeof materialize>): number[] => ov.map((p) => p.len);

describe('ivOverride — materialize', () => {
  it('turns computed lengths into all-untouched pieces', () => {
    const ov = materialize([700, 2200, 1500]);
    expect(lens(ov)).toEqual([700, 2200, 1500]);
    expect(ov.every((p) => !p.touched)).toBe(true);
  });
});

describe('ivOverride — setPiece', () => {
  const total = 4400; // 700 + 2200 + 1500

  it('marks the edited piece touched and reflows the last untouched to fill', () => {
    const ov = setPiece(materialize([700, 2200, 1500]), 0, 900, total, MIN);
    expect(ov[0]).toEqual({ len: 900, touched: true });
    expect(ov[2].touched).toBe(false);
    expect(lens(ov).reduce((a, b) => a + b, 0)).toBeCloseTo(total, 6); // still fills
    expect(lens(ov)[2]).toBeCloseTo(1300, 6); // flex absorbed +200
  });

  it('only the remaining untouched piece flexes when two are touched', () => {
    let ov = setPiece(materialize([700, 2200, 1500]), 0, 900, total, MIN); // touch first
    ov = setPiece(ov, 2, 1000, total, MIN); // touch last → flex is now the middle
    expect(ov[0]).toEqual({ len: 900, touched: true });
    expect(ov[2]).toEqual({ len: 1000, touched: true });
    expect(ov[1].touched).toBe(false);
    expect(lens(ov).reduce((a, b) => a + b, 0)).toBeCloseTo(total, 6);
    expect(lens(ov)[1]).toBeCloseTo(2500, 6); // middle flexes past L — allowed
  });

  it('all pieces touched under-fill → evaluate reports a gap (red zone)', () => {
    let ov = setPiece(materialize([700, 2200, 1500]), 0, 300, total, MIN);
    ov = setPiece(ov, 1, 300, total, MIN);
    ov = setPiece(ov, 2, 300, total, MIN); // no flex left; sum = 900 < 4400
    expect(ov.every((p) => p.touched)).toBe(true);
    expect(evaluate(lens(ov), total).gap).toBeCloseTo(total - 900, 6);
  });

  it('touched pieces summing past total → overflow (does not block)', () => {
    let ov = setPiece(materialize([700, 2200, 1500]), 0, 2200, total, MIN);
    ov = setPiece(ov, 1, 2200, total, MIN);
    ov = setPiece(ov, 2, 2200, total, MIN); // sum = 6600 > 4400
    expect(evaluate(lens(ov), total).overflow).toBeCloseTo(6600 - total, 6);
  });

  it('flex clamps to MIN when the others already fill, producing overflow not a sub-MIN plank', () => {
    // First two touched to 2200 each = 4400 == total; flex would need 0 → clamp MIN.
    let ov = setPiece(materialize([700, 2200, 1500]), 0, 2200, total, MIN);
    ov = setPiece(ov, 1, 2200, total, MIN); // last (index 2) is flex
    expect(ov[2].len).toBe(MIN);
    expect(ov[2].touched).toBe(false);
    expect(evaluate(lens(ov), total).overflow).toBeCloseTo(MIN, 6);
  });

  it('takes a directly-edited length verbatim, even below MIN (real short board → red void)', () => {
    const ov = setPiece(materialize([700, 2200, 1500]), 0, 50, total, MIN);
    expect(ov[0]).toEqual({ len: 50, touched: true });
  });
});

describe('ivOverride — resetPiece', () => {
  const total = 4400;

  it('untouches a piece and reflows the flex', () => {
    let ov = setPiece(materialize([700, 2200, 1500]), 0, 900, total, MIN);
    ov = resetPiece(ov, 0, total, MIN);
    expect(ov[0].touched).toBe(false);
    expect(ov.every((p) => !p.touched)).toBe(true); // all auto again
    expect(lens(ov).reduce((a, b) => a + b, 0)).toBeCloseTo(total, 6);
  });
});

describe('ivOverride — evaluate', () => {
  it('reports zero gap/overflow at exact fill', () => {
    expect(evaluate([700, 2200, 1500], 4400)).toEqual({ gap: 0, overflow: 0 });
  });
  it('ignores sub-EPS differences', () => {
    expect(evaluate([4400.2], 4400)).toEqual({ gap: 0, overflow: 0 });
  });
});
