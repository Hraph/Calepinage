import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SimulatorPage } from './SimulatorPage';

describe('SimulatorPage', () => {
  it('renders the plan, métré and mode comparison', () => {
    const { container } = render(<SimulatorPage />);
    expect(screen.getByText('Métré')).toBeInTheDocument();
    expect(screen.getByText(/Comparatif des modes/)).toBeInTheDocument();
    expect(screen.getByText('Surface posée')).toBeInTheDocument();
    // the plan SVG rendered some planks
    expect(container.querySelectorAll('rect.pk').length).toBeGreaterThan(0);
  });
});
