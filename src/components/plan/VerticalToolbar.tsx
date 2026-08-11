import { useRef } from 'react';
import { ImportService } from '../../services/ImportService';
import { ExportService } from '../../services/ExportService';
import { useLayout } from '../../hooks/useLayout';
import { useIsMobile } from '../../hooks/useResponsive';
import { usePlanStore, type PlanTool } from '../../store/usePlanStore';

const importer = new ImportService();
const exporter = new ExportService();

/** 24×24 stroke icons (currentColor). */
const ICON: Record<string, string> = {
  select: 'M5 3l5 16 2.2-6.8L19 10z',
  multi: 'M9 6h11M9 12h11M9 18h11M3.5 5l1.4 1.4L7.5 4M3.5 11l1.4 1.4L7.5 10M3.5 17l1.4 1.4L7.5 16',
  move: 'M12 3v18M3 12h18M12 3l-2.5 2.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5',
  walls: 'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
  start: 'M6 21V4M6 4h11l-2.5 3.5L17 11H6',
  pillar: 'M12 2l8 4.5v9L12 20l-8-4.5v-9zM12 2v18M4 6.5l8 4.5 8-4.5',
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
};

function Icon({ name }: { name: string }): JSX.Element {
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
      style={{ width: 18, height: 18, flex: '0 0 18px', display: 'block' }}
    >
      <path d={ICON[name]} />
    </svg>
  );
}

type Item =
  | { kind: 'tool'; tool: PlanTool; icon: string; label: string }
  | { kind: 'action'; id: string; icon: string; label: string }
  | { kind: 'sep' };

const ITEMS: Item[] = [
  { kind: 'tool', tool: 'select', icon: 'select', label: 'Sélection' },
  { kind: 'action', id: 'multi', icon: 'multi', label: 'Multi-points' },
  { kind: 'tool', tool: 'move', icon: 'move', label: 'Déplacer' },
  { kind: 'tool', tool: 'walls', icon: 'walls', label: 'Murs' },
  { kind: 'tool', tool: 'start', icon: 'start', label: 'Départ' },
  { kind: 'tool', tool: 'pillar', icon: 'pillar', label: 'Pilier' },
  { kind: 'tool', tool: 'door', icon: 'door', label: 'Porte' },
  { kind: 'tool', tool: 'window', icon: 'window', label: 'Fenêtre' },
  { kind: 'tool', tool: 'measure', icon: 'measure', label: 'Mesurer' },
  { kind: 'sep' },
  { kind: 'action', id: 'undo', icon: 'undo', label: 'Annuler' },
  { kind: 'action', id: 'redo', icon: 'redo', label: 'Rétablir' },
  { kind: 'action', id: 'clear', icon: 'trash', label: 'Tout effacer' },
  { kind: 'sep' },
  { kind: 'action', id: 'grid', icon: 'grid', label: 'Grille' },
  { kind: 'action', id: 'magnet', icon: 'magnet', label: 'Aimant' },
  { kind: 'sep' },
  { kind: 'action', id: 'save', icon: 'save', label: 'Enregistrer' },
  { kind: 'action', id: 'import', icon: 'import', label: 'Importer' },
];

/** The dark vertical tool menu shown in "mode plan" (reproduces the reference). */
export function VerticalToolbar(): JSX.Element {
  const d = useLayout();
  const s = usePlanStore();
  const isMobile = useIsMobile();
  const fileRef = useRef<HTMLInputElement>(null);

  const onSave = (): void => {
    try {
      const doc = exporter.build(s.form, d, s.blocks, s.rowOv, s.seq, s.laid, s.validated, new Date().toISOString(), s.stock, s.stockSeq, s.geometry);
      const text = JSON.stringify(doc, null, 2);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.download = `calepinage-${doc.room.width}x${doc.room.depth}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch {
      /* download blocked here */
    }
  };

  const onImportFile = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void file.text().then((text) => {
      try {
        s.applySnapshot(importer.parse(text).snapshot);
      } catch {
        /* invalid file */
      }
    });
  };

  const activeTool = (t: PlanTool): boolean => s.tool === t && !(t === 'select' && s.multi);
  const toggleActive: Record<string, boolean> = { multi: s.multi, grid: s.grid, magnet: s.magnet };
  const disabled: Record<string, boolean> = { undo: s.past.length === 0, redo: s.future.length === 0 };

  const onAction = (id: string): void => {
    switch (id) {
      case 'multi': return s.toggleMulti();
      case 'undo': return s.undo();
      case 'redo': return s.redo();
      case 'clear': return s.selectedVertices.length ? s.deleteSelected() : s.clearAll();
      case 'grid': return s.toggleGrid();
      case 'magnet': return s.toggleMagnet();
      case 'save': return onSave();
      case 'import': return fileRef.current?.click();
    }
  };

  const row = (active: boolean, opts?: { danger?: boolean; disabled?: boolean }): React.CSSProperties => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: isMobile ? 'center' : 'flex-start',
    gap: 10,
    // Horizontal bar on mobile: icon-only pills that don't shrink.
    width: isMobile ? 'auto' : '100%',
    flex: isMobile ? '0 0 auto' : undefined,
    minHeight: isMobile ? 44 : undefined,
    padding: isMobile ? '8px 12px' : '7px 10px',
    borderRadius: 8,
    border: 'none',
    textAlign: 'left',
    fontSize: 12.5,
    lineHeight: 1.1,
    fontWeight: 600,
    cursor: opts?.disabled ? 'default' : 'pointer',
    opacity: opts?.disabled ? 0.4 : 1,
    color: opts?.danger ? 'var(--flag)' : active ? '#fff' : 'var(--chalk)',
    background: active ? (opts?.danger ? 'transparent' : 'var(--cote)') : 'transparent',
  });

  return (
    <div
      style={{
        width: isMobile ? '100%' : 168,
        flex: isMobile ? '0 0 auto' : '0 0 168px',
        background: 'var(--panel)',
        border: '1px solid var(--rule)',
        borderRadius: 12,
        padding: 8,
        display: 'flex',
        flexDirection: isMobile ? 'row' : 'column',
        gap: isMobile ? 4 : 1,
        overflowX: isMobile ? 'auto' : undefined,
        WebkitOverflowScrolling: 'touch',
        boxShadow: '0 10px 30px rgba(0,0,0,.35)',
      }}
    >
      {ITEMS.map((it, i) => {
        if (it.kind === 'sep')
          return (
            <div
              key={`s${i}`}
              style={
                isMobile
                  ? { flex: '0 0 1px', alignSelf: 'stretch', background: 'var(--rule)', margin: '2px 2px' }
                  : { height: 1, background: 'var(--rule)', margin: '4px 6px' }
              }
            />
          );
        const active = it.kind === 'tool' ? activeTool(it.tool) : !!toggleActive[it.id];
        const dis = it.kind === 'action' && disabled[it.id];
        const danger = it.kind === 'action' && it.id === 'clear';
        const hasSel = s.selectedVertices.length > 0;
        const label = it.kind === 'action' && it.id === 'clear' && hasSel ? 'Supprimer' : it.label;
        return (
          <button
            key={it.kind === 'tool' ? it.tool : it.id}
            type="button"
            disabled={dis}
            title={label}
            style={row(active, { danger, disabled: dis })}
            onClick={() => (it.kind === 'tool' ? s.setTool(it.tool) : onAction(it.id))}
          >
            <Icon name={it.icon} />
            {!isMobile && label}
          </button>
        );
      })}
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onImportFile} />
    </div>
  );
}
