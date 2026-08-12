import styled from '@emotion/styled';

export const PageHeader = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

export const StepMain = styled.div`
  background: var(--ground);
  &:fullscreen {
    padding: 16px;
    overflow-y: auto;
  }
`;
