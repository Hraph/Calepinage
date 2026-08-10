import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { PlanEditor } from './PlanEditor';
import { LayoutEngine } from '../../services/layout/LayoutEngine';
import { toEngineState } from '../../domain/engineState';
import { trameKey } from '../../domain/rowKey';
import { DEFAULT_FORM } from '../../domain/form';
import { usePlanStore } from '../../store/usePlanStore';

const layout = () => new LayoutEngine().compute(toEngineState(DEFAULT_FORM), [], {});

describe('PlanEditor', () => {
  beforeEach(() => usePlanStore.setState({ rowOv: {}, laid: {}, sel: null }));

  it('opens the inline editor on double-click and validates a row as laid', () => {
    const d = layout();
    const name = d.rows[0].name;
    const { container } = render(<PlanEditor d={d} />);

    const plank = container.querySelector(`rect.pk[data-key="${name}"]`)!;
    fireEvent.doubleClick(plank);

    // popover appeared with the per-plank editor
    expect(screen.getByText(/taille des lames \(mm\)/)).toBeInTheDocument();
    expect(screen.getByText(/lame 1/)).toBeInTheDocument();

    fireEvent.click(screen.getByText('Poser le rang ✓'));
    // the row's full geometry is frozen under its name
    expect(usePlanStore.getState().laid[name]).toBeTruthy();
    expect(usePlanStore.getState().laid[name].pieces).toHaveLength(d.rows[0].pieces.length);
  });

  it('editing the last plank stores a per-piece override and an untouched sibling reflows', () => {
    const d = layout();
    const name = d.rows[0].name;
    const tKey = trameKey(d.rows[0])!;
    const total = d.rows[0].ivs.find((o) => o.key === tKey)!.total;
    const { container } = render(<PlanEditor d={d} />);
    fireEvent.doubleClick(container.querySelector(`rect.pk[data-key="${name}"]`)!);
    const inputs = container.querySelectorAll('input[type="number"]');
    fireEvent.change(inputs[inputs.length - 1], { target: { value: '900' } });

    const stored = usePlanStore.getState().rowOv[tKey];
    expect(Array.isArray(stored)).toBe(true);
    expect(stored[stored.length - 1]).toEqual({ len: 900, touched: true });
    // an untouched sibling absorbed the change, so the interval still fills
    expect(stored.reduce((a, p) => a + p.len, 0)).toBeCloseTo(total, 6);
  });

  it('does not let the rip/reuse overlays swallow pointer events', () => {
    // The default symmetric layout has ripped edge rows; their hatch overlay
    // must be pointer-transparent so the plank underneath stays double-clickable.
    const { container } = render(<PlanEditor d={layout()} />);
    const overlays = container.querySelectorAll('rect[fill="url(#hatch)"], rect[fill="url(#reuse)"]');
    expect(overlays.length).toBeGreaterThan(0);
    overlays.forEach((el) => expect(el.getAttribute('pointer-events')).toBe('none'));
  });
});
