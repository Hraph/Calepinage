import { ExportService } from '../services/ExportService';
import { ImportService } from '../services/ImportService';
import { buildShareUrl } from '../services/ShareLinkService';
import { buildSnapshot } from '../domain/form';
import { useLayout } from './useLayout';
import { usePlanStore } from '../store/usePlanStore';

const exporter = new ExportService();
const importer = new ImportService();

/**
 * Shared plan I/O — building, downloading, sharing and importing the plan JSON.
 * Centralises the logic used by both the Export/import panel and the plan
 * toolbar so the two stay in sync. Reads the live store state at call time via
 * `getState()`; only the computed layout `d` is a reactive dependency.
 */
export function useExportImport(): {
  buildText: () => string;
  downloadJson: () => { ok: boolean; text: string };
  shareUrl: () => string;
  /** Applies a pasted/loaded JSON; throws `ImportError` on invalid input. Returns the export date if present. */
  importText: (text: string) => string | undefined;
} {
  const d = useLayout();

  const buildDoc = (): ReturnType<ExportService['build']> => {
    const s = usePlanStore.getState();
    return exporter.build(
      s.form,
      d,
      s.blocks,
      s.rowOv,
      s.seq,
      s.laid,
      s.validated,
      new Date().toISOString(),
      s.stock,
      s.stockSeq,
      s.geometry,
    );
  };

  const buildText = (): string => JSON.stringify(buildDoc(), null, 2);

  const downloadJson = (): { ok: boolean; text: string } => {
    const doc = buildDoc();
    const text = JSON.stringify(doc, null, 2);
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.download = `calepinage-${doc.room.width}x${doc.room.depth}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      return { ok: true, text };
    } catch {
      // Download blocked in this context (e.g. sandboxed) — caller falls back to copy.
      return { ok: false, text };
    }
  };

  const shareUrl = (): string => {
    const s = usePlanStore.getState();
    return buildShareUrl(
      buildSnapshot(s.form, s.blocks, s.rowOv, s.seq, s.laid, s.validated, s.stock, s.stockSeq, s.geometry),
    );
  };

  const importText = (text: string): string | undefined => {
    const { snapshot, date } = importer.parse(text);
    usePlanStore.getState().applySnapshot(snapshot);
    return date;
  };

  return { buildText, downloadJson, shareUrl, importText };
}
