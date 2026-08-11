import { useState } from 'react';
import { ExportService } from '../../services/ExportService';
import { ImportService, ImportError } from '../../services/ImportService';
import { buildShareUrl } from '../../services/ShareLinkService';
import { buildSnapshot } from '../../domain/form';
import { useLayout } from '../../hooks/useLayout';
import { usePlanStore } from '../../store/usePlanStore';

const exporter = new ExportService();
const importer = new ImportService();

/** Export the plan to JSON (download / clipboard) and re-import a pasted one. */
export function ExportImportPanel(): JSX.Element {
  const d = useLayout();
  const form = usePlanStore((s) => s.form);
  const blocks = usePlanStore((s) => s.blocks);
  const rowOv = usePlanStore((s) => s.rowOv);
  const laid = usePlanStore((s) => s.laid);
  const validated = usePlanStore((s) => s.validated);
  const seq = usePlanStore((s) => s.seq);
  const stock = usePlanStore((s) => s.stock);
  const stockSeq = usePlanStore((s) => s.stockSeq);
  const geometry = usePlanStore((s) => s.geometry);
  const applySnapshot = usePlanStore((s) => s.applySnapshot);

  const [jio, setJio] = useState('');
  const [status, setStatus] = useState('—');

  const buildJson = (): { doc: ReturnType<ExportService['build']>; text: string } => {
    const doc = exporter.build(
      form,
      d,
      blocks,
      rowOv,
      seq,
      laid,
      validated,
      new Date().toISOString(),
      stock,
      stockSeq,
      geometry,
    );
    return { doc, text: JSON.stringify(doc, null, 2) };
  };

  const onExport = (): void => {
    const { doc, text } = buildJson();
    setJio(text);
    let ok = false;
    try {
      const b = new Blob([text], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = `calepinage-${doc.piece.largeur}x${doc.piece.profondeur}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      ok = true;
    } catch {
      /* download blocked in this context */
    }
    setStatus(ok ? 'Fichier téléchargé — et copiable ci-dessus' : 'Téléchargement bloqué ici — copie le JSON ci-dessus');
  };

  const onCopy = async (): Promise<void> => {
    const text = jio || buildJson().text;
    setJio(text);
    try {
      await navigator.clipboard.writeText(text);
      setStatus('Copié dans le presse-papier');
    } catch {
      setStatus('Copie bloquée — sélectionne le texte et fais Ctrl+C');
    }
  };

  const onShare = async (): Promise<void> => {
    const snap = buildSnapshot(form, blocks, rowOv, seq, laid, validated, stock, stockSeq, geometry);
    const url = buildShareUrl(snap);
    const long = url.length > 8000 ? ' — lien très long, certains outils peuvent le tronquer' : '';
    try {
      await navigator.clipboard.writeText(url);
      setStatus(`Lien copié (${url.length} caractères)${long}`);
    } catch {
      setJio(url);
      setStatus('Copie bloquée — lien affiché ci-dessus, fais Ctrl+C');
    }
  };

  const onImport = (): void => {
    try {
      const { snapshot, date } = importer.parse(jio);
      applySnapshot(snapshot);
      setStatus('Plan importé' + (date ? ' — export du ' + new Date(date).toLocaleString('fr-FR') : ''));
    } catch (e) {
      setStatus(e instanceof ImportError ? e.message : 'Import impossible');
    }
  };

  return (
    <fieldset>
      <legend>Export / import</legend>
      <div className="duo">
        <button onClick={onExport}>Exporter JSON</button>
        <button onClick={() => void onCopy()}>Copier</button>
      </div>
      <button style={{ width: '100%', marginTop: 6 }} onClick={() => void onShare()}>
        Partager le lien
      </button>
      <textarea
        spellCheck={false}
        placeholder="Le JSON exporté apparaît ici. Colle-en un et clique Appliquer pour le recharger."
        value={jio}
        onChange={(e) => setJio(e.target.value)}
      />
      <button style={{ width: '100%' }} onClick={onImport}>
        Appliquer le JSON collé
      </button>
      <div style={{ fontSize: 11, color: 'var(--dim)', letterSpacing: '.08em', marginTop: 8 }}>{status}</div>
    </fieldset>
  );
}
