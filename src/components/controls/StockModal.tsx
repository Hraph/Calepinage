import { useEffect, useState } from 'react';
import { useLayout } from '../../hooks/useLayout';
import { usePlanStore } from '../../store/usePlanStore';
import { fmtLen, fromDisplay, scale, toDisplay } from '../../utils/units';
import type { StockEnd } from '../../types/engine';

const END_LABELS: Record<StockEnd, string> = {
  male: 'Mâle — languette (démarre un rang)',
  femelle: 'Femelle — rainure (finit un rang)',
  rien: 'Rien — deux bouts bruts',
};

const END_SHORT: Record<StockEnd, string> = { male: 'Mâle', femelle: 'Femelle', rien: 'Rien' };

const ENDS: StockEnd[] = ['male', 'femelle', 'rien'];

/**
 * Side-view schematic of a physical off-cut. The left end is always a raw saw
 * cut; the right (intact) end shows the tongue (male), the groove (femelle) or
 * nothing (rien).
 */
function StockSchema({ end }: { end: StockEnd }): JSX.Element {
  return (
    <svg className="schema" viewBox="0 0 120 38" role="img" aria-label={END_LABELS[end]}>
      {/* raw left end: hatched */}
      <rect x={6} y={9} width={6} height={20} fill="var(--rule)" />
      {end === 'rien' && (
        // two raw saw cuts: plain body + hatched right end
        <>
          <rect x={12} y={9} width={92} height={20} fill="var(--oak-a)" stroke="var(--rule)" />
          <rect x={100} y={9} width={4} height={20} fill="var(--rule)" />
        </>
      )}
      {end === 'male' && (
        // stepped click profile: top half protrudes (the tongue), bottom half recedes
        <polygon
          points="12,9 114,9 114,19 98,19 98,29 12,29"
          fill="var(--oak-a)"
          stroke="var(--rule)"
        />
      )}
      {end === 'femelle' && (
        // inverse profile: top half recedes (the groove), bottom half protrudes
        <polygon
          points="12,9 98,9 98,19 114,19 114,29 12,29"
          fill="var(--oak-a)"
          stroke="var(--rule)"
        />
      )}
    </svg>
  );
}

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

        {stock.map((c) => {
          const used = usedBy.get(c.code);
          return (
            <div className="bk sc" key={c.id}>
              <div className="top">
                <span className="nm">{c.code}</span>
                <span className="st" style={{ color: used ? 'var(--ok)' : 'var(--dim)' }}>
                  {used ? `↻ réutilisée ${used}` : 'non utilisée'}
                </span>
                <button className="del" onClick={() => removeStock(c.id)}>
                  suppr.
                </button>
              </div>
              <div className="grid">
                <div>
                  <span>Longueur ({unit})</span>
                  <input
                    type="number"
                    min={scale(50, unit)}
                    max={scale(5000, unit)}
                    step={scale(10, unit)}
                    value={toDisplay(Math.round(c.len), unit)}
                    onChange={(e) =>
                      updateStock(c.id, {
                        len: Number.isNaN(e.target.valueAsNumber) ? 0 : fromDisplay(e.target.valueAsNumber, unit),
                      })
                    }
                  />
                </div>
                <div>
                  <span>Bout intact</span>
                  <div className="types">
                    {ENDS.map((e) => (
                      <button
                        key={e}
                        className={c.end === e ? 'sel' : ''}
                        aria-pressed={c.end === e}
                        title={END_LABELS[e]}
                        onClick={() => updateStock(c.id, { end: e })}
                      >
                        <StockSchema end={e} />
                        <span>{END_SHORT[e]}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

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
          {stock.length} chute{stock.length > 1 ? 's' : ''} ·{' '}
          {[...usedBy.values()].filter(Boolean).length} réutilisée
          {[...usedBy.values()].filter(Boolean).length > 1 ? 's' : ''} ·{' '}
          {fmtLen(stock.reduce((a, c) => a + c.len, 0), unit)} au total
        </div>
      </div>
    </div>
  );
}
