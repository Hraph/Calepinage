import styled from '@emotion/styled';

export const Bar = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;
  border: 1px solid var(--rule);
  background: var(--panel);
  border-radius: 12px;
  padding: 8px 12px;
  margin-bottom: 18px;
  @media (max-width: 719px) {
    gap: 8px;
    padding: 6px 8px;
  }
`;

export const Steps = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 6px;
  overflow-x: auto;
`;

export const StepLine = styled.span`
  flex: 1;
  min-width: 24px;
  height: 1px;
  background: var(--rule);
  align-self: flex-start;
  margin-top: 28px;
`;

export const StepDot = styled.span`
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 1px solid var(--rule);
  background: var(--ground);
  color: var(--dim);
  &[data-active='true'] {
    background: var(--sel);
    border-color: var(--sel);
    color: #fff;
  }
`;

export const StepTitle = styled.span`
  font-size: 13px;
  font-weight: 700;
  color: var(--chalk);
  white-space: nowrap;
  &[data-active='true'] {
    color: #eaf2f6;
  }
  /* Narrow screens can't fit any title + the action cluster without clipping the
     last step dot: drop the labels entirely (the highlighted dot + the page's own
     "Configuration / Résultat…" heading already say which step you're on). */
  @media (max-width: 719px) {
    display: none;
  }
`;

export const StepSub = styled.span`
  font-size: 11px;
  color: var(--dim);
  @media (max-width: 719px) {
    display: none;
  }
`;

export const StepText = styled.span`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
`;

export const Step = styled.button`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border: 0;
  background: transparent;
  border-radius: 10px;
  cursor: pointer;
  text-transform: none;
  letter-spacing: normal;
  flex: 0 0 auto;
  &[data-active='true'] {
    background: var(--panel2);
  }
  @media (hover: hover) {
    &:hover {
      background: var(--panel2);
    }
  }
  @media (max-width: 719px) {
    padding: 8px 10px;
  }
`;

export const ShareWrap = styled.div`
  position: relative;
`;

export const Actions = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  padding-left: 12px;
  border-left: 1px solid var(--rule);
  flex: 0 0 auto;
`;

export const ActionBtn = styled.button`
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border: 1px solid var(--rule);
  border-radius: 8px;
  background: var(--panel2);
  color: var(--cote);
  padding: 0;
  cursor: pointer;
  &[data-active='true'] {
    background: var(--ok);
    border-color: var(--ok);
    color: var(--ground);
  }
`;

export const Toast = styled.span`
  position: absolute;
  top: 44px;
  right: 0;
  white-space: nowrap;
  padding: 5px 9px;
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--ground);
  background: var(--ok);
  border-radius: 6px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.4);
  z-index: 130;
  pointer-events: none;
`;
