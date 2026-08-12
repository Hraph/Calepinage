import styled from '@emotion/styled';

/** Per-step title block, matching the "Configuration" header of the pose step so
 *  every step reads the same — and so mobile (where the StepBar labels are hidden)
 *  still shows which step you're on. */
const Header = styled.header`
  margin-bottom: 16px;
  & h2 {
    font-family: var(--cond);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    font-size: 22px;
    margin: 0 0 6px;
    color: #eaf2f6;
  }
  & p {
    margin: 0;
    max-width: 640px;
    color: var(--dim);
    font-size: 13px;
  }
`;

const Eyebrow = styled.span`
  display: block;
  font-size: 11px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--cote);
  margin-bottom: 6px;
`;

export function StepHeader({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }): JSX.Element {
  return (
    <Header>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2>{title}</h2>
      {sub && <p>{sub}</p>}
    </Header>
  );
}
