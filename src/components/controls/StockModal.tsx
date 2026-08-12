import { useEffect, useState } from 'react';
import { useLayout } from '../../hooks/useLayout';
import { usePlanStore } from '../../store/usePlanStore';
import { fmtLen } from '../../utils/units';
import { StockRow } from './StockRow';

/** Modal to enter and track the user's physical stock of reusable off-cuts. */
export function StockModal({ onClose }: { onClose: () => void }): JSX.Element {
  const stock = usePlanStore((s) => s.stock);
  const unit = usePlanStore((s) => s.form.unit);
  const addStock = usePlanStore((s) => s.addStock);
  const updateStock = usePlanStore((s) => s.updateStock);
  const removeStock = usePlanStore((s) => s.removeStock);
  const clearStock = usePlanStore((s) => s.clearStock);
  const [confirmClear, setConfirmClear] = useState(false);
  const d = useLayout();

  // Reuse status per code, straight from the engine's off-cut log.
  const usedBy = new Map<string, string | null>();
  for (const c of d.cuts) if (c.stock && c.code) usedBy.set(c.code, c.usedBy ?? null);
  const reusedCount = [...usedBy.values()].filter(Boolean).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onPointerDown={onClose}>
      <div className="modal" role="dialog" aria-modal="true" onPointerDown={(e) => e.stopPropagation()}>
        <div className="hd">
          <h2>Réemploi de chutes</h2>
          <button onClick={onClose} aria-label="Fermer">
            ×
          </button>
        </div>

        <div style={{ fontSize: 11, color: 'var(--dim)', letterSpacing: '.06em', marginBottom: 10 }}>
          Saisis chaque chute physique que tu possèdes. Elles sont réemployées au meilleur
          ajustement (à ajustement égal, le stock passe avant), et uniquement dans les rangs non
          verrouillés.
        </div>

        {stock.length === 0 && (
          <div style={{ fontSize: 12, color: 'var(--dim)', padding: '10px 0' }}>
            Aucune chute en stock pour l’instant.
          </div>
        )}

        {stock.map((c) => (
          <StockRow
            key={c.id}
            cut={c}
            unit={unit}
            used={usedBy.get(c.code)}
            updateStock={updateStock}
            removeStock={removeStock}
          />
        ))}

        {confirmClear ? (
          <div className="duo" style={{ marginTop: 12 }}>
            <button
              className="del"
              onClick={() => {
                clearStock();
                setConfirmClear(false);
              }}
            >
              Confirmer — effacer les {stock.length} chute{stock.length > 1 ? 's' : ''}
            </button>
            <button onClick={() => setConfirmClear(false)}>Annuler</button>
          </div>
        ) : (
          <div className="duo" style={{ marginTop: 12 }}>
            <button onClick={() => addStock()}>+ Ajouter une chute</button>
            <button className="del" disabled={stock.length === 0} onClick={() => setConfirmClear(true)}>
              Tout effacer
            </button>
          </div>
        )}

        <div style={{ fontSize: 11, color: 'var(--dim)', letterSpacing: '.06em', marginTop: 10 }}>
          {stock.length} chute{stock.length > 1 ? 's' : ''} · {reusedCount} réutilisée
          {reusedCount > 1 ? 's' : ''} · {fmtLen(stock.reduce((a, c) => a + c.len, 0), unit)} au total
        </div>
      </div>
    </div>
  );
}
