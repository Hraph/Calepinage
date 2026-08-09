import { useEffect, useRef, useState } from 'react';
import { usePlanStore } from '../../store/usePlanStore';
import { PlanSvg } from './PlanSvg';
import { PlankEditorPopover } from './PlankEditorPopover';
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
      <figure>
        <PlanSvg d={d} onEdit={open} />
      </figure>
      {editor && (
        <div
          ref={popRef}
          style={{ position: 'absolute', left: editor.x, top: editor.y, zIndex: 10 }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <PlankEditorPopover d={d} editKey={editor.key} piece={editor.piece} onClose={close} />
        </div>
      )}
    </div>
  );
}
