import { fmtLen } from '../../utils/units';
import { usePlanStore } from '../../store/usePlanStore';
import { Metre } from './takeoff.styles';
import type { LayoutResult, StockEnd } from '../../types/engine';

const END_SHORT: Record<StockEnd, string> = { male: 'mâle', female: 'femelle', none: 'rien' };

/**
 * Métré section tracking the user's physical off-cut stock: which entries were
 * reused (and in which row) versus left unused. Hidden when the stock is empty.
 */
export function StockReuseTable({ d }: { d: LayoutResult }): JSX.Element | null {
  const stock = usePlanStore((s) => s.stock);
  const unit = usePlanStore((s) => s.form.unit);
  if (stock.length === 0) return null;

  const usedBy = new Map<string, string | null>();
  for (const c of d.cuts) if (c.stock && c.code) usedBy.set(c.code, c.usedBy ?? null);
  const reused = [...usedBy.values()].filter(Boolean).length;

  return (
    <Metre>
      <h2>Réemploi de chutes — stock</h2>
      {stock.map((c) => {
        const used = usedBy.get(c.code);
        return (
          <div className="cut" key={c.id}>
            <span>
              {c.code} · {fmtLen(c.len, unit)} · {END_SHORT[c.end]}
            </span>
            <span>
              {used ? (
                <b className="re">↻ réutilisée {used}</b>
              ) : (
                <b className="dead">non utilisée</b>
              )}
            </span>
          </div>
        );
      })}
      <div className="cut">
        <span>Total</span>
        <span>
          {stock.length} chute{stock.length > 1 ? 's' : ''} · {reused} réutilisée{reused > 1 ? 's' : ''}
        </span>
      </div>
    </Metre>
  );
}
