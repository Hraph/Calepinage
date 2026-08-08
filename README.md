# Calepinage parquet

Simulateur de calepinage de parquet : plan de pose éditable, métré, comparatif
des modes de joints et liste de coupes détaillée. L'outil calcule la répartition
des rangs, la trame des joints de bout, les coupes et le réemploi des chutes,
en tenant compte des placards/retraits, du hors d'aplomb des murs et du jeu
périphérique.

**En ligne :** https://hraph.github.io/calepinage/

## Stack

- **TypeScript** strict, découpé en modules (voir ci-dessous).
- **Vite** pour le dev et le build.
- **Vitest** pour les tests du moteur de calcul.
- Rendu **SVG** en vanilla JS/TS, sans framework.

## Développement

Node 20 requis (voir `.nvmrc`).

```bash
nvm use          # Node 20
npm install
npm run dev      # serveur de dev Vite
npm test         # tests Vitest du moteur
npm run build    # typecheck + build de production dans dist/
npm run preview  # sert le build de production localement
```

## Structure

```
src/
  engine/          moteur PUR (aucun accès DOM) — testé
    layout.ts      calcul des rangs, coupes, chutes, réemploi
    bench.ts       comparatif des modes de joints
    types.ts       modèle de données
    constants.ts   EPS, SNAP, seuil DTU
    layout.test.ts tests Vitest (valeurs de référence)
  state.ts         lecture des champs du DOM -> EngineState
  store.ts         état applicatif mutable (blocs, sélection, overrides)
  storage.ts       sauvegarde/restauration (localStorage)
  render/
    draw.ts        rendu SVG du plan
    panels.ts      orchestrateur render() + panneaux (métré, notes, liste)
  interactions.ts  écouteurs d'événements (drag, poignées, boutons)
  dom.ts           utilitaires DOM ($, fmt, PAS)
  main.ts          point d'entrée
```

Le cœur métier (`src/engine`) est une fonction pure `layout(state, blocks,
overrides)` : elle ne touche jamais au DOM, ce qui la rend testable et
déterministe.

## Déploiement

Le workflow `.github/workflows/deploy.yml` build, teste et déploie sur GitHub
Pages à chaque push sur `main`.

> **Prérequis une seule fois :** dans le dépôt GitHub, aller dans
> **Settings → Pages → Build and deployment** et choisir **Source = GitHub
> Actions**. Sans cette activation, le premier déploiement échoue.
