# Castle Game

**Castle Game** is a new browser game of Ed's (2026-12-25). What the game is, how it plays and what it looks like, Ed tells the coordinator in its session, and the coordinator records it here.

When this file describes the code differently from how it is, follow the code, say so, and fix this file in the same PR; when it is hard to tell which is right, ask Ed (a builder through its coordinator). Rules about how we work still win: see dev-ops AGENTS.md.

- **Owner:** Ed (`edsaperia`). Repository `edsaperia/castle`, public, created empty by Ed on 2026-12-25; this file and `.claude/settings.json` are its first commit, by the dev-ops coordinator.
- **Planned shape** (Ed, 2026-12-25: "a browser game like Night Factor"): a static web game, built and published to GitHub Pages on every push to `main`, with its tests and build checked on every pull request.
- **The game so far** (Ed, 2026-12-25): "I'm not sure what this game is about yet, but there is going to be a procedurally generated 3d castle, and I'd like to start with working on that." The rest of the game is undecided.
- **Stack** (Ed, 2026-12-25: "The engineering approach sounds fine"): TypeScript, Three.js, Vite and vitest, as Night Factor. Each castle comes from a castle recipe and a seed number, and the generator (plain data) is kept apart from the drawing.
- **The code**, one line per part, so that each change edits its own line (Ed, 2026-12-26: refactor for parallel builders). Add a line for a new part; keep each to one line.
  - `src/grid/`: the sketch grid as plain data (`grid.ts`: cuts to cells; `patterns.ts`: the page's four patterns).
  - `src/rng.ts`: the seeded random generator.
  - `src/recipe/`: the castle recipe and its refusals.
  - `src/topology/`: the topology made from it ([docs/TOPOLOGY.md](docs/TOPOLOGY.md)).
  - `src/symmetry/`: the kinds of symmetry the grid has. `src/diagram/`: its diagram in SVG.
  - The critical route: what a heist asks a castle to be built round, `src/recipe/criticalRoute.ts`, put on the paths by `src/topology/criticalStops.ts` and answered by `src/floorplan/criticalAnswer.ts` ([docs/CRITICAL_ROUTE.md](docs/CRITICAL_ROUTE.md)).
  - `src/floorplan/`: the topology laid out on the grid ([docs/FLOORPLAN.md](docs/FLOORPLAN.md)).
  - `src/sky/`: the sky and the light it gives (season, hour and weather to colours, sun, moon, fog and lights).
  - `src/terrain/`: the terrain ([docs/TERRAIN.md](docs/TERRAIN.md)).
  - `src/render/`: the drawing; it reads the data above, never the other way.
  - `src/architecture/`: sketches of architectural features ([docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)): Three.js geometry from the grid's cells, with no colours, lights or camera.
  - `src/materials/`: surface textures from a seed as plain pixels; only `library.ts` and `variedMaterial.ts`, which keeps them from looking repeated ([docs/TEXTURES.md](docs/TEXTURES.md)), turn them into Three.js materials.
  - `src/props/`: small objects from Three.js geometry and those materials, at sizes set through `src/scale.ts`.
  - Furnishings: `src/fitting.ts` works out how many whole repeats of a window, carpet, tapestry, table, fire or bookshelf fit a space, and `src/props/` builds them ([docs/FURNISHINGS.md](docs/FURNISHINGS.md)); `src/furnishings/` is the page that shows those.
  - Flags, pennants and banners: cloth that moves in the sky's wind, made in `src/materials/flags.ts` and `src/props/cloths.ts`, placed by `src/castle/cloths.ts` ([docs/FLAGS.md](docs/FLAGS.md)).
  - Garden pieces (statues, fountains, hedges and the rest, for courts): made in `src/props/garden.ts`, placed by `src/castle/garden.ts` ([docs/GARDENS.md](docs/GARDENS.md)).
  - Planted gardens (flower beds, knot gardens, roses, topiary and the hedge maze): made in `src/props/plants.ts` and `src/castle/maze.ts`, planted in the grounds by `src/castle/planting.ts` ([docs/PLANTING.md](docs/PLANTING.md)).
  - Dentils (rows of small blocks under ledges): sized in `src/dentilFitting.ts`, painted in `src/materials/dentils.ts`, placed by `src/castle/dentils.ts`; string courses and mouldings over windows and doorways in `src/castle/mouldings.ts` ([docs/DENTILS.md](docs/DENTILS.md)).
  - Doors, gates and portcullises: sized in `src/doorFitting.ts`, made in `src/props/doors.ts`, placed by `src/castle/doors.ts` ([docs/DOORS.md](docs/DOORS.md)).
  - Iron railings outside: `src/props/railings.ts` and `src/castle/railings.ts` ([docs/RAILINGS.md](docs/RAILINGS.md)).
  - Entrances (gatehouses, moats, barbicans, porches): `src/castle/entrances.ts` and `entranceStone.ts`; the road up to them, `approach.ts` ([docs/ENTRANCES.md](docs/ENTRANCES.md)).
  - Weathering of the stone, and ivy, wisteria and roses on the walls: `src/castle/weathering.ts`, `rainStreaks.ts` and `wallPlants.ts`, with pictures from `src/materials/climbers.ts` ([docs/WEATHERING.md](docs/WEATHERING.md)).
  - The castle's grounds (lawns and garden plots, which the road goes through): `src/castle/grounds.ts` ([docs/GROUNDS.md](docs/GROUNDS.md)).
  - Walkways at height (galleries, balconies, stairs up courts' walls, stone balustrades) and cloisters: placed on the finished plan by `src/floorplan/walkways.ts`, built by `src/castle/walkways.ts`, with the balusters in `src/props/balusters.ts` ([docs/WALKWAYS.md](docs/WALKWAYS.md)).
  - Arms (shields, weapons and armour on the walls): sized in `src/armsFitting.ts`, painted in `src/materials/arms.ts`, made in `src/props/arms.ts`, placed by `src/castle/furnish.ts` ([docs/ARMS.md](docs/ARMS.md)).
  - Chamber furniture: sized in `src/furnitureFitting.ts`, painted in `src/materials/furniture.ts`, made by `src/props/furniture.ts`, placed by `src/castle/chambers.ts`, which also says what each chamber is for ([docs/FURNITURE.md](docs/FURNITURE.md)).
  - Paintings (eight subjects, three frames, three sizes; a set for each castle, with its house's portraits): chosen in `src/paintingFitting.ts`, painted in `src/materials/paintings/`, made in `src/props/furnishings.ts`, hung by `src/castle/furnish.ts` ([docs/PAINTINGS.md](docs/PAINTINGS.md)).
  - Kitchens, stables and store rooms: chosen by `src/castle/workRooms.ts`; their pieces, and a library's, are more chamber furniture, made in `src/props/kitchen.ts`, `stables.ts`, `stores.ts` and `library.ts` ([docs/FURNITURE.md](docs/FURNITURE.md)).
  - The tavern, the game's opening scene: `src/tavern/` draws it (the crew at a table with a castle's plan on it), and `opening.ts` there takes a heist from its table, by a flight round the castle, to the fox on the wall, and home to the table at its end; `briefing.ts` writes what the narrator says; over pictures of the room that the Blender scripts in `art/tavern/` make ([docs/TAVERN.md](docs/TAVERN.md)).
  - The page drawn sideways on an upright phone: `src/player/drawnPage.ts` and `turnedSliders.ts`, turned by `src/walkPage.css`; the castle's page uses its `--drawn-…` and `--safe-…` lengths, never `vw`, `vh` or `env(safe-area-…)` ([docs/PLAYER.md](docs/PLAYER.md)).
  - `src/workshop/`: the page that shows the materials and the other props.
  - `src/player/`: the player ([docs/PLAYER.md](docs/PLAYER.md)). `src/walk/`: the ground it is tried on.
  - The third-person camera: `src/player/followCamera.ts`, with the *View* switch in `settings.ts` ([docs/FOX.md](docs/FOX.md)).
  - The crew the player can play as (fox, mouse, bat, dachshund): `src/crew/`, a file for each animal and a line in `crew.ts`; `figure.ts` draws any of them, `motion.ts` and `acts.ts` move them all ([docs/CREW.md](docs/CREW.md), [docs/FOX.md](docs/FOX.md)).
  - The storybook crew (all four), from model files: `art/storybook/` (Python) makes them, `src/crew/storybook/` plays and draws them ([docs/CREW.md](docs/CREW.md), *An animal from a model file*).
  - `src/play/`: prototypes of player abilities, off unless turned on: the crossbow, the grappling hook, climbing, carrying and wearing the crown, and the `hits` that other parts listen to ([docs/PROTOTYPES.md](docs/PROTOTYPES.md)). `src/prototypes/`: what every prototype shares: whether they are on, and what bolts can hit.
  - The heist's plan and its clock (`?heist`): `src/heist/` writes a seed's heist, has a castle built round it, tells the plan from what the castle gave, places minigames on its way (`games.ts`), its opening climb (`openingClimb.ts`) and the bat's flight in (`batFlight.ts`), times it and tells it a line at a time, cuts between the crew (`cuts.ts`, `cutView.ts`), between rounds offers to leave or go deeper (`rounds.ts`), and counts down, each scene adding its time (`countdown.ts`); `src/castle/features/heist.ts` draws its things; `heist.html` shows a plan as a timeline ([docs/HEIST.md](docs/HEIST.md)).
  - Minigames (the climb, the shot and the bat's glide; `?minigame=`): what they share is in `src/minigames/`, with a folder for each and a line in `minigames.ts`; drawn through `src/castle/features/minigames.ts` ([docs/MINIGAMES.md](docs/MINIGAMES.md)).
  - The scenes between the crew's turns: `src/heist/scenes/`: the closing and opening shots, the plan on the table between them, and how each gets away at the end; plain data but for `keyLight.ts`, `escapeProps.ts` and `outside.ts` ([docs/HEIST.md](docs/HEIST.md), *Scenes*).
  - Guards (prototype mode, `?play`): `src/guards/` walks, senses and draws them, `src/castle/features/guards.ts` puts them in the castle, and `src/prototypes/` holds the mode switch and the targets bolts strike ([docs/GUARDS.md](docs/GUARDS.md)).
  - The music: `src/music/` holds the themes, their players and the instruments' sounds, all made by code; `game/` has its five levels of tension and each character's tune; `player.ts` plays it, with the sounds made on another thread ([docs/MUSIC.md](docs/MUSIC.md)). `heistMusic.ts` plays it in a heist, and before one in the tavern and the flight, and `music.html` shows all of it.
  - `src/sounds/`: the page's one way out for sound (`speaker.ts`), the sounds of the world with their own *Sounds* switch (paws, hook, crossbow, fires, water, weather, birds, guards: `effects.ts` makes them, `ears.ts` says what the player is heard doing, `world.ts` plays them; [docs/SOUNDS.md](docs/SOUNDS.md)), and the tavern's fire and voices ([docs/MUSIC.md](docs/MUSIC.md), *The opening*).
  - `src/lighting/`: the shafts and pools of light from the windows ([docs/LIGHT.md](docs/LIGHT.md)).
  - `src/castle/`: the combined castle ([docs/CASTLE.md](docs/CASTLE.md)): it dresses a floor plan as stone, furnishes it, puts it on its land, all on other threads (`tasks.ts`), and draws what can be seen.
  - The page's own recipe, and how a castle's symmetry, curtain wall and site are rolled from its seed: `src/castle/wish.ts` ([docs/CASTLE.md](docs/CASTLE.md), *The castle where nothing is asked for*). `DEMO_RECIPE` in `createCastle.ts` is only a fixed example for tests.
  - Compound pillars: `src/castle/compoundPier.ts` (clustered piers in grand rooms, drawn by `dressCastle.ts` and the wide halls' and great arches' features) and `src/castle/vaultRibs.ts` (the wide vaults' ribs, from their shafts).
  - The chapel: chosen and laid out by `src/castle/chapel.ts` (the room that the floor plan laid out for it, with the recipe's `chapel: 'long'`, or the longest tall destination room; altar at the east end, pews, pulpit, lectern, font, tomb), its furniture made in `src/props/church.ts`, added by the `chapel` feature; `furnish.ts` leaves its room alone.
  - `src/castle/features/`: one file for each thing a castle has besides its walls, floors, roofs and land (doors, lamps, garden and the rest), listed in `src/castle/features.ts`. A new one needs its own files and one line there ([docs/CASTLE.md](docs/CASTLE.md), *Adding a feature*).
  - `tools/hunt/`: the fault hunter, which makes many castles and looks for faults in them (`npm run hunt`, [docs/HUNTER.md](docs/HUNTER.md)).
  - Three.js is used only by `src/render/`, `src/architecture/`, `src/materials/`, `src/props/`, `src/workshop/`, `src/furnishings/`, `src/walk/`, `src/lighting/`, `src/castle/`, `src/guards/view.ts`, `src/player/meshLevel.ts`, `src/crew/` (but not its `motion.ts`, `acts.ts` and `showing.ts`, and in its `storybook/` only `modelFigure.ts`), `src/play/playView.ts`, `src/heist/scenes/` (only `keyLight.ts`, `escapeProps.ts` and `outside.ts`) and `src/tavern/` (but not its `places.ts`, `lights.ts`, `crewAtTable.ts`, `flight.ts`, `foothold.ts`, `menu.ts`, `briefing.ts`, `narration.ts` and `opening.ts`), and the minigames' `stage.ts` and `view.ts` files.
- **Two sites** (Ed, 2026-12-27: "Can you put the game at edsaperia.github.io/heist"): `SITE=heist npm run build` builds this same code for https://edsaperia.github.io/heist/, where the front page is the heist; `src/site/sites.ts` holds all that differs, and `sites/heist/` the files of the repository `edsaperia/heist`, which publishes it ([docs/OFFLINE.md](docs/OFFLINE.md), *Two sites from one repository*).
- **The pages:** `npm run dev` serves sixteen (the heist's site has `index.html`, `heist.html` and `minigames.html`):
  - `index.html`: the combined castle, the site's front page (`castle.html` only sends older links there).
  - `grid.html`: the sketch grid. `architecture.html`: the features. `topology.html`: the diagram of a topology.
  - `terrain.html`: the terrain. `materials.html`: the materials and props. `sky.html`: the sky.
  - `walk.html`: the player. `light.html`: light from the windows. `floorplan.html`: the floor plan. `furnishings.html`: furnishings that fit any space. `heist.html`: a heist's plan as a timeline.
  - `crew.html`: the crew side by side, in any pose. `music.html`: the music's themes and its band. `tavern.html`: the tavern, the opening scene. `minigames.html`: a minigame to play by itself.
- **The checks:** `npm test`, `npm run typecheck` and `npm run build`. `npm test` runs the speed tests, whose names end `[timed]`, after the rest and one file at a time, so that heavy files running beside them don't slow them down. On GitHub the same tests run in parts side by side (`.github/workflows/tests.yml`), for pull requests and deploys alike. A new speed test is named the same way. Rather than raise vitest's limits (5 s for a test, 10 s for a hook), a test that needs a whole castle has it made in hooks, a step in each, by `castleInHooks` or `standInHooks` (`test/helpers/castleInHooks.ts`), and a slow check is split into a test for each castle.
- **Screenshots never go on `main`:** they go on the orphan branch `frames-store`, under `frames/pr<number>/`, and a pull request shows them by raw URL.
- **Offline** (Ed, 2026-12-26: "Please make an offline mode so someone can use this when not connected to the internet (once downloaded) (phones are the priority)"): `src/offline/` ([docs/OFFLINE.md](docs/OFFLINE.md)) is a Vite plugin that adds to the built site, and only there, a service worker (`service-worker.js`), a web app manifest and the home-screen icons. After a change there, also run `node test/browser/offline.ts` and `node test/browser/heistSite.ts`, which CI does not.
- **On an iPhone:** *Copy debug info* in the castle's cog copies a report that Ed can paste, `?debug` in its address shows a panel to screenshot, and `node test/browser/iphone.ts` checks the touch controls and the page's failure messages ([docs/CASTLE.md](docs/CASTLE.md), *When something goes wrong*). CI does not run it, so run it after a change to either.
- **The generator**, agreed by Ed and the coordinator on 2026-12-25/26 in [issue #5](https://github.com/edsaperia/castle/issues/5): castle recipe → topology (destination rooms and paths) → floor plan on the sketch grid, with symmetry → cells filled by piece rules. In full, with the grid's geometry: [docs/GENERATOR.md](docs/GENERATOR.md).
- **First build** (Ed, 2026-12-26, question 12): a thin slice through the whole pipeline, as three PRs in turn: (1) the project's scaffold and the sketch grid in 3D; (2) recipe → topology, with tests, drawn as a diagram; (3) a crude floor plan of that topology on the grid, with mirror symmetry, as plain 3D blocks.
- **The look** (Ed, 2026-12-26): the castle is "mostly made of a smooth, white stone", "not (entirely) ruined", inspired by the painting *Ruins of Holyrood*. Stone shows by tone, not by its joints: "take the emphasis away from the edges of the stone blocks and more towards different tones on the blocks themselves" (a whitewashed church wall as reference), "do the same with all the stone textures", and "make all of the textures have a bit of a painterly look". The lighting and mood reference for the combined demo is described in the register (#12). Each new castle in the demo rolls its own time of day, season and weather (Ed: "random each refresh").
- **The default castle** (Ed, 2026-12-27): "The default should be level 2 magic and random symmetry and random curtain wall". Symmetry and wall come first, and the rest of the recipe gives way where it must.
- **Scale** (Ed, 2026-12-26, from PR #9's calls): one grid unit, an octagon's edge, is **2 m**, and the **floor height is 2 units** (a 4 m storey). GitHub Pages is switched on (Ed, 2026-12-26); `main` deploys to https://edsaperia.github.io/castle/, whose front page is the walkable castle (Ed, 2026-12-26: "Put the castle at /castle").
- **Deploys:** every push to `main` deploys (`.github/workflows/deploy.yml`), so every change reaches `main` by pull request and merging is Ed's decision (dev-ops CONVENTIONS, *Branches and merging*). A documents-only change rides the next real pull request or waits for Ed's word.
- **How the project is run:** by the Castle Coordinator, under the shared rules in `edsaperia/dev-ops` (AGENTS.md, then owner/PROFILE.md, which is Ed; CONVENTIONS.md). Ed works with the coordinator directly in its session. It asks him one decision at a time, multiple choice with the recommended option first, and records each ask on GitHub the same turn: during a design discussion as a comment on that discussion's issue (Ed, 2026-12-25: one issue rather than a PR per answer), otherwise under *Waiting on Ed* here. Each builder brief carries the coordinator's session id, so a finished builder can wake it. Whenever the coordinator mentions a builder to Ed, it gives the link to that builder's session (Ed, 2026-12-26: "When you reference builders, please give me the link to their session.").
- **Deferred work:** the register is [issue #12](https://github.com/edsaperia/castle/issues/12) (item, why deferred, condition to act, where). The coordinator re-reads it at the end of each task.
- **This repository is public:** no keys, tokens or private material are committed here.

## Waiting on Ed

Every open ask of Ed, recorded the turn it is made; an item is removed when he answers. Design questions are on their discussion issue (#5 for the generator).

- (none open)

## Glossary

Literal, stable names for the game's parts, added as they are decided. Geometry in [docs/GENERATOR.md](docs/GENERATOR.md).

- **castle recipe**: the set of properties a castle is asked for (destination rooms, paths, symmetry, more as the design grows).
- **size** (of a castle): how far it reaches from its middle, in grid units: 24 usually, 14 at least.
- **wish**: what the address or the form asks of a castle by name; the page and the seed settle the rest.
- **seed**: the whole number that, with a recipe, fixes one castle.
- **topology**: the graph of destination rooms and paths that a recipe asks for, before any shapes.
- **destination room**: a room the paths lead to, such as the special room at the top.
- **path**: a route through the castle between rooms.
- **floor plan**: the topology laid out on the sketch grid, floor by floor.
- **sketch grid**: the castle's grid, after Ed's sketch of a half-octagon cell.
- **grid square**: one of the upright squares, side ≈ 1.207, that the ground is divided into.
- **cut**: how a grid square is split between its main cell and its gap cell: **even cut**, **octagon cut** or **offset octagon cut**.
- **main cell** / **gap cell**: the two families of cells, centred on corners where both coordinates are even / both odd.
- **octagon**, **diamond**, **tilted square**: the pure cell shapes (edge 1, edge 1, edge ≈ 1.707).
- **joining cell**: a cell that mixes shapes; Ed's sketch is a **half octagon** (half tilted square, half octagon).
- **pattern**: a way the page fills a patch of the grid with cuts: **Classic** (all octagon cuts), **Tilted squares** (all even), **Island** (octagon cuts in a middle block, even outside) or **Random** (from the seed).
- **floor**: one storey of the columns the cells rise into; **floor height** 2 units.
- **room**: one or more joined cells, open to each other, with a height in floors or open to the sky.
- **arcade** / **doorway**: an arch that fills its edge but for half a pier at each end / a narrower arch in a wall.
- **rib vault**: a ceiling of ribs from a cell's corners to its middle, with curved **webs** between.
- **landing**: the level side of a spiral stair, where its doors are.
- **merlon** / **crenel** / **wall-walk**: the upright and the gap of a battlement / the path behind it.
- **gallery**: an arcaded upper walkway open to a taller room or a court.
- **buttress** / **flying buttress**: a pier against an outside wall / a half arch over a lower roof to a pier beyond it.
- **broach spire**: a spire square at the foot and octagonal above.
- **compound pillar**: a clustered pier, a core with a shaft under each rib and arch it carries, on a moulded plinth, the shafts with moulded bases and capitals under one abacus. Grand rooms have them; humbler rooms keep plain columns.
- **pinnacle**: a small spired pier on a tower's corner.
- **crossing**, **nave**, **aisle**, **transept**, **choir**, **apse**: the parts of a cathedral plan.
- **high bridge**: a walkway on one arch between two towers.
- **rooms in sequence**: rooms that a route walks through one after another, made of its corridor and the free cells beside it, in castles with large or grand rooms. One is a **way through** (`isWayThrough`).
- **critical route** / **stop** / **way**: the rooms and ways that one of a heist's crew uses, in order, which a castle is built round / a room on it, for a **purpose** / how they get from one stop to the next. A **fork** is a room on a way with more than one way on. **way in**: where one of the crew gets into the castle: over the wall, from above, in a chest or underneath.
- **junction** / **waypoint**: in a topology, a place where paths meet or split / where a path just goes on, such as the foot or head of a stair.
- **top room**: the special destination room on the top floor.
- **material**: a surface made by code from a seed, such as *ashlar wall*; most repeat without a seam. **brushwork**: the short strokes every texture is painted over with.
- **ashlar wall** / **carved stone** / **rubble wall**: smooth white squared blocks, the main stone / smooth white jointless stone for surrounds and tracery / rough mixed stones in mortar.
- **carried light**: the little candlelight the player casts ahead, strongest where it is dark.
- **prop**: a small object built from geometry and materials, such as a chandelier, candelabrum, wall torch, painting, banner, door or lectern.
- **terrain**: the land the castle stands on, made from a seed; its ground is a **heightfield**.
- **castle site**: the flat, dry disc near the map's middle where the castle goes; its **relief** is its highest ground less its lowest.
- **lake level**: the height of a lake's surface, where it would spill over. **snow line** / **tree line**: where snow starts on level ground / above which no tree grows.
- **feature**: one thing a castle has besides its walls, floors, roofs and land, such as its doors or its garden, in a file of its own under `src/castle/features/` with a line in the list of features.
- **wide vault** / **half pier**: a vault spanning up to 3 cells from pier to pier, under a great arch or over a high hall / the pier against the wall at each end of a great arch.
- **balustrade**: a low rail on small stone posts, along a flight or a landing.
- **bay**: a cell or two of a corridor or room that opens to it with no wall between, and leads nowhere else.
- **midstream piers**: the row of piers in the middle of a river or gorge that the castle's vaults over it stand on.
- **railings** / **forecourt**: tall iron bars with spear points, in bays between stone posts / the railed ground before a gate.
- **entrance**: what stands before a gate: a **gatehouse** (two round towers forward of the wall, with a vaulted passage), a **porch** (a carved arch under a gable at the head of a flight of steps) or a plain gate. **machicolation**: battlements that stand out on corbels, with holes between them.
- **moat** / **ditch**: water, or on rock a dry cut, round the castle or across its front. **drawbridge**: the timber deck let down on chains from the gatehouse. **barbican**: the walled court beyond the bridge, with its gate in its side. **approach**: the road from where the player starts up to the front gate.
- **grounds** / **plot**: the lawns and garden plots round a castle / one square of them with a path round it: a lawn, beds, a knot garden or a maze.
- **garden piece**: something that stands in a court or the grounds, such as a statue, fountain or hedge; **centrepiece**: the large one in the middle of a court; **avenue**: matching pairs beside the way to a gate. **knot garden**: low hedges in a pattern, with flowers between. **topiary**: a bush clipped to a shape. **arbour**: an arch over a path with roses on it.
- **drawn sideways**: the whole page turned a quarter, on a phone whose own page is upright, so that it is right for a phone held sideways.
- **arms**: shields (**heater**, **round**, **kite**), weapons, a **trophy** (a fan of weapons behind a shield), a **weapon rack** and a **suit of armour**; a **guard room** is a chamber mostly hung with them.
- **crew**: the animals the player can play as, which differ only in looks: **fox**, **mouse**, **bat** and **dachshund**, chosen by **Play as** in the cog. **habits**: an animal's own stride and its own way of standing, walking and falling. **reach**: how its paws get to what it climbs or hangs from.
- **ruff**: the bat's thick collar of fur.
- **clip**: one movement kept in a model file, such as *walk*. **performer**: what chooses an animal's clips and blends them. **feeling**: what its face shows: alert, sly, afraid, delighted or straining. **rib** (the bat's): one of the five that a wing hangs on along its arm, whether it is a cloak or a wing. **temper**: what one of them feels in what it does, and how restless it is. **plain fox**, **plain mouse**, **plain bat**, **plain dachshund**: the ones before the storybook ones, drawn until those files arrive.
- **tavern**: the corner where the crew plan their heist, the game's opening scene. **the plan** (there): the sheet on its table with this castle's blueprint. **empty stool**: the place left at the table for the player. **regard**: what one of the crew is looking at.
- **opening** (of a heist): from the tavern's table to the top of the castle's wall. **the flight**: its shot round the castle. **foothold**: where that ends, a stretch of outside wall with the fox part of the way up it. **hardness**: *Easy*, *Usual* or *Hard*, how much time a heist's beats have. **briefing**: the narrator's lines at the table before they set out. **home**: back at the table when a heist is over, with the **loot** (what was taken) on the plan.
- **scene** (of a heist): a stretch played as one of the crew. **goal**: the one sentence that says what the next scene is for. **change**: what is shown between two scenes. **closing shot** / **opening shot**: the camera round to the face as a scene ends / from a wide shot of the room in behind the shoulder of whoever is next. **escape**: the shot of one of the crew getting away at the end. **key light**: the small light on the face in a shot. **pawn**: a carved bust of one of the crew that stands on the plan where they are.
- **purpose**: what a chamber is for, such as a bedchamber or a study, which decides its furniture. **four-poster**, **canopy**, **truckle** and **day bed**; **console table** (narrow, against a wall); **vanity** (a dressing table with a mirror); **washstand** (basin and ewer, or a stone sink).
- **minigame**: a short piece of play that a heist's plan can place as a beat. **round**: how far into the heist it is, 1 to 5, and so how hard. **par**: the seconds it is meant to take.
- **sign**: a small shield of one plain colour by a way out, which a heist's words can name; wrong ways out have them too.
- **the climb**: the minigame up the castle's outside wall. **hold**: something the paws can take: a **stone**, a **loose stone**, **ivy**, a **ledge** (to rest on) or a **beam** (for the hook). **clean spring**: a leap pressed just as the paws land, which goes further. **fumble**: one pressed far too soon.
- **theme** (music): one piece for the heist, in its own mode, metre and leading instrument: *On Soft Paws*, *Nimble Fingers* or *The Crooked Stair*. **part**: what one player plays in it. **performance**: a theme as played from a seed, with its ornaments and the players' small unevenness.
- **tension** / **level**: how pressed the music is, in five levels by how far behind the plan the player is: *Swagger*, *On plan*, *Slipping*, *Nearly blown*, *Blown*. **collapse**: the two bars in which it falls apart, once, as the plan is blown. **scene** (music): what is played at one part of a heist, such as *The road* or *The crown room*. **cue**: a short sound in time and in tune with the bar being played, such as *taken*.
- **tread** / **underfoot**: what one of the crew sounds like on their feet / the kind of floor or ground a step falls on: stone, tile, wood, rug, grass or gravel.
- **mode** / **final** / **added note**: the scale a theme is in / its home note / a note from outside the mode, allowed only where the theme lists it (*musica ficta*).
- **gittern** (small bright lute), **vielle** (fiddle), **shawm** / **bombard** (loud double reed, high / low), **psaltery** (plucked metal strings), **tabor** (small drum with a snare), **buzzing bridge** (the hurdy-gurdy's rattle): the band's less known instruments. **estampie**: a mediaeval dance whose tunes are each played twice, with an open and then a closed ending. **hocket**: one tune cut between two players, a note each.
- **the glide**: the minigame of the bat's flight, down out of the sky and in at an open window. **ring**: a hoop of fireflies on its **way**; its **middle** is half its radius. **spot**: the light on the next ring where the bat will cross it. **flap**: what the button gives, a few times. **brush**: flying at stone.
- **the shot**: the minigame with the crossbow. **mark**: what there is to hit: a **lantern**, a **rope** (with a sack on it) or a **bell**.
