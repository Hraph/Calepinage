import { usePlanStore } from '../../../store/usePlanStore';

/** Bottom bar shown in multi-point mode: count · delete · finish. */
export function MultiBar(): JSX.Element {
  const count = usePlanStore((s) => s.selectedVertices.length);
  const deleteSelected = usePlanStore((s) => s.deleteSelected);
  const toggleMulti = usePlanStore((s) => s.toggleMulti);

  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        bottom: 16,
        transform: 'translateX(-50%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexWrap: 'wrap',
        gap: 12,
        maxWidth: 'calc(100vw - 24px)',
        padding: '10px 14px',
        borderRadius: 14,
        background: 'var(--panel)',
        border: '1px solid var(--rule)',
        boxShadow: '0 10px 30px rgba(0,0,0,.35)',
        zIndex: 20,
      }}
    >
      <span style={{ fontWeight: 700 }}>
        {count} point{count > 1 ? 's' : ''}
      </span>
      <button
        type="button"
        disabled={count === 0}
        onClick={deleteSelected}
        style={{
          minHeight: 44,
          padding: '8px 14px',
          borderRadius: 10,
          border: 'none',
          background: count === 0 ? 'var(--panel2)' : 'var(--flag)',
          color: count === 0 ? 'var(--dim)' : '#fff',
          fontWeight: 600,
          cursor: count === 0 ? 'default' : 'pointer',
        }}
      >
        Supprimer
      </button>
      <button
        type="button"
        onClick={toggleMulti}
        style={{
          minHeight: 44,
          padding: '8px 14px',
          borderRadius: 10,
          border: '1px solid var(--rule)',
          background: 'var(--panel2)',
          color: 'var(--chalk)',
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        Terminer
      </button>
    </div>
  );
}
