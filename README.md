# Calepinage parquet

Simulateur de calepinage de parquet : plan de pose éditable, métré, comparatif
des modes de joints et liste de coupes détaillée. L'outil calcule la répartition
des rangs, la trame des joints de bout, les coupes et le réemploi des chutes,
en tenant compte des obstacles/retraits, du hors d'aplomb des murs et du jeu
périphérique.

Le parcours est organisé en **3 étapes** (barre d'étapes en haut) :

1. **Plan** — dessin de la pièce et des obstacles (éditeur de géométrie sur canvas).
2. **Réglage de la pose** — sous-assistant *Configuration* : **Format** (taille de
   lame via cartes + jeu) puis **Pose** (choix du motif via cartes SVG), avec un
   aperçu d'échantillon en direct.
3. **Résultat** — calepinage rendu en SVG, métré/chiffrage, gestion des chutes et
   liste de coupes.

**En ligne :** https://hraph.github.io/calepinage/

## Stack

- **React 18** + **TypeScript** strict (le typecheck fait office de linter).
- **Vite** (+ `@vitejs/plugin-react`) pour le dev et le build.
- **Zustand** (état slicé, sans middleware, historique undo/redo manuel).
- **@emotion/styled** pour le style des composants (fichiers `*.styles.ts`
  co-localisés + `components/ui/primitives`) ; les tokens globaux restent dans
  `src/styles.css`.
- **Konva / react-konva** pour l'éditeur canvas (mode plan) ; **SVG en JSX
  idiomatique** pour la vue calepinage.
- **lz-string** pour encoder un plan partageable dans le hash de l'URL.
- **react-router** (une route aujourd'hui, structure prête).
- **Vitest** + **Testing Library** (environnement jsdom) pour les tests.

## Développement

Node 20 requis (voir `.nvmrc`).

```bash
nvm use            # Node 20
npm install
npm run dev        # serveur de dev Vite
npm test           # tests Vitest (moteur, io, domaine, composants)
npx tsc --noEmit   # typecheck seul (boucle rapide)
npm run build      # typecheck + build de production dans dist/
npm run preview    # sert le build de production localement
```

## Architecture

```
src/
  main.tsx                    point d'entrée (createRoot + BrowserRouter, basename = base Vite)
  router/AppRouter.tsx        routes ("/" -> SimulatorPage)
  pages/SimulatorPage.tsx     assistant 3 étapes (StepBar + contenu selon le mode)
  components/
    nav/StepBar.tsx           barre d'étapes + actions (export/import, partage, plein écran)
    config/                   étape 2 : sous-assistant Format / Pose + aperçu (usePreviewLayout)
    controls/                 panneaux de formulaire (Lame, Pose, Optimiser, Stock, Export/import, …)
    plan/
      canvas/                 éditeur de géométrie react-konva (murs, obstacles, ouvertures, zoom)
      svg/                    rendu SVG du calepinage (PlanSvg, Plank, PreviewSvg, projection)
      popover/                éditeur de lame en ligne
      toolbar/                barres d'outils, icônes, roue crantée de réglages
    takeoff/                  TakeoffTable, Notes, BenchTable, Progress, CutList, StockReuseTable
    ui/primitives             briques de style partagées (@emotion)
  services/
    layout/LayoutEngine.ts    calcul des rangs, coupes, chutes, réemploi (pur, DOM-free)
    layout/…                  helpers purs (rowDistribution, blockProjection, bevels, reuseResolver)
    BenchService.ts           comparatif des modes de joints
    ExportService.ts          document d'échange JSON typé
    ImportService.ts          import + erreurs (ImportError)
    ShareLinkService.ts       encode/décode un plan dans l'URL (lz-string)
    SnapshotMigrator.ts       migration de version de l'instantané
    StorageService.ts         persistance (Claude storage / localStorage)
  store/
    usePlanStore.ts           store Zustand composé de slices
    slices/                   geometry, blocks, stock, form, rows, ui, history, snapshot
    history.ts                undo/redo manuel (snapshot du business state, coalescing ~500 ms)
  hooks/                      useLayout (moteur mémoïsé), usePersistence, useExportImport, …
  domain/                     constants, engineState (form -> EngineState), form (defaults, snapshot)
  types/                      modèle de données typé — toutes les déclarations de types y vivent
```

Le pipeline de calcul est à sens unique et déterministe : `form + geometry`
→ `toEngineState()` → `LayoutEngine.compute()` (pur, ne touche jamais au DOM)
→ `LayoutResult`. `useLayout()` mémoïse ce résultat pour les composants.

### Export / import / partage versionnés

Le plan s'exporte en JSON lisible (`ExportService`) avec un bloc `_etat`
machine. À l'import (`ImportService`), l'instantané passe par `SnapshotMigrator`
qui monte les anciennes versions au format courant et reste tolérant aux
versions plus récentes — un fichier exporté par une future version reste
importable. `ShareLinkService` encode un plan complet dans le hash de l'URL
(lz-string) ; un lien partagé prend le pas sur la sauvegarde locale au chargement.

## Déploiement

Le workflow `.github/workflows/deploy.yml` build, teste et déploie sur GitHub
Pages à chaque push sur `main`.

> **Prérequis une seule fois :** dans le dépôt GitHub, aller dans
> **Settings → Pages → Build and deployment** et choisir **Source = GitHub
> Actions**. Sans cette activation, le premier déploiement échoue.
