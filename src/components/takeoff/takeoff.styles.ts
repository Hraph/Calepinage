import styled from '@emotion/styled';

export const Row = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 14px;
  padding: 9px 14px;
  border-bottom: 1px dotted var(--rule);
  &:last-child {
    border-bottom: 0;
  }
  & span:first-child {
    color: var(--dim);
    font-size: 11px;
    letter-spacing: 0.09em;
    text-transform: uppercase;
    padding-top: 2px;
  }
  & span:last-child {
    text-align: right;
    font-size: 15px;
    color: #eaf2f6;
    font-variant-numeric: tabular-nums;
  }
`;

export const Metre = styled.div`
  margin-top: 14px;
  border: 1px solid var(--rule);
  background: var(--panel);

  & h2 {
    font-family: var(--cond);
    text-transform: uppercase;
    letter-spacing: 0.14em;
    font-size: 12px;
    color: var(--cote);
    margin: 0;
    padding: 11px 14px;
    border-bottom: 1px solid var(--rule);
  }

  & .notes {
    padding: 12px 14px;
    border-top: 1px solid var(--rule);
    color: var(--dim);
    font-size: 12px;
  }
  & .notes p {
    margin: 0 0 7px;
  }
  & .notes p:last-child {
    margin: 0;
  }
  & .notes b {
    color: var(--flag);
    font-weight: 400;
  }

  & .cut {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    padding: 7px 14px;
    border-bottom: 1px dotted var(--rule);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }
  & .cut:last-child {
    border-bottom: 0;
  }
  & .cut span:first-child {
    color: var(--dim);
    white-space: nowrap;
  }
  & .cut span:last-child {
    text-align: right;
    color: #eaf2f6;
  }
  & .cut i {
    color: var(--dim);
    font-style: normal;
  }
  & .cut .rw {
    color: var(--cote);
    font-weight: 400;
  }
  & .cut .re {
    color: var(--ok);
    font-weight: 400;
    font-size: 12px;
  }
  & .cut .mn {
    color: var(--flag);
    font-weight: 400;
  }
  & .cut .pr {
    color: var(--dim);
    font-weight: 400;
    font-size: 11px;
    letter-spacing: 0.04em;
  }
  & .cut .pr sub {
    font-size: 9px;
    color: var(--cote);
  }
  & .cut .dead {
    color: var(--flag);
    font-weight: 400;
  }
  & .cut .sm {
    color: var(--cote);
    font-weight: 400;
  }
  & .cut .sp {
    color: var(--rule);
    font-weight: 400;
  }
`;

export const MetreCols = styled.div`
  @media (min-width: 720px) {
    columns: 2;
    column-gap: 0;
    column-rule: 1px solid var(--rule);
    & > div {
      break-inside: avoid;
    }
  }
`;
