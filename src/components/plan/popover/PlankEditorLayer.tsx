import type { LayoutResult } from '../../../types/engine';
import type { EditorState } from '../../../types/planProps';
import { PlankEditorPopover } from './PlankEditorPopover';

/**
 * Hosts the inline plank editor. On mobile it is a fixed bottom sheet shown only
 * while editing. On desktop it is a docked right-hand column that is *always*
 * present (reserving its width) so opening/closing an editor never reflows the
 * plan — an empty column shows a hint until a plank is clicked. `stopPropagation`
 * keeps the opening press from being read as an outside-click that closes it.
 */
export function PlankEditorLayer({
  editor,
  popRef,
  isMobile,
  d,
  onClose,
}: {
  editor: EditorState | null;
  popRef: React.RefObject<HTMLDivElement>;
  isMobile: boolean;
  d: LayoutResult;
  onClose: () => void;
}): JSX.Element | null {
  if (isMobile) {
    if (!editor) return null;
    return (
      <div
        ref={popRef}
        style={{ position: 'fixed', left: '50%', bottom: 8, transform: 'translateX(-50%)', width: 'min(320px, calc(100vw - 24px))', zIndex: 130 }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <PlankEditorPopover d={d} editKey={editor.key} piece={editor.piece} onClose={onClose} />
      </div>
    );
  }
  return (
    <div
      ref={popRef}
      style={{ flexShrink: 0, width: 320, alignSelf: 'stretch' }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {editor ? (
        <PlankEditorPopover d={d} editKey={editor.key} piece={editor.piece} onClose={onClose} />
      ) : (
        <div style={{ color: 'var(--dim)', fontSize: 12, lineHeight: 1.5, padding: '10px 2px' }}>
          Cliquez une lame pour l’éditer.
        </div>
      )}
    </div>
  );
}
