import { useRef } from 'react';
import { useIsMobile } from '../../../hooks/useResponsive';
import { useExportImport } from '../../../hooks/useExportImport';
import { usePlanStore, type PlanTool } from '../../../store/usePlanStore';
import type { Item } from '../../../types/planProps';
import { ToolbarIcon } from './ToolbarIcon';

const ITEMS: Item[] = [
  { kind: 'tool', tool: 'select', icon: 'select', label: 'Sélection' },
  { kind: 'action', id: 'multi', icon: 'multi', label: 'Multi-points' },
  { kind: 'tool', tool: 'move', icon: 'move', label: 'Déplacer' },
  { kind: 'sep' },
  { kind: 'tool', tool: 'draw', icon: 'draw', label: 'Tracer' },
  { kind: 'tool', tool: 'walls', icon: 'walls', label: 'Murs' },
  { kind: 'tool', tool: 'start', icon: 'start', label: 'Mur de départ' },
  { kind: 'tool', tool: 'obstacle', icon: 'obstacle', label: 'Obstacle' },
  { kind: 'tool', tool: 'door', icon: 'door', label: 'Porte' },
  { kind: 'tool', tool: 'window', icon: 'window', label: 'Fenêtre' },
  { kind: 'sep' },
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
  const s = usePlanStore();
  const isMobile = useIsMobile();
  const { downloadJson, importText } = useExportImport();
  const fileRef = useRef<HTMLInputElement>(null);

  const onImportFile = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void file.text().then((text) => {
      try {
        importText(text);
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
      // Delete the current selection if any, otherwise wipe the whole plan.
      case 'clear': return void (s.deleteSelection() || s.clearAll());
      case 'grid': return s.toggleGrid();
      case 'magnet': return s.toggleMagnet();
      case 'save': return void downloadJson();
      case 'import': return fileRef.current?.click();
    }
  };

  const row = (active: boolean, opts?: { danger?: boolean; disabled?: boolean }): React.CSSProperties => ({
    display: 'flex',
    // Touch has no hover, so `title` tooltips never show: stack a small caption
    // under each icon on mobile so every tool is self-explanatory.
    flexDirection: isMobile ? 'column' : 'row',
    alignItems: 'center',
    justifyContent: isMobile ? 'center' : 'flex-start',
    gap: isMobile ? 4 : 10,
    whiteSpace: 'nowrap',
    // Horizontal bar on mobile: labelled pills that don't shrink.
    width: isMobile ? 'auto' : '100%',
    flex: isMobile ? '0 0 auto' : undefined,
    minHeight: isMobile ? 44 : undefined,
    padding: isMobile ? '6px 10px' : '7px 10px',
    borderRadius: 8,
    border: 'none',
    textAlign: isMobile ? 'center' : 'left',
    fontSize: isMobile ? 9.5 : 12.5,
    letterSpacing: isMobile ? '.02em' : undefined,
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
        const hasSel = s.hasSelection();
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
            <ToolbarIcon name={it.icon} />
            {label}
          </button>
        );
      })}
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onImportFile} />
    </div>
  );
}
