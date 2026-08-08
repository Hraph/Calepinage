import { $ } from './dom';
import { store } from './store';
import { applySnapshot } from './storage';
import { buildExport, parseImport, ImportError } from './io';
import { render } from './render/panels';

/** Wire the Export / import panel (download, clipboard, apply). Called once at startup. */
export function bindIoPanel(): void {
  $('expo').addEventListener('click', () => {
    const doc = buildExport();
    const t = JSON.stringify(doc, null, 2);
    $('jio').value = t;
    let ok = false;
    try {
      const b = new Blob([t], { type: 'application/json' });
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
    $('iost').textContent = ok
      ? 'Fichier téléchargé — et copiable ci-dessus'
      : 'Téléchargement bloqué ici — copie le JSON ci-dessus';
  });

  $('copy').addEventListener('click', async () => {
    const jio = $<HTMLTextAreaElement>('jio');
    if (!jio.value) jio.value = JSON.stringify(buildExport(), null, 2);
    try {
      await navigator.clipboard.writeText(jio.value);
      $('iost').textContent = 'Copié dans le presse-papier';
    } catch {
      jio.select();
      $('iost').textContent = 'Sélectionné — fais Ctrl+C';
    }
  });

  $('impo').addEventListener('click', () => {
    try {
      const { snapshot, date } = parseImport($<HTMLTextAreaElement>('jio').value);
      store.loading = true;
      applySnapshot(snapshot);
      store.sel = null;
      store.loading = false;
      render();
      $('iost').textContent = 'Plan importé' + (date ? ' — export du ' + new Date(date).toLocaleString('fr-FR') : '');
    } catch (e) {
      $('iost').textContent = e instanceof ImportError ? e.message : 'Import impossible';
    }
  });
}
