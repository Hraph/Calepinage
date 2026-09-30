/**
 * Transient banner shown over the plan-mode canvas: an error (e.g. an impossible
 * edit) or an info notice (e.g. conflicting locks released by a typed length).
 */
export function PlanErrorBanner({ message, info = false }: { message: string; info?: boolean }): JSX.Element {
  return (
    <div
      style={{
        position: 'absolute',
        top: 52,
        left: '50%',
        transform: 'translateX(-50%)',
        maxWidth: 'calc(100% - 24px)',
        textAlign: 'center',
        padding: '8px 14px',
        borderRadius: 10,
        background: info ? '#16242E' : 'var(--flag)',
        border: info ? '1px solid var(--cote)' : 'none',
        color: info ? 'var(--cote)' : '#fff',
        fontWeight: 600,
        fontSize: 13,
        boxShadow: '0 8px 24px rgba(0,0,0,.35)',
        zIndex: 30,
      }}
    >
      {message}
    </div>
  );
}
