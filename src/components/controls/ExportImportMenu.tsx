import { useEffect, useRef, useState } from 'react';
import { ExportImportPanel } from './ExportImportPanel';
import { SavePanel } from './SavePanel';
import { ToolbarIcon } from '../plan/toolbar/ToolbarIcon';
import { ActionBtn } from '../nav/StepBar.styles';

/**
 * Action-bar button that opens the export / import / save panels in a popover
 * (same open/close behaviour as {@link SettingsGear}: outside press or Escape).
 */
export function ExportImportMenu(): JSX.Element {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent): void => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <ActionBtn
        type="button"
        aria-label="Export / import"
        aria-expanded={open}
        data-active={open}
        onClick={() => setOpen((v) => !v)}
      >
        <ToolbarIcon name="download" />
      </ActionBtn>
      {open && (
        <div
          style={{
            position: 'absolute',
            top: 44,
            right: 0,
            width: 'min(340px, calc(100vw - 24px))',
            maxHeight: 'calc(100dvh - 120px)',
            overflowY: 'auto',
            padding: '4px 14px 14px',
            background: 'var(--ground)',
            border: '1px solid var(--cote)',
            borderRadius: 8,
            boxShadow: '0 6px 20px rgba(0,0,0,.45)',
            zIndex: 130,
          }}
        >
          <ExportImportPanel />
          <SavePanel />
        </div>
      )}
    </div>
  );
}
