# The terrain

A first sketch of the land the castle stands on (Ed, 2026-12-26: "simple noise-based terrain to place our castle on, with filled lakes, (optional) tree cover, snow covered peaks"). The page is `terrain.html`; `terrain.html?seed=12` opens a given seed.

`src/terrain/` makes it as plain data from a seed, and `src/render/terrainView.ts` and `terrainColours.ts` draw it. Lengths are in the castle's unit, the edge of an octagon ([GENERATOR.md](GENERATOR.md)).

## The map

A **heightfield** of 321 × 321 points, 1.25 apart: 400 across, with a castle site 48 across in it. That is 204,800 triangles of ground and usually 3,000 to 7,000 trees of 14 triangles each, chosen to stay light on a phone. There is one level of detail.

## The stages, in order (`terrain.ts`)

1. **Land.** Layered noise (fBm) makes hills everywhere, and ridged noise adds sharp mountains, mostly towards the map's edges. Both are read through **domain warping** (the place is pushed about by other noise first), so ridges and valleys meander.
2. **Water erosion** (`erosion.ts`), 8 rounds. Each point is cut down towards the point its water runs to, faster the more water comes through (the stream power law). It turns noise into branching valleys. Hollows on the way silt up, which gives the valleys flat floors.
3. **Crumbling** (thermal erosion), 5 rounds: ground that is too steep slides down.
4. **Basins** are dug into the low land, for lakes to lie in. The *Lakes* setting is how deep they are dug.
5. **The castle site** (`site.ts`): the best place within 60 of the middle, which stands above its surroundings and is fairly level already. A disc of radius 24 is levelled there, keeping 6% of its own bumps. Its **relief** (highest ground less lowest) is reported and is under 1. It is set above any water that stood there, so it is always dry.
6. **Rivers** (`rivers.ts`): wherever at least 1,500 square units of land drain through a point, a bed is cut, deeper as the river grows.
7. **Lakes** (`lakes.ts`): **priority-flood** fills every closed hollow. It starts from the map's edge, where water runs away, and always goes on from the lowest point reached so far, so each point is reached over the lowest pass there is. That pass is the level at which the hollow would spill, and so the lake's level. A hollow that reaches the edge drains. One under 40 points is filled with soil, so there are no puddles.
8. **Cover** (`cover.ts`, `trees.ts`). Snow starts at the snow line (45), and 10 higher for each 1 of rise over run, so cliffs show rock. Moisture is high beside water, in valleys and where much land drains through. Trees stand on dry, damp-enough ground, on slopes up to 0.8, below the tree line (85% of the snow line), and thin out as they near it.

There is no sea: water at the map's edge drains away, so there is no sea level to set.

## Known limits

- The *Lakes* setting is how deep basins are dug, not how much water there is. More usually means more, but a deeper basin can also cut through its rim and drain.
- The terrain is made on the page's own thread, so the page stands still while it works (about 0.65 s on the build machine). A web worker would cure that.
- One level of detail, and one map: the land ends at the map's edge, as a cut block.
