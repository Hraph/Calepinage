import { usePlanStore } from '../../store/usePlanStore';

/** Undo / redo buttons; disabled when the corresponding stack is empty. */
export function HistoryControls(): JSX.Element {
  const canUndo = usePlanStore((s) => s.past.length > 0);
  const canRedo = usePlanStore((s) => s.future.length > 0);
  const undo = usePlanStore((s) => s.undo);
  const redo = usePlanStore((s) => s.redo);

  return (
    <div className="history-controls" style={{ display: 'flex', gap: 6 }}>
      <button onClick={undo} disabled={!canUndo} title="Annuler (Ctrl+Z)">
        ↶ Annuler
      </button>
      <button onClick={redo} disabled={!canRedo} title="Rétablir (Ctrl+Maj+Z)">
        ↷ Rétablir
      </button>
    </div>
  );
}
