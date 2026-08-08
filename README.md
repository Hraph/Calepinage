# Calepinage parquet

Simulateur de calepinage de parquet : plan de pose éditable, métré, comparatif
des modes de joints et liste de coupes détaillée. L'outil calcule la répartition
des rangs, la trame des joints de bout, les coupes et le réemploi des chutes,
en tenant compte des placards/retraits, du hors d'aplomb des murs et du jeu
périphérique.

**En ligne :** https://hraph.github.io/calepinage/

## Stack

- **React 18** + **TypeScript** strict.
- **Vite** (+ `@vitejs/plugin-react`) pour le dev et le build.
- **Zustand** pour l'état applicatif.
- **react-router** (une route aujourd'hui, structure prête).
- **Vitest** + **Testing Library** (environnement jsdom) pour les tests.
- Rendu **SVG en JSX idiomatique** ; logique métier en **classes de services**.

## Développement

Node 20 requis (voir `.nvmrc`).

```bash
nvm use          # Node 20
npm install
npm run dev      # serveur de dev Vite
npm test         # tests Vitest (moteur, io, domaine, composants)
npm run build    # typecheck + build de production dans dist/
npm run preview  # sert le build de production localement
```

## Architecture

```
src/
  main.tsx                 point d'entrée (createRoot + BrowserRouter)
  router/AppRouter.tsx     routes ("/" -> SimulatorPage)
  pages/SimulatorPage.tsx  compose la sidebar (contrôles) et la colonne résultats
  components/
    controls/              panneaux de formulaire (Pièce, Lame, Pose, Blocs, Export/import, …)
    plan/                  rendu SVG : PlanSvg, Plank, BlockShape, PhaseHandle, Dimensions, projection
    metre/                 MetreTable, Notes, BenchTable, CutList
  services/                logique métier — 1 classe par fichier
    LayoutEngine.ts        calcul des rangs, coupes, chutes, réemploi (pur)
    BenchService.ts        comparatif des modes de joints
    ExportService.ts       document d'échange JSON typé
    ImportService.ts       import + erreurs (ImportError)
    SnapshotMigrator.ts    migration de version de l'instantané
    StorageService.ts      persistance (Claude storage / localStorage)
  store/usePlanStore.ts    état Zustand (form, blocs, overrides, sélection)
  hooks/                   useLayout (moteur mémoïsé), usePersistence (restore + auto-save)
  domain/                  constants, engineState (form -> EngineState), form (defaults, snapshot)
  types/                   modèle de données typé (engine, form, snapshot, io)
```

Le cœur métier (`services/LayoutEngine`) est **pur** : `compute(state, blocks,
overrides)` ne touche jamais au DOM, ce qui le rend testable et déterministe.

### Export / import versionné

Le plan s'exporte en JSON lisible (`ExportService`) avec un bloc `_etat`
machine. À l'import (`ImportService`), l'instantané passe par `SnapshotMigrator`
qui monte les anciennes versions au format courant et reste tolérant aux
versions plus récentes — un fichier exporté par une future version reste
importable.

## Déploiement

Le workflow `.github/workflows/deploy.yml` build, teste et déploie sur GitHub
Pages à chaque push sur `main`.

> **Prérequis une seule fois :** dans le dépôt GitHub, aller dans
> **Settings → Pages → Build and deployment** et choisir **Source = GitHub
> Actions**. Sans cette activation, le premier déploiement échoue.
