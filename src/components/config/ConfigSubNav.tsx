import { usePlanStore } from '../../store/usePlanStore';
import { ToolbarIcon } from '../plan/toolbar/ToolbarIcon';
import { Nav, NavDot, NavItem, NavText, NavTitle, NavValue } from './config.styles';
import { fmtFormat } from './formats';
import { matchMotif } from './motifs';

export type ConfigSub = 'format' | 'pose';

/** The 2-substep nav of the config wizard, with each step's current value. */
export function ConfigSubNav({ sub, onSub }: { sub: ConfigSub; onSub: (s: ConfigSub) => void }): JSX.Element {
  const plankL = usePlanStore((s) => s.form.plankL);
  const plankW = usePlanStore((s) => s.form.plankW);
  const mode = usePlanStore((s) => s.form.mode);
  const offsetFrac = usePlanStore((s) => s.form.offsetFrac);

  const items: { sub: ConfigSub; icon: string; n: number; title: string; value: string }[] = [
    { sub: 'format', icon: 'ruler', n: 1, title: 'Format', value: fmtFormat(plankL, plankW) },
    { sub: 'pose', icon: 'step-pose', n: 2, title: 'Pose', value: matchMotif(mode, offsetFrac).label },
  ];

  return (
    <Nav>
      {items.map((it) => (
        <NavItem
          key={it.sub}
          type="button"
          data-active={sub === it.sub}
          aria-current={sub === it.sub ? 'step' : undefined}
          onClick={() => onSub(it.sub)}
        >
          <NavDot data-active={sub === it.sub}>
            <ToolbarIcon name={it.icon} />
          </NavDot>
          <NavText>
            <NavTitle>
              {it.n}. {it.title}
            </NavTitle>
            <NavValue>{it.value}</NavValue>
          </NavText>
        </NavItem>
      ))}
    </Nav>
  );
}
