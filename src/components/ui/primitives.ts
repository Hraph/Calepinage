import styled from '@emotion/styled';

export const Label = styled.span`
  display: block;
  font-size: 11px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--dim);
  margin: 10px 0 4px;
  &:first-child {
    margin-top: 0;
  }
`;

export const Duo = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 9px;
`;

export const RightValue = styled.span`
  float: right;
  color: var(--cote);
`;

export const CheckRow = styled.div`
  display: flex;
  gap: 9px;
  align-items: flex-start;
  margin-top: 13px;
  font-size: 12px;
  & input {
    accent-color: var(--cote);
    margin-top: 2px;
  }
  & label {
    color: var(--chalk);
  }
`;
