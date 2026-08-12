import { fromDisplay, scale, toDisplay } from '../../utils/units';
import type { StockCut } from '../../types/engine';
import type { Unit } from '../../types/units';
import { StockSchema } from './StockSchema';
import { StockCard } from './stock.styles';
import { ENDS, END_LABELS, END_SHORT } from './stockEnds';

/** One physical off-cut in the stock list: length input + intact-end picker. */
export function StockRow({
  cut,
  unit,
  used,
  updateStock,
  removeStock,
}: {
  cut: StockCut;
  unit: Unit;
  /** Row name reusing this off-cut, or null/undefined if unused. */
  used: string | null | undefined;
  updateStock: (id: number, patch: Partial<Pick<StockCut, 'len' | 'end'>>) => void;
  removeStock: (id: number) => void;
}): JSX.Element {
  return (
    <StockCard>
      <div className="top">
        <span className="nm">{cut.code}</span>
        <span className="st" style={{ color: used ? 'var(--ok)' : 'var(--dim)' }}>
          {used ? `↻ réutilisée ${used}` : 'non utilisée'}
        </span>
        <button className="del" onClick={() => removeStock(cut.id)}>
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
            value={toDisplay(Math.round(cut.len), unit)}
            onChange={(e) =>
              updateStock(cut.id, {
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
                className={cut.end === e ? 'sel' : ''}
                aria-pressed={cut.end === e}
                title={END_LABELS[e]}
                onClick={() => updateStock(cut.id, { end: e })}
              >
                <StockSchema end={e} />
                <span>{END_SHORT[e]}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </StockCard>
  );
}
