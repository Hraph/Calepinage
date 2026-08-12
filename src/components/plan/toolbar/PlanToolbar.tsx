import { usePlanStore } from '../../../store/usePlanStore';

const btn = (active: boolean): React.CSSProperties => ({
  padding: '6px 14px',
  borderRadius: 8,
  border: '1px solid var(--rule)',
  background: active ? 'var(--cote)' : 'var(--panel2)',
  color: active ? '#fff' : 'var(--chalk)',
  cursor: 'pointer',
  fontWeight: active ? 700 : 500,
  fontSize: 13,
});

/** Top bar: switch between the plan editor and the calepinage view. */
export function PlanToolbar(): JSX.Element {
  const mode = usePlanStore((s) => s.mode);
  const setMode = usePlanStore((s) => s.setMode);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0' }}>
      <div style={{ display: 'flex', gap: 4 }}>
        <button type="button" style={btn(mode === 'plan')} onClick={() => setMode('plan')}>
          Plan
        </button>
        <button type="button" style={btn(mode === 'calepinage')} onClick={() => setMode('calepinage')}>
          Calepinage
        </button>
      </div>
    </div>
  );
}
