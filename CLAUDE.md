# Castle Game

**Castle Game** is a new browser game of Ed's (2026-12-25). What the game is, how it plays and what it looks like, Ed tells the coordinator in its session, and the coordinator records it here.

When this file describes the code differently from how it is, follow the code, say so, and fix this file in the same PR; when it is hard to tell which is right, ask Ed (a builder through its coordinator). Rules about how we work still win: see dev-ops AGENTS.md.

- **Owner:** Ed (`edsaperia`). Repository `edsaperia/castle`, public, created empty by Ed on 2026-12-25; this file and `.claude/settings.json` are its first commit, by the dev-ops coordinator.
- **Planned shape** (Ed, 2026-12-25: "a browser game like Night Factor"): a static web game, built and published to GitHub Pages on every push to `main`, with its tests and build checked on every pull request. Nothing is built yet; the coordinator proposes the stack to Ed before the first build.
- **The game so far** (Ed, 2026-12-25, answering question 1): "I'm not sure what this game is about yet, but there is going to be a procedurally generated 3d castle, and I'd like to start with working on that." So the first work is the castle generator; the rest of the game is undecided.
- **Stack** (Ed, 2026-12-25, answering question 2: "The engineering approach sounds fine, but I'd like to talk about how we're going to procedurally generate the castle first."): TypeScript, Three.js, Vite and vitest, as Night Factor; tests and build checked on every PR, deployed to Pages on every merge. Proposed with it and not yet ruled: each castle comes from a seed number; the generator (layout as plain data) is kept apart from the drawing. No build starts until Ed and the coordinator have settled how the castle is generated.
- **Generation method** (Ed, 2026-12-25, answering question 3: "Modular grid. Maybe we can make it more interesting by not using a simple cube grid."): the castle is assembled from modular pieces placed in the cells of a grid by rules about which pieces may sit next to which; the grid is not a plain cube grid. Its shape is question 4.
- **GitHub Pages must be switched on by Ed** (repository Settings, Pages, Source: GitHub Actions) before the first deploy, or that deploy fails with a 404, as Night Factor's first one did (2026-12-05).
- **Deploys:** once the deploy workflow exists, every push to `main` deploys, so every change reaches `main` by pull request and merging is Ed's decision (dev-ops CONVENTIONS, *Branches and merging*). A documents-only change rides the next real pull request or waits for Ed's word.
- **How the project is run:** by the Castle Coordinator, under the shared rules in `edsaperia/dev-ops` (AGENTS.md, then owner/PROFILE.md, which is Ed; CONVENTIONS.md). Ed works with the coordinator directly in its session. It asks him one decision at a time, multiple choice with the recommended option first, and records each ask under *Waiting on Ed* the same turn. Each builder brief carries the coordinator's session id, so a finished builder can wake it.
- **This repository is public:** no keys, tokens or private material are committed here.

## Waiting on Ed

Every open ask of Ed, recorded the turn it is made; an item is removed when he answers.

- **4. The shape of the grid** (asked 2026-12-25 23:50 UTC, in the coordinator's session): which non-cube grid the modular pieces sit on. Offered: an irregular four-sided grid (hexagons and triangles split into four-sided cells, then relaxed into organic shapes, stacked in floors; pieces made for a square cell are bent to fit each cell); a radial grid (rings and spokes round a centre, suited to concentric walls and round towers); a hexagonal grid (six-sided columns stacked in floors); a free-polygon grid (cells of any shape, Voronoi). Coordinator recommends the irregular four-sided grid.

## Glossary

Literal, stable names for the game's parts, added as they are decided.
