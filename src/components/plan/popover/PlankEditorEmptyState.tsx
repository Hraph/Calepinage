import { useState, type CSSProperties } from 'react';
import { computeProgress } from '../../../domain/progress';
import { usePlanStore } from '../../../store/usePlanStore';
import { StockModal } from '../../controls/StockModal';
import type { LayoutResult } from '../../../types/engine';

/**
 * Shown in the docked editor column while no plank is selected. Rather than a
 * bare "click a plank" hint, it turns the reserved space into a discovery panel:
 * a call-to-action, the running laying progress, and a shortcut into the
 * existing-off-cut stock — the three things users otherwise never find.
 */
export function PlankEditorEmptyState({ d }: { d: LayoutResult }): JSX.Element {
  const laid = usePlanStore((s) => s.laid);
  const validated = usePlanStore((s) => s.validated);
  const stock = usePlanStore((s) => s.stock);
  const unlockAll = usePlanStore((s) => s.unlockAll);
  const resetOverrides = usePlanStore((s) => s.resetOverrides);
  const hasOverrides = usePlanStore((s) => Object.keys(s.rowOv).length > 0);
  const [stockOpen, setStockOpen] = useState(false);

  const p = computeProgress(d, laid, validated);
  const restRows = p.totalRows - p.posedRows;
  const restBoards = p.totalBoards - p.laidBoards;
  const pct = p.totalRows > 0 ? Math.round((p.posedRows / p.totalRows) * 100) : 0;
  // Only count validated names that still map to an existing row.
  const neutralCount = d.rows.filter((r) => validated.includes(r.name)).length;
  const reused = d.cuts.filter((c) => c.stock && c.usedBy).length;

  const cardStyle: CSSProperties = {
    border: '1px solid var(--rule)',
    borderRadius: 8,
    background: 'var(--panel2)',
    padding: 12,
  };

  const resetLinkStyle: CSSProperties = {
    display: 'block',
    marginTop: 6,
    padding: 0,
    border: 'none',
    background: 'none',
    color: 'var(--dim)',
    fontSize: 11,
    textDecoration: 'underline',
    cursor: 'pointer',
  };

  const askResetOverrides = (): void => {
    if (!hasOverrides) return;
    if (window.confirm('Réinitialiser les rangs ajustés ? Tous les ajustements manuels seront perdus.')) {
      resetOverrides();
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        height: '100%',
        border: '1px dashed var(--rule)',
        borderRadius: 6,
        padding: 14,
        fontFamily: 'var(--mono)',
      }}
    >
      <div style={{ textAlign: 'center', padding: '4px 0 2px' }}>
        <div style={{ fontSize: 22, lineHeight: 1, marginBottom: 6 }}>👆</div>
        <div style={{ fontSize: 14, color: 'var(--chalk)', fontWeight: 600 }}>Cliquez sur une lame</div>
        <div style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 1.5, marginTop: 4 }}>
          pour ajuster sa taille, figer le rang une fois posé, ou le marquer « hors stock ».
        </div>
        {hasOverrides && (
          <button onClick={askResetOverrides} style={{ ...resetLinkStyle, margin: '8px auto 0' }}>
            Réinitialiser les rangs ajustés
          </button>
        )}
      </div>

      <section style={cardStyle}>
        <div style={{ fontSize: 11, letterSpacing: '.08em', color: 'var(--dim)', marginBottom: 6 }}>
          AVANCEMENT DE LA POSE
        </div>
        <div
          style={{
            height: 6,
            borderRadius: 3,
            background: 'var(--rule)',
            overflow: 'hidden',
            marginBottom: 8,
          }}
        >
          <div style={{ width: `${pct}%`, height: '100%', background: 'var(--ok)' }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
          <span className="ok">
            {p.posedRows} posé{p.posedRows > 1 ? 's' : ''} · {p.laidBoards} lame{p.laidBoards > 1 ? 's' : ''}
          </span>
          <span style={{ color: 'var(--dim)' }}>{pct}%</span>
        </div>
        <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 4 }}>
          Restants : {restRows} rang{restRows > 1 ? 's' : ''} · {restBoards} lame{restBoards > 1 ? 's' : ''}
        </div>
        <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 2 }}>
          {p.laidArea.toFixed(2)} / {p.totalArea.toFixed(2)} m²
          {neutralCount > 0 && ` · dont ${neutralCount} hors stock`}
        </div>
        {p.posedRows > 0 && (
          <button
            onClick={() => {
              if (
                window.confirm(
                  `Remettre à zéro l'avancement ? Les ${p.posedRows} rang${p.posedRows > 1 ? 's' : ''} posé${p.posedRows > 1 ? 's' : ''} seront déverrouillés et leur taille redeviendra modifiable.`,
                )
              ) {
                unlockAll();
              }
            }}
            style={resetLinkStyle}
          >
            Remettre à zéro
          </button>
        )}
      </section>

      <section style={cardStyle}>
        <div style={{ fontSize: 11, letterSpacing: '.08em', color: 'var(--dim)', marginBottom: 6 }}>
          STOCK DE CHUTES
        </div>
        <div className={reused > 0 ? 'ok' : 'flag'} style={{ fontSize: 12, marginBottom: 8 }}>
          {stock.length === 0
            ? 'Aucune chute pré-existante'
            : `${stock.length} en stock · ${reused} réutilisée${reused > 1 ? 's' : ''}`}
        </div>
        <button style={{ width: '100%' }} onClick={() => setStockOpen(true)}>
          Gérer les chutes pré-existantes
        </button>
      </section>

      {stockOpen && <StockModal onClose={() => setStockOpen(false)} />}
    </div>
  );
}
