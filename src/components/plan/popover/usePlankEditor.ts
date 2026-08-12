import { useEffect, useRef, useState } from 'react';
import { usePlanStore } from '../../../store/usePlanStore';
import type { Piece } from '../../../types/engine';
import type { EditorState } from '../../../types/planProps';

/**
 * Inline plank-editor state: which plank is being edited and where its popover
 * sits, opened from a plank tap/double-click and closed on Escape or an outside
 * press. `wrapRef` goes on the plan container (positions the popover); `popRef`
 * goes on the popover itself (so an outside-press is detected correctly).
 */
export function usePlankEditor(): {
  editor: EditorState | null;
  open: (key: string, clientX: number, clientY: number, piece: Piece, pieceIdx: number) => void;
  close: () => void;
  wrapRef: React.RefObject<HTMLDivElement>;
  popRef: React.RefObject<HTMLDivElement>;
} {
  const setSel = usePlanStore((s) => s.setSel);
  const wrapRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);

  const open = (key: string, clientX: number, clientY: number, piece: Piece, pieceIdx: number): void => {
    const rect = wrapRef.current!.getBoundingClientRect();
    const x = Math.min(Math.max(clientX - rect.left + 8, 0), rect.width - 200);
    const y = Math.min(Math.max(clientY - rect.top + 8, 0), Math.max(rect.height - 130, 0));
    setEditor({ key, x, y, piece, pieceIdx });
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

  return { editor, open, close, wrapRef, popRef };
}
