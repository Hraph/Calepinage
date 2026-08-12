import type { LayoutResult } from '../../../types/engine';
import type { EditorState } from '../../../types/planProps';
import { PlankEditorPopover } from './PlankEditorPopover';

/**
 * Positions the inline plank editor: a bottom sheet on mobile, else a floating
 * popover anchored at the tap point. `stopPropagation` keeps the opening press
 * from being read as an outside-click that closes it.
 */
export function PlankEditorLayer({
  editor,
  popRef,
  isMobile,
  d,
  onClose,
}: {
  editor: EditorState;
  popRef: React.RefObject<HTMLDivElement>;
  isMobile: boolean;
  d: LayoutResult;
  onClose: () => void;
}): JSX.Element {
  return (
    <div
      ref={popRef}
      style={
        isMobile
          ? { position: 'fixed', left: '50%', bottom: 8, transform: 'translateX(-50%)', zIndex: 130 }
          : { position: 'absolute', left: editor.x, top: editor.y, zIndex: 10 }
      }
      onPointerDown={(e) => e.stopPropagation()}
    >
      <PlankEditorPopover d={d} editKey={editor.key} piece={editor.piece} onClose={onClose} />
    </div>
  );
}
