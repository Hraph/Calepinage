import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SimulatorPage } from './SimulatorPage';
import { usePlanStore } from '../store/usePlanStore';

describe('SimulatorPage', () => {
  // The métré and planks live on the "Résultat" step.
  beforeEach(() => usePlanStore.setState({ mode: 'result' }));

  it('renders the plan, métré and mode comparison', () => {
    const { container } = render(<SimulatorPage />);
    expect(screen.getByText('Métré')).toBeInTheDocument();
    expect(screen.getByText(/Comparatif des modes/)).toBeInTheDocument();
    expect(screen.getByText('Surface posée')).toBeInTheDocument();
    // the plan SVG rendered some planks
    expect(container.querySelectorAll('rect.pk').length).toBeGreaterThan(0);
  });
});
