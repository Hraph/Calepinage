import { useState } from 'react';
import { useLayout } from '../../hooks/useLayout';
import { usePlanStore } from '../../store/usePlanStore';
import { CheckField } from './fields';
import { StockModal } from './StockModal';

/** Sidebar entry point for the physical off-cut stock: summary + modal trigger. */
export function StockPanel(): JSX.Element {
  const [open, setOpen] = useState(false);
  const stock = usePlanStore((s) => s.stock);
  const d = useLayout();
  const reused = d.cuts.filter((c) => c.stock && c.usedBy).length;

  return (
    <fieldset>
      <legend>Réemploi de chutes pré-existantes</legend>
      <div className={reused > 0 ? 'ok' : 'flag'} style={{ fontSize: 12, marginBottom: 8 }}>
        {stock.length === 0
          ? 'Aucune chute en stock'
          : `${stock.length} chute${stock.length > 1 ? 's' : ''} · ${reused} réutilisée${reused > 1 ? 's' : ''}`}
      </div>
      <button style={{ width: '100%' }} onClick={() => setOpen(true)}>
        Gérer les chutes pré-existantes
      </button>
      <CheckField field="avoidSelfReuse" id="avoidSelfReuse" label="Chute réemployée seulement dans un rang suivant" />
      {open && <StockModal onClose={() => setOpen(false)} />}
    </fieldset>
  );
}
