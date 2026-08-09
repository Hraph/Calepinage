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

    // popover appeared
    expect(screen.getByText(/1ʳᵉ lame \(mm\)/)).toBeInTheDocument();
    expect(screen.getByText(/dernière lame \(mm\)/)).toBeInTheDocument();

    fireEvent.click(screen.getByText('Poser le rang ✓'));
    // the row's full geometry is frozen under its name
    expect(usePlanStore.getState().laid[name]).toBeTruthy();
    expect(usePlanStore.getState().laid[name].pieces).toHaveLength(d.rows[0].pieces.length);
  });

  it('links first & last: editing the last board back-solves the first', () => {
    const d = layout();
    const name = d.rows[0].name;
    const tKey = trameKey(d.rows[0])!;
    const pcs = d.rows[0].pieces;
    const sum = pcs[0].len + pcs[pcs.length - 1].len;
    const { container } = render(<PlanEditor d={d} />);
    fireEvent.doubleClick(container.querySelector(`rect.pk[data-key="${name}"]`)!);
    const inputs = container.querySelectorAll('input[type="number"]');
    fireEvent.change(inputs[inputs.length - 1], { target: { value: '900' } });
    expect(usePlanStore.getState().rowOv[tKey]).toBeCloseTo(sum - 900, 6);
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
