import { usePlanStore } from '../../store/usePlanStore';
import type { Block } from '../../types/engine';

const FIELDS: Array<[keyof Pick<Block, 'x' | 'y' | 'w' | 'h'>, string]> = [
  ['x', 'X'],
  ['y', 'Y'],
  ['w', 'Largeur'],
  ['h', 'Profondeur'],
];

/** Pillars (no-placement zones): add, edit dimensions, remove. */
export function BlocksPanel(): JSX.Element {
  const blocks = usePlanStore((s) => s.blocks);
  const addBlock = usePlanStore((s) => s.addBlock);
  const updateBlock = usePlanStore((s) => s.updateBlock);
  const removeBlock = usePlanStore((s) => s.removeBlock);

  return (
    <fieldset>
      <legend>Piliers & retraits</legend>
      <button onClick={() => addBlock()}>+ Ajouter un pilier</button>
      <div>
        {blocks.length === 0 && (
          <p style={{ color: 'var(--dim)', fontSize: 12, margin: '9px 0 0' }}>
            Aucun pilier — la pièce est un polygone plein.
          </p>
        )}
        {blocks.map((b) => (
          <div className="bk" key={b.id}>
            <div className="top">
              <span className="nm">{b.nm}</span>
              <button className="del" onClick={() => removeBlock(b.id)}>
                suppr.
              </button>
            </div>
            <div className="quad">
              {FIELDS.map(([f, label]) => (
                <label key={f}>
                  <span>{label}</span>
                  <input
                    type="number"
                    step={10}
                    value={Math.round(b[f])}
                    onChange={(e) => {
                      const min = f === 'w' || f === 'h' ? 100 : 0;
                      updateBlock(b.id, { [f]: Math.max(min, e.target.valueAsNumber || 0) });
                    }}
                  />
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
