import type { LayoutResult } from '../../../types/engine';
import type { EditorState } from '../../../types/planProps';
import { PlankEditorPopover } from './PlankEditorPopover';
import { PlankEditorEmptyState } from './PlankEditorEmptyState';

/**
 * Hosts the inline plank editor. On mobile it renders in flow below the plan,
 * shown only while editing. On desktop it is a docked right-hand column that is *always*
 * present (reserving its width) so opening/closing an editor never reflows the
 * plan — an empty column surfaces progress/stock hints until a plank is clicked.
 * `stopPropagation` wraps only the popover itself (not the whole column), so a
 * press anywhere else — including the empty column area below it — is read as an
 * outside-click and closes the editor.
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
    // Render in the document flow *below* the plan (PlanEditor stacks them in a
    // column on mobile) rather than as a fixed sheet overlaying the SVG — so the
    // selected plank stays visible while its editor is open. With no selection it
    // shows the same progress/stock discovery panel as the desktop column.
    return editor ? (
      <div ref={popRef} onPointerDown={(e) => e.stopPropagation()}>
        <PlankEditorPopover d={d} editKey={editor.key} piece={editor.piece} pieceIdx={editor.pieceIdx} onClose={onClose} />
      </div>
    ) : (
      <PlankEditorEmptyState d={d} />
    );
  }
  return (
    <div style={{ flexShrink: 0, width: 320, alignSelf: 'stretch' }}>
      {editor ? (
        <div ref={popRef} onPointerDown={(e) => e.stopPropagation()}>
          <PlankEditorPopover d={d} editKey={editor.key} piece={editor.piece} pieceIdx={editor.pieceIdx} onClose={onClose} />
        </div>
      ) : (
        <PlankEditorEmptyState d={d} />
      )}
    </div>
  );
}
