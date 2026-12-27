# The terrain

A first sketch of the land the castle stands on (Ed, 2026-12-26: "simple noise-based terrain to place our castle on, with filled lakes, (optional) tree cover, snow covered peaks"). The page is `terrain.html`; `terrain.html?seed=12&site=crag` opens a given seed and site kind.

`src/terrain/` makes it as plain data from a seed, and `src/render/terrainView.ts` and `terrainColours.ts` draw it. Lengths are in the castle's unit, the edge of an octagon ([GENERATOR.md](GENERATOR.md)).

## The map

A **heightfield** of 321 × 321 points, 1.25 apart: 400 across, with a castle site 48 across in it. That is 204,800 triangles of ground and usually 1,500 to 7,000 trees of 14 triangles each, chosen to stay light on a phone. There is one level of detail. Beyond the map are the distant hills, below.

## The site kinds

Where the castle stands is `siteKind` in the [castle recipe](TOPOLOGY.md) (Ed, 2026-12-26: "where the castle stands is a recipe choice"), and the terrain takes it as an option.

- **valley** (the default): a low rise in a valley ringed by mountains. No sea.
- **crag**: a rock with a level top, 24 above the low land around it, and steep sides. On one side its **tail**, a ridge, runs down to the land as a way up (about 1 in 3). It comes down where the ground is gentlest and driest. No sea.
- **coast**: a headland 18 above the sea, with cliffs on three sides and its tail leading back to the land (Ed, 2026-12-26: "add a sea, so castles can stand on a coast"). The sea takes about 35% to 50% of the map.

- **river**: the map's own river runs straight through the middle of the site, 8.4 (17 m) wide, 1 below level ground on both banks. No sea.
- **gorge**: the same river 8 (16 m) down between cliffs, through land raised on both sides. No sea.

The same seed has the same hills and mountains for *valley* and *crag*; for *coast* they are bent to the shore.

## The stages, in order (`terrain.ts`)

1. **Land.** Layered noise (fBm) makes hills everywhere, and ridged noise adds sharp mountains, mostly towards the map's edges. With a sea (`coast.ts`), a wandering shoreline is drawn across the map; the mountains sink towards it and the land falls to it, here in a few steps and there over a long way. Both are read through **domain warping** (the place is pushed about by other noise first), so ridges and valleys meander.
2. **Water erosion** (`erosion.ts`), 8 rounds. Each point is cut down towards the point its water runs to, faster the more water comes through (the stream power law). It turns noise into branching valleys. Hollows on the way silt up, which gives the valleys flat floors.
3. **Crumbling** (thermal erosion), 5 rounds: ground that is too steep slides down.
4. **Basins** are dug into the low land, for lakes to lie in. The *Lakes* setting is how deep they are dug. With a sea, none is dug near the shore or the map's edge, and waves wear the ground near sea level almost flat, which makes the beaches and the shallows.
5. **The castle site** (`site.ts`). In a valley: the best place within 60 of the middle, which stands above its surroundings and is fairly level already. A disc of radius 24 is levelled there, keeping 6% of its own bumps. Its **relief** (highest ground less lowest) is reported and is under 1. It is set above any water that stood there, so it is always dry. For a crag, the lowest land within 60 of the middle is taken instead, and for a coast the headland's place is picked with the shoreline, about 40 from the middle. The rock is then raised there (`outcrop.ts`) with ragged edges, ledges and loose rock at its foot, and the disc is levelled on top.
   For a river or a gorge (`channel.ts`), the straightest stretch of a large river within 60 of the middle is chosen, on fairly level ground where the water runs and doesn't stand. It is made straight and wide for 28 on both sides of the site's middle, and joins its own bed again 50 out. So water always comes in at one end and runs out at the other. `site.channel` says which way it runs, how wide it is, and how high its water and its bed are; the site's height and relief leave it out. No lake basins are dug within about 80 of the middle.
6. **Rivers** (`rivers.ts`): wherever at least 1,500 square units of land drain through a point, a bed is cut, deeper as the river grows. No river springs from the top of a crag or headland. The river through a site is a large one all the way from its spring, and brooks that would cross the site are left out.
7. **Lakes** (`lakes.ts`): **priority-flood** fills every closed hollow. It starts from the map's edge, where water runs away (or, with a sea, from the sea, so that every river inland runs to a lake or to the sea), and always goes on from the lowest point reached so far, so each point is reached over the lowest pass there is. That pass is the level at which the hollow would spill, and so the lake's level. A hollow that reaches the edge drains. One under 40 points is filled with soil, so there are no puddles. The sea is kept among the lakes, marked `isSea`.
8. **Cover** (`cover.ts`, `trees.ts`). Snow starts at the snow line (45), and 10 higher for each 1 of rise over run, so cliffs show rock. Moisture is high beside water, in valleys and where much land drains through. Trees stand on dry, damp-enough ground, on slopes up to 0.8, below the tree line (85% of the snow line), and thin out as they near it. None stands within 1.5 of sea level. With the recipe's `ground: 'green'` the snow line is raised, where it must be, until trees could grow on the castle's site; nothing else of the land changes.
9. **Distant hills** (`distantHills.ts`), below.

## The distant hills

The land does not end at the map's edge: it "fades into distant hills" (Ed, 2026-12-26). They are 16 square rings of points from the map's edge out to 2,000 from the middle, further and further apart, so 10,560 triangles do for all of it. The first ring is the map's own edge, point for point, so there is no gap. They have no trees and cast and take no shadows, and nobody walks on them: the page's camera stays over the map. With a sea, the shoreline runs on through them, and a flat sheet of sea goes out to the horizon.

They are hidden by distance only through the scene's fog. The page takes its fog's distances from a clear sky in `src/sky/`, where fog hides everything from 1,600 on, so the last ring is never seen; any other weather hides them sooner.

## The sea

Sea level is height 0; the low land lies about 15 above it, and the open sea is up to 16 deep. The sheet of water has four triangles for each 8 × 8 squares of open sea, and full detail near the shore.

## Known limits

- Where a river site's river has no fall, it stands as a long lake, and can come within 0.3 of the ground's height (1 site in 100).
- The *Lakes* setting is how deep basins are dug, not how much water there is, and it has no effect on the sea. More usually means more, but a deeper basin can also cut through its rim and drain.
- The terrain is made on the page's own thread, so the page stands still while it works (about 0.5 s on the build machine). A web worker would cure that.
- One level of detail on the map itself.
- With no sea, rivers run over the map's edge, and end there: they are not carried on into the distant hills.
- About one crag in thirty has a tail that comes down on ground too steep to walk (a slope over 45 degrees).
- A crag in high land can be high enough for snow on the castle site (about one in four at the usual snow line).
- The walking page (`walk.html`) does not draw the distant hills yet, and still shows the land as a cut block.
