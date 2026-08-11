import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ExportImportPanel } from './ExportImportPanel';
import { usePlanStore } from '../../store/usePlanStore';
import { DEFAULT_FORM, buildSnapshot } from '../../domain/form';

describe('ExportImportPanel', () => {
  it('applies a pasted export document to the store', () => {
    render(<ExportImportPanel />);
    const snap = buildSnapshot({ ...DEFAULT_FORM, plankW: 200 }, [], {}, 7, {}, [], [], 1);
    // args: form, blocks, rowOv, seq, laid ({}), validated ([]), stock ([]), stockSeq.
    const doc = { format: 'calepinage-parquet', version: 1, _state: snap };

    fireEvent.change(screen.getByPlaceholderText(/Le JSON exporté/), {
      target: { value: JSON.stringify(doc) },
    });
    fireEvent.click(screen.getByText('Appliquer le JSON collé'));

    expect(usePlanStore.getState().form.plankW).toBe(200);
    expect(usePlanStore.getState().blocks).toHaveLength(0);
    expect(screen.getByText(/Plan importé/)).toBeInTheDocument();
  });

  it('reports an unreadable JSON', () => {
    render(<ExportImportPanel />);
    fireEvent.change(screen.getByPlaceholderText(/Le JSON exporté/), {
      target: { value: '{ not json' },
    });
    fireEvent.click(screen.getByText('Appliquer le JSON collé'));
    expect(screen.getByText('JSON illisible')).toBeInTheDocument();
  });
});
