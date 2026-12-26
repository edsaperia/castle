# The castle's grounds

Ed, 2026-12-26: "Put gardens or lawns in currently clear/flat areas around the castle. The entrance path should go through them off into the forest."

`src/castle/grounds.ts` lays them out as plain data, on the thread that makes the land. The road through them is in [ENTRANCES.md](ENTRANCES.md). A castle with a plain gate, which only a test asks for, has no road and no grounds.

## What becomes grounds

- **The land is eased first** (`ground.ts`): from the castle, or its moat, out to 18, hollows are filled and humps taken off. What is steep, by water or already levelled for a gate is left as it is.
- **Lawn** is all land within 46 of the castle's middle that is less steep than 0.36 (rise over run), dry, off the beach, free of snow, clear of stone, moat, railed forecourts, rivers and gorges, and has fewer than three trees within 3.2. A tree or two may stand in it. Patches of fewer than 60 square units are left as meadow. It is kept on a net of one place a unit (`Grounds.lawn`), and `mownAt` reads it between the places.
- **Plots** are laid where the lawn is flattest: squares of 5.2 with gravel paths of 0.8 between, on one lattice square to the front gate. Of twelve places for the lattice the one with the most whole plots is taken, counting those before the gate three times and those the road crosses four. A plot is nowhere steeper than 0.24, at most one tree is cut down for it, and a group of fewer than three is left out.

So a valley has the most, and a crag or a steep headland little: some castles have only lawn, and no plots.

## For whoever plants them

`grounds.plots` is on `CastleShape` (what the page has), on `CastleGround` (where the land is made) and so on `Castle`. Each `Plot` has:

| Property | What it is |
| --- | --- |
| `at`, `half` | Its middle, and half its size along the wall and out from it. In the **front gate's frame**, in units of 2 m: `outOfFrame(entrancesOf(plan)[0], u, v)` gives a place in the plan. |
| `kind` | `lawn`; `beds`, four beds round a cross of grass; `knot garden`, one square bed; or `maze`, 11.2 square with nothing in it, one to a castle at most. Plots alike on both sides of the way in are of the same kind. |
| `beds` | The rectangles of bare earth, each as `at` and `half`. |
| `paths` | The four gravel paths round it: left, right, near and far, seen from the gate. Neighbours share them. |
| `isCrossed` | The road runs over it. It is always lawn: plant nothing there. |

The ground in a plot is not level: it follows the land. Something planted stands at the height of the ground at its own place: `heightAt` of the field where the land is made, or `level.surfaceBelow` in the finished castle. Everything outside the plots' own edges and the beds is meant to be walked on. The way of a route never leaves the road, so a plot that is not `isCrossed` can be filled.

A plot's size and kinds are set by the constants at the top of the file, and the shares of each kind in `layGrounds`.

## What stands in them now

`layPlotPieces` (`src/castle/plotPieces.ts`) puts some of the pieces of [GARDENS.md](GARDENS.md) in the plots, chosen by the seed and alike on both sides of the way in. They are on `CastleGround.plotPieces`, and are made where the land is, for only there is the ground's height known.

- **Beds**: a statue, an urn, a sundial or a bird bath where the grass crosses.
- **Knot garden**: a planter, and a low box hedge round the bed with a gap in each side. The hedge goes up and down with the ground in lengths of about 0.62.
- **Lawn**: a basin fountain between two benches where the ground is level enough, a statue, or an urn in each corner.
- **Maze**, and any plot the road crosses: nothing.

Each stands as high as the highest ground under it, with a footing into the lower side. The player meets it as a plain block. Whoever plants a knot garden may want to change or take out its hedge there.

## How it is drawn

The lawns, paths and beds add nothing to draw. The pieces go in with the road's stone, and add two draws at most, for hedges and for water. `groundsMap` makes one small picture, 384 pixels across the grounds, that says how far inside a plot, its paths and its beds each place is, and how much is mown round it. The ground's own material (`layTurf` in `grassView.ts`) looks that up once for each pixel, and paints lawn with mowing stripes, gravel with a pale edge, and earth. So it all follows the land exactly, with sharp edges close by. Lawn takes the season's own green, a little richer than the meadow's.

No blades of wild grass grow on any of it (`isKept`).
