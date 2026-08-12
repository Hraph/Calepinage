import { useState } from 'react';
import { ImportError } from '../../services/ImportService';
import { useExportImport } from '../../hooks/useExportImport';
import { Duo } from '../ui/primitives';

/** Export the plan to JSON (download / clipboard) and re-import a pasted one. */
export function ExportImportPanel(): JSX.Element {
  const { buildText, downloadJson, shareUrl, importText } = useExportImport();

  const [jio, setJio] = useState('');
  const [status, setStatus] = useState('—');

  const onExport = (): void => {
    const { ok, text } = downloadJson();
    setJio(text);
    setStatus(ok ? 'Fichier téléchargé — et copiable ci-dessus' : 'Téléchargement bloqué ici — copie le JSON ci-dessus');
  };

  const onCopy = async (): Promise<void> => {
    const text = jio || buildText();
    setJio(text);
    try {
      await navigator.clipboard.writeText(text);
      setStatus('Copié dans le presse-papier');
    } catch {
      setStatus('Copie bloquée — sélectionne le texte et fais Ctrl+C');
    }
  };

  const onShare = async (): Promise<void> => {
    const url = shareUrl();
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
      const date = importText(jio);
      setStatus('Plan importé' + (date ? ' — export du ' + new Date(date).toLocaleString('fr-FR') : ''));
    } catch (e) {
      setStatus(e instanceof ImportError ? e.message : 'Import impossible');
    }
  };

  return (
    <fieldset>
      <legend>Export / import</legend>
      <Duo>
        <button onClick={onExport}>Exporter JSON</button>
        <button onClick={() => void onCopy()}>Copier</button>
      </Duo>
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
