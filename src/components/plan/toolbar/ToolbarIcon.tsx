/** 24×24 stroke icons (currentColor) used by the plan toolbar. */
const ICON: Record<string, string> = {
  select: 'M5 3l5 16 2.2-6.8L19 10z',
  multi: 'M9 6h11M9 12h11M9 18h11M3.5 5l1.4 1.4L7.5 4M3.5 11l1.4 1.4L7.5 10M3.5 17l1.4 1.4L7.5 16',
  move: 'M12 3v18M3 12h18M12 3l-2.5 2.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5',
  draw: 'M4 20V9l7-5h9v9M20 13h-6M4 20h5M3 21l2-2M18.5 16.5l2 2-4.5 4.5-2.5.5.5-2.5z',
  walls: 'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
  start: 'M6 21V4M6 4h11l-2.5 3.5L17 11H6',
  obstacle: 'M12 2l8 4.5v9L12 20l-8-4.5v-9zM12 2v18M4 6.5l8 4.5 8-4.5',
  door: 'M6 3h9v18H6zM15 3l3 2v15l-3-1M11 12h.01',
  window: 'M4 4h16v16H4zM12 4v16M4 12h16',
  measure: 'M3 12h18M3 8v8M21 8v8M9 10v2M15 10v2',
  undo: 'M4 12h11a4 4 0 1 1 0 8H9M4 12l4-4M4 12l4 4',
  redo: 'M20 12H9a4 4 0 1 0 0 8h6M20 12l-4-4M20 12l-4 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  grid: 'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
  magnet: 'M6 3v7a6 6 0 0 0 12 0V3M6 3h4v7M18 3h-4v7',
  save: 'M5 3h11l3 3v15H5zM8 3v6h8V3M8 14h8v7H8z',
  import: 'M4 5h6l2 2h8v11H4zM12 9v6M9 12l3 3 3-3',
  'step-plan': 'M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V3.5L15 6 9 4zM9 4v13.5M15 6v13.5',
  'step-pose': 'M12 3 3 7.5l9 4.5 9-4.5L12 3zM3 12l9 4.5 9-4.5M3 16.5l9 4.5 9-4.5',
  'step-result': 'M7 3h8l4 4v14H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM15 3v4h4M9 13h6M9 17h4',
  share: 'M9 15l6-6M10.5 6.5l1-1a4 4 0 0 1 5.66 5.66l-2 2M13.5 17.5l-1 1a4 4 0 0 1-5.66-5.66l2-2',
  check: 'M5 12l5 5L20 6',
  download: 'M12 3v12M8 11l4 4 4-4M5 15v3a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3',
  fullscreen: 'M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4',
  ruler: 'M4 8h16v8H4zM8 8v3M12 8v4M16 8v3',
  settings:
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2z',
};

export function ToolbarIcon({ name }: { name: string }): JSX.Element {
  return (
    // Inline width/height beat the global `svg{width:100%}` rule.
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      // overflow:visible so stroke-heavy paths (e.g. the gear) aren't clipped at the viewBox edge.
      style={{ width: 18, height: 18, flex: '0 0 18px', display: 'block', overflow: 'visible' }}
    >
      <path d={ICON[name]} />
    </svg>
  );
}
