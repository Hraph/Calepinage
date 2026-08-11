import { useEffect, useRef, useState } from 'react';
import { usePlanStore } from '../../store/usePlanStore';
import { useIsMobile } from '../../hooks/useResponsive';
import { MultiBar } from './MultiBar';
import { PlanCanvas } from './PlanCanvas';
import { PlanSvg } from './PlanSvg';
import { PlanToolbar } from './PlanToolbar';
import { PlankEditorPopover } from './PlankEditorPopover';
import { VerticalToolbar } from './VerticalToolbar';
import type { LayoutResult, Piece } from '../../types/engine';

interface EditorState {
  key: string;
  x: number;
  y: number;
  piece: Piece;
}

/** Plan figure + inline editing popover (opened by double-clicking a plank). */
export function PlanEditor({ d }: { d: LayoutResult }): JSX.Element {
  const setSel = usePlanStore((s) => s.setSel);
  const mode = usePlanStore((s) => s.mode);
  const multi = usePlanStore((s) => s.multi);
  const planError = usePlanStore((s) => s.planError);
  const isMobile = useIsMobile();
  const wrapRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);

  const open = (key: string, clientX: number, clientY: number, piece: Piece): void => {
    const rect = wrapRef.current!.getBoundingClientRect();
    const x = Math.min(Math.max(clientX - rect.left + 8, 0), rect.width - 200);
    const y = Math.min(Math.max(clientY - rect.top + 8, 0), Math.max(rect.height - 130, 0));
    setEditor({ key, x, y, piece });
    setSel(key);
  };
  const close = (): void => {
    setEditor(null);
    setSel(null);
  };

  // Close on Escape or a pointer press outside the popover.
  useEffect(() => {
    if (!editor) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') close();
    };
    const onDown = (e: PointerEvent): void => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) close();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      <PlanToolbar />
      {mode === 'plan' ? (
        <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: 12, alignItems: 'stretch' }}>
          <VerticalToolbar />
          <figure style={{ flex: 1, minWidth: 0, margin: 0 }}>
            <PlanCanvas />
          </figure>
        </div>
      ) : (
        <figure>
          <PlanSvg d={d} onEdit={open} />
        </figure>
      )}
      {mode === 'plan' && multi && <MultiBar />}
      {mode === 'plan' && planError && (
        <div
          style={{
            position: 'absolute',
            top: 52,
            left: '50%',
            transform: 'translateX(-50%)',
            maxWidth: 'calc(100% - 24px)',
            textAlign: 'center',
            padding: '8px 14px',
            borderRadius: 10,
            background: 'var(--flag)',
            color: '#fff',
            fontWeight: 600,
            fontSize: 13,
            boxShadow: '0 8px 24px rgba(0,0,0,.35)',
            zIndex: 30,
          }}
        >
          {planError}
        </div>
      )}
      {mode === 'calepinage' && editor && (
        <div
          ref={popRef}
          style={
            isMobile
              ? { position: 'fixed', left: '50%', bottom: 8, transform: 'translateX(-50%)', zIndex: 130 }
              : { position: 'absolute', left: editor.x, top: editor.y, zIndex: 10 }
          }
          onPointerDown={(e) => e.stopPropagation()}
        >
          <PlankEditorPopover d={d} editKey={editor.key} piece={editor.piece} onClose={close} />
        </div>
      )}
    </div>
  );
}
