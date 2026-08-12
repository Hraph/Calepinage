import styled from '@emotion/styled';

export const Backdrop = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(6, 12, 16, 0.62);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 32px 16px;
  z-index: 100;
  overflow: auto;
  @media (max-width: 640px) {
    padding: 16px 10px;
  }
`;

export const Modal = styled.div`
  background: var(--panel);
  border: 1px solid var(--cote);
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.5);
  width: 100%;
  max-width: 540px;
  padding: 16px 18px;

  & .hd {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 12px;
  }
  & .hd h2 {
    font-family: var(--cond);
    text-transform: uppercase;
    letter-spacing: 0.14em;
    font-size: 14px;
    color: var(--cote);
    margin: 0;
  }
  & .hd button {
    border-color: var(--rule);
    color: var(--dim);
    padding: 4px 9px;
  }
  @media (hover: none), (pointer: coarse) {
    & .hd button {
      min-height: 36px;
    }
  }
`;

export const StockCard = styled.div`
  border: 1px solid var(--rule);
  padding: 9px;
  margin-top: 9px;
  background: var(--panel2);

  & .top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 8px;
    margin-bottom: 7px;
  }
  & .nm {
    font-size: 12px;
    letter-spacing: 0.08em;
    color: var(--chalk);
  }
  & .st {
    font-size: 10px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
  & .del {
    border-color: var(--flag);
    color: var(--flag);
    padding: 3px 8px;
    font-size: 11px;
  }
  @media (hover: hover) {
    & .del:hover {
      background: var(--flag);
      color: var(--ground);
    }
  }

  & .grid {
    display: grid;
    grid-template-columns: 130px 1fr;
    gap: 10px;
    align-items: start;
    margin-top: 8px;
  }
  & .grid > div > span {
    display: block;
    font-size: 10px;
    letter-spacing: 0.08em;
    color: var(--dim);
    text-transform: uppercase;
    margin-bottom: 4px;
  }

  & .types {
    display: flex;
    gap: 6px;
  }
  & .types button {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 6px 4px;
    background: var(--panel2);
    border: 1px solid var(--rule);
    color: var(--dim);
  }
  @media (hover: hover) {
    & .types button:hover {
      background: var(--panel2);
      border-color: var(--cote);
      color: var(--cote);
    }
  }
  & .types button.sel {
    border-color: var(--cote);
    color: var(--cote);
    background: rgba(107, 168, 190, 0.14);
  }
  & .types button span {
    font-size: 10px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  & svg.schema {
    width: 100%;
    height: 30px;
    display: block;
  }

  @media (hover: none), (pointer: coarse) {
    & .del {
      min-height: 36px;
    }
    & .types button {
      min-height: 52px;
    }
  }
`;
