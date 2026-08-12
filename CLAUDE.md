# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

**Calepinage parquet** — a client-only React app that simulates parquet flooring layout: it computes row distribution, end-joint patterns, cuts, off-cut reuse and a takeoff, accounting for obstacles, out-of-square walls and perimeter gap. No backend; deploys to GitHub Pages. The user-facing UI strings and the domain vocabulary are **in French**, but all code (identifiers) and comments are written **exclusively in English** — never write comments or code in French.

Domain glossary (recurs everywhere): calepinage = layout plan, lame = plank, rang/rangée = row, coupe = cut, chute = off-cut, réemploi = reuse, métré = takeoff, trame = joint pattern, joint de bout = end joint, obstacle/bloc = no-placement zone, mur = wall, départ = starting wall, jeu = gap/play.

## Commands

Node 20 required (`.nvmrc`). No lint script exists — TypeScript strict mode is the linter.

```bash
npm run dev             # Vite dev server
npm run build           # tsc --noEmit && vite build  (typecheck is part of build)
npm test                # Vitest run (all)
npm run test:watch      # Vitest watch
npx tsc --noEmit        # typecheck only (fast feedback loop)
npx vitest run src/domain/optimize.test.ts   # a single test file
npx vitest run -t "reuse"                     # tests matching a name
```

After any change, the bar to clear is: `npx tsc --noEmit` clean **and** `npm test` green (172 tests). tsconfig enables `noUnusedLocals`/`noUnusedParameters`/`verbatimModuleSyntax`, so unused imports and value-vs-type import mistakes fail the build.

## Architecture

### The pure compute pipeline (the heart)

Everything flows one way and the core is DOM-free and deterministic:

```
form + geometry  →  toEngineState()      →  LayoutEngine.compute()  →  LayoutResult
(store)             (domain/engineState)    (services/layout, pure)     (rendered)
```

- `useLayout()` (`src/hooks/useLayout.ts`) memoizes `LayoutEngine.compute(...)` over the store inputs. It is the single source of the computed `LayoutResult` (`d`) that pages/components render.
- `LayoutEngine.compute()` (`src/services/layout/LayoutEngine.ts`) never touches the DOM — keep it that way. Its pure helpers live alongside it (`rowDistribution.ts`, `blockProjection.ts`, `bevels.ts`, `reuseResolver.ts`). The plank-trame / phase-selection heuristic inside `compute()` depends on cross-row joint history — do not extract or reorder it casually.
- Coordinate frames matter: geometry is stored in **room millimetres**; the engine works in the **laying frame** (`U × V`, inset by `gap`). `src/components/plan/svg/projection.ts` (`makePx`, `uFromMM`, `screenToMM`) maps between screen/SVG and laying-frame coordinates.

### Dual-mode plan editor

`src/components/plan/PlanEditor.tsx` (the folder's only root file + external entry, imported by `SimulatorPage`) switches on `store.mode`. The rest of `src/components/plan/` is split into concern subfolders: **`canvas/`** (Konva plan-mode editor), **`svg/`** (SVG laying plan), **`popover/`** (plank editor), **`toolbar/`** (tool menus/bars).
- **`plan` mode** → `canvas/PlanCanvas.tsx`, a **react-konva** canvas for editing room geometry (drag vertices/walls, lock lengths & angles, obstacles, openings, pan/zoom, touch/pinch). Because Konva paints on `<canvas>`, CSS variables are unavailable — theme colours are duplicated as JS in `canvas/canvasTheme.ts`. Pointer interaction (hit-testing, drag, pinch) lives in `canvas/usePlanInteraction.ts`; the `Walls`/`Obstacles`/`Openings`/… siblings are display-only components fed props, and HTML overlays are composed via `canvas/CanvasOverlays.tsx`.
- **`calepinage` mode** → `svg/PlanSvg.tsx`, idiomatic **SVG** rendering of the computed laying plan (planks, labels, void strips, draggable trame joint handles). Element construction is factored into `svg/PlanSvgBuilders.tsx`; screen↔laying-frame mapping is in `svg/projection.ts`.

Plan JSON I/O (build/download/copy/share/import) is shared between the export panel and the toolbar via `src/hooks/useExportImport.ts` — put export/import logic there, not in components.

`SimulatorPage.tsx` composes the controls sidebar (`components/controls/`) with the plan + takeoff column (`components/takeoff/`: TakeoffTable, CutList, BenchTable, Progress, Notes).

### State: Zustand, sliced, hand-rolled history

`src/store/usePlanStore.ts` composes slices from `src/store/slices/` (geometry, blocks, stock, form, rows, ui, history, snapshot). **No middleware.**

- **Undo/redo is manual** (`src/store/history.ts`): every mutating action routes through `commit()`, which snapshots only the *tracked* business state and coalesces same-tag edits within ~500 ms so a drag/typing burst is one undo step. `applySnapshot`/`clearAll`/undo/redo reset the coalescing tag.
- Cross-slice invariants to preserve when editing actions: form/optimize edits and most geometry edits **reset `rowOv`** (manual joint overrides); `toggleLock` (laid) and `toggleValidated` are mutually exclusive; `laid`/`validated` rows freeze their computed geometry.
- Public store API is `usePlanStore` plus `PlanTool`/`PlanMode` re-exported from `usePlanStore.ts`. Consumers import only these; slices are internal.

### Types

**All `type`/`interface` declarations live under `src/types/`** — this is an enforced convention. Modules import their types (including component prop types and store types) from `src/types/...`; do not declare exported/shared types inside feature files. `src/types/geometry/` uses one-concept-per-file with a barrel `index.ts`.

### Styling

Component styling uses **`@emotion/styled`** — prefer styled components over inline `style={{…}}` objects. Conventions:

- **Co-locate** styled components in a sibling `*.styles.ts` per feature (e.g. `config/config.styles.ts`, `nav/StepBar.styles.ts`, `takeoff/takeoff.styles.ts`, `controls/stock.styles.ts`, `pages/SimulatorPage.styles.ts`). The component file imports its presentational pieces from there and stays about markup/logic.
- **Shared, cross-feature primitives** live in `src/components/ui/primitives.ts` (`Label`, `Duo`, `RightValue`, `CheckRow`, `Row`, `Metre`, …). Reuse these instead of re-declaring the same box.
- **Theme tokens are CSS variables** (`--ground`, `--panel`, `--cote`, `--oak-*`, …) defined in `src/styles.css`; reference them as `var(--…)` inside styled templates. `styles.css` also keeps the base **raw-element** rules (native `input`/`select`/`button`/`textarea`, `fieldset`) and the plan-editor interaction utility classes (`.pk`, `.blk`, `.hdl`, `.ph`, `.flag`, `.ok`) that are targeted from Konva markup, injected HTML strings and tests — do not port those to emotion.
- The Konva canvas can't use CSS variables (it paints on `<canvas>`), so its colours stay duplicated as JS in `canvas/canvasTheme.ts` — see the Dual-mode plan editor note.

### Persistence, sharing, versioned snapshots

- `usePersistence()` (`src/hooks/usePersistence.ts`) restores once on mount then debounced-autosaves; it gates saves on `store.loading` to avoid clobbering during restore.
- `StorageService` abstracts the persistence backend (Claude storage / `localStorage`). `ShareLinkService` encodes a plan into the URL hash (lz-string) — a shared link takes precedence over the local save on load.
- Import/export go through `ExportService` (readable JSON + machine `_etat` block) and `ImportService`; `SnapshotMigrator` upgrades older snapshot versions to current and is **forward-tolerant** (a file from a newer app version still imports).

## Testing notes

Vitest runs in jsdom. `vite.config.ts` remaps the bare `konva` specifier to its browser build (`konva/lib/index.js`) because the node entry needs the native `canvas` module jsdom lacks — leave sub-path Konva imports untouched. Pure domain/engine logic (`domain/`, `services/`) is where the meaningful test coverage lives; prefer testing there over canvas/DOM.
