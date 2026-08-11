import { useEffect, useRef } from 'react';
import { StorageService } from '../services/StorageService';
import { clearShareHash, readSnapshotFromLocation } from '../services/ShareLinkService';
import { buildSnapshot } from '../domain/form';
import { usePlanStore } from '../store/usePlanStore';

const storage = new StorageService();

/**
 * Restore the saved plan once on mount, then auto-save (debounced) on any
 * change. Writes progress to `store.saveStatus`. Call once, high in the tree.
 */
export function usePersistence(): void {
  const form = usePlanStore((s) => s.form);
  const blocks = usePlanStore((s) => s.blocks);
  const geometry = usePlanStore((s) => s.geometry);
  const rowOv = usePlanStore((s) => s.rowOv);
  const laid = usePlanStore((s) => s.laid);
  const validated = usePlanStore((s) => s.validated);
  const seq = usePlanStore((s) => s.seq);
  const stock = usePlanStore((s) => s.stock);
  const stockSeq = usePlanStore((s) => s.stockSeq);
  const loading = usePlanStore((s) => s.loading);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Restore once on mount.
  useEffect(() => {
    let active = true;
    void (async () => {
      const store = usePlanStore.getState();
      // A shared link takes precedence over the local save: apply it, drop the
      // hash so a refresh/edit won't replay it, and let auto-save persist it.
      const shared = readSnapshotFromLocation();
      if (shared) {
        if (!active) return;
        store.applySnapshot(shared);
        clearShareHash();
        store.setSaveStatus('Plan ouvert depuis un lien partagé');
        store.setLoading(false);
        return;
      }
      const snapshot = await storage.load();
      if (!active) return;
      if (snapshot) {
        store.applySnapshot(snapshot);
        store.setSaveStatus('Plan restauré depuis la sauvegarde');
      } else {
        store.setSaveStatus(
          'Aucune sauvegarde — les réglages seront enregistrés à la première modification',
        );
      }
      store.setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Pasting a share link into an already-open tab only changes the hash — the
  // browser fires `hashchange` instead of reloading, so apply the snapshot here
  // too. `clearShareHash` uses replaceState (no hashchange), so this can't loop.
  useEffect(() => {
    const onHashChange = (): void => {
      const shared = readSnapshotFromLocation();
      if (!shared) return;
      const store = usePlanStore.getState();
      store.applySnapshot(shared);
      clearShareHash();
      store.setSaveStatus('Plan ouvert depuis un lien partagé');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Debounced auto-save once the initial restore is done.
  useEffect(() => {
    if (loading) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const where = await storage.save(
        buildSnapshot(form, blocks, rowOv, seq, laid, validated, stock, stockSeq, geometry),
      );
      const h = new Date().toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      usePlanStore
        .getState()
        .setSaveStatus(where ? `Enregistré à ${h} — ${where}` : 'Sauvegarde indisponible ici');
    }, 600);
    return () => clearTimeout(timer.current);
  }, [form, blocks, geometry, rowOv, laid, validated, seq, stock, stockSeq, loading]);
}
