import { useEffect } from 'react';
import { usePlanStore } from '../store/usePlanStore';

/**
 * Bind global undo/redo keyboard shortcuts:
 * Ctrl/Cmd+Z → undo, Ctrl/Cmd+Y or Ctrl/Cmd+Shift+Z → redo.
 * Call once, high in the tree.
 */
export function useHistoryShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (!e.ctrlKey && !e.metaKey) return;
      const key = e.key.toLowerCase();
      const isRedo = key === 'y' || (key === 'z' && e.shiftKey);
      const isUndo = key === 'z' && !e.shiftKey;
      if (!isUndo && !isRedo) return;
      e.preventDefault();
      const store = usePlanStore.getState();
      if (isRedo) store.redo();
      else store.undo();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
