import styled from '@emotion/styled';

export const ConfigHeader = styled.header`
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

export const Eyebrow = styled.span`
  display: block;
  font-size: 11px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--cote);
  margin-bottom: 6px;
`;

export const NavDot = styled.span`
  width: 38px;
  height: 38px;
  flex: 0 0 38px;
  display: grid;
  place-items: center;
  border-radius: 10px;
  border: 1px solid var(--rule);
  background: var(--ground);
  color: var(--dim);
  &[data-active='true'] {
    background: var(--sel);
    border-color: var(--sel);
    color: #fff;
  }
`;

export const Nav = styled.div`
  display: flex;
  gap: 8px;
  margin-bottom: 18px;
`;

export const NavItem = styled.button`
  flex: 1;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--rule);
  border-radius: 12px;
  background: var(--panel);
  color: var(--chalk);
  text-transform: none;
  letter-spacing: normal;
  cursor: pointer;
  &[data-active='true'] {
    border-color: var(--sel);
    background: color-mix(in srgb, var(--sel) 14%, var(--panel));
  }
  @media (hover: hover) {
    &:hover {
      background: var(--panel);
      color: var(--chalk);
      border-color: var(--cote);
    }
    &[data-active='true']:hover {
      background: color-mix(in srgb, var(--sel) 14%, var(--panel));
      border-color: var(--sel);
    }
  }
`;

export const NavText = styled.span`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  text-align: left;
`;

export const NavTitle = styled.span`
  font-size: 14px;
  font-weight: 700;
  color: #eaf2f6;
`;

export const NavValue = styled.span`
  font-size: 12px;
  color: var(--dim);
`;

export const Body = styled.div`
  display: grid;
  grid-template-columns: 1fr;
  gap: 18px;
  align-items: start;
  @media (min-width: 900px) {
    grid-template-columns: minmax(0, 1fr) 440px;
  }
`;

export const Main = styled.div`
  border: 1px solid var(--rule);
  background: var(--panel);
  border-radius: 12px;
  padding: 18px;
`;

export const PanelHead = styled.div`
  & h3 {
    font-family: var(--cond);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    font-size: 17px;
    margin: 0 0 4px;
    color: #eaf2f6;
  }
  & p {
    margin: 0 0 16px;
    color: var(--dim);
    font-size: 13px;
  }
`;

export const Cards = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 10px;
`;

export const MotifCards = styled(Cards)`
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
`;

export const Row2 = styled.div`
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
  margin-top: 12px;
  align-items: start;
  @media (min-width: 560px) {
    grid-template-columns: 1fr 1fr;
  }
`;

export const Standards = styled.select`
  &[data-active='true'] {
    border-color: var(--sel);
  }
`;

export const Disc = styled.details`
  border: 1px dashed var(--rule);
  border-radius: 10px;
  padding: 10px 12px;
  margin-top: 12px;
  & summary {
    cursor: pointer;
    font-size: 12px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--cote);
    list-style: none;
  }
  & summary::-webkit-details-marker {
    display: none;
  }
  &[open] summary {
    margin-bottom: 8px;
  }
  &[data-active='true'] {
    border-style: solid;
    border-color: var(--sel);
  }
`;

export const Seed = styled.div`
  margin-top: 14px;
`;

/** Small dim caption under a setting (e.g. the resulting row widths). */
export const Hint = styled.div`
  margin-top: 4px;
  font-size: 11px;
  color: var(--dim);
`;

export const Footer = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 10px;
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid var(--rule);
`;

export const NextButton = styled.button`
  border-color: var(--sel);
  background: var(--sel);
  color: #fff;
  @media (hover: hover) {
    &:hover {
      background: var(--sel);
      color: #fff;
      filter: brightness(1.1);
    }
  }
`;

export const CardGlyph = styled.svg`
  width: 78px;
  height: 24px;
  & rect {
    fill: var(--panel);
    stroke: var(--cote);
    stroke-width: 2;
  }
  &[data-active='true'] rect {
    stroke: var(--sel);
  }
`;

export const Card = styled.button`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 16px 12px;
  border: 1px solid var(--rule);
  border-radius: 12px;
  background: var(--panel2);
  color: var(--chalk);
  text-transform: none;
  letter-spacing: normal;
  cursor: pointer;
  &[data-active='true'] {
    border-color: var(--sel);
    background: color-mix(in srgb, var(--sel) 14%, var(--panel2));
  }
  @media (hover: hover) {
    &:hover {
      background: var(--panel2);
      color: var(--chalk);
      border-color: var(--cote);
    }
    &[data-active='true']:hover {
      background: color-mix(in srgb, var(--sel) 14%, var(--panel2));
      border-color: var(--sel);
    }
  }
`;

export const CardCheck = styled.span`
  position: absolute;
  top: 8px;
  right: 10px;
  color: var(--sel);
  font-size: 14px;
`;

export const CardTitle = styled.span`
  font-size: 14px;
  font-weight: 700;
  color: #eaf2f6;
  text-align: center;
`;

export const CardDesc = styled.span`
  font-size: 11px;
  color: var(--dim);
  text-align: center;
`;

export const CardBadge = styled.span`
  font-size: 10px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--sel);
`;

export const MotifGlyphSvg = styled.svg`
  width: 110px;
  height: 62px;
  border-radius: 6px;
  overflow: hidden;
`;

export const Preview = styled.aside`
  border: 1px solid var(--rule);
  background: var(--panel);
  border-radius: 12px;
  padding: 16px;
  position: sticky;
  top: 12px;
`;

export const PreviewHead = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

export const PreviewBadge = styled.span`
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--sel) 20%, var(--panel2));
  color: #eaf2f6;
`;

export const PreviewTitle = styled.div`
  font-size: 16px;
  font-weight: 700;
  color: #eaf2f6;
  margin: 4px 0 12px;
`;

export const PreviewSvgFigure = styled.figure`
  margin: 0;
  border: 1px solid var(--rule);
  border-radius: 10px;
  background: var(--panel2);
  padding: 10px;
  overflow: hidden;
  & svg {
    max-height: 620px;
  }
  & figcaption {
    text-align: center;
    font-size: 11px;
    color: var(--dim);
    margin-top: 8px;
  }
`;

export const PreviewFigs = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 12px;
  & div {
    border: 1px solid var(--rule);
    border-radius: 8px;
    padding: 8px 10px;
    background: var(--panel2);
  }
  & span {
    display: block;
    font-size: 11px;
    color: var(--dim);
  }
  & b {
    font-size: 15px;
    color: #eaf2f6;
    font-weight: 700;
  }
`;
