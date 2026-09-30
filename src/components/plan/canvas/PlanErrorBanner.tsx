/** Transient error banner shown over the plan-mode canvas (e.g. a broken constraint lock). */
export function PlanErrorBanner({ message }: { message: string }): JSX.Element {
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
        background: 'var(--flag)',
        color: '#fff',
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
