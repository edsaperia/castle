# Courtyard and garden features

What stands in the castle's courts and before its gates (Ed, 2026-12-26: "Make a few features for courtyards and internal gardens; statues, pillars, fountains, bird baths, etc"). They are in the walkable castle, and one at a time on `furnishings.html`.

| File | What it does |
|---|---|
| `src/gardenFitting.ts` | How large each piece is in a space, and how far it reaches. Plain numbers |
| `src/props/garden.ts` | The shapes, by material; `gardenPiece` makes one by itself, for the page |
| `src/props/water.ts` | Pools and falls, and the shader that moves them |
| `src/materials/garden.ts` | *Gravel* and *Box hedge* |
| `src/castle/garden.ts` | Which go where in a castle, as plain data |
| `src/castle/gardenStone.ts` | Puts their shapes in their places among the castle's stone |

## Sizes

In grid units, 2 m each. A round piece keeps its proportions, as large as its space allows.

| Piece | Width | Height over width | Versions |
|---|---|---|---|
| Statue on a plinth | 0.32 to 1.2 | 2.9 | Queen, Knight, Pilgrim, Angel; worn, the Queen and the Angel have lost their heads and the others an arm; or, in a house's castle, its own animal (*A house's statues*) |
| Pillar | 0.24 to 0.7 | 4.6 | whole, broken, or a stump, three of each; a drum lies by the last two |
| Tiered fountain | 1.8 to 4 | 0.6 | |
| Basin fountain | 0.9 to 2.4 | 0.45 | |
| Bird bath | 0.3 to 0.6 | 1.2 | |
| Well, with a windlass | 0.6 to 1.2 | 1.35 | |
| Sundial | 0.34 to 0.6 | 1.15 | |
| Urn | 0.18 to 0.6 | 1.7 | three |
| Planter with a clipped bush | 0.24 to 0.6 | 1.7 | a cone, two balls, a ball |
| Stone bench | 0.6 to 2 long, 0.22 deep | 0.23 high | |
| Box hedge | any length from 0.2, 0.2 deep | 0.12 to 1 high | |
| Garden path | any length, 0.3 to 1.2 wide | level | gravel, or whole flags of 0.3 |

## Where they go

`layGardens` works from the dressed castle's cells, and everything is chosen by its seed.

- **In the middle of a court**, at the place with the most room round it: a tiered fountain where there are 2.1 clear (rarer after a castle's first), or a basin fountain, a well or a statue.
- **A garden** in any court with four or more cells of grass open to the sky: paths from the middle out to the paving on up to four sides, a low hedge just inside the edge of the grass with a gap for each path, tubs at some of its corners, and in the beds flowers, topiary, roses, benches that face the middle, bird baths, statues, sundials, urns, pillars and planters ([PLANTING.md](PLANTING.md)): at each place the next kind in turn that there is room for, and no more than two of a kind.
- **In other courts**, one small piece for each five cells, sometimes a bench that faces the middle.
- **Before each gate**, matching pairs to either side of the way in: statues, pillars (some fallen), urns or planters. They stand where its entrance ([ENTRANCES.md](ENTRANCES.md)) leaves room, near the start of the road, where that is still level and hardly bends:
  - at a *plain* gate, up to three pairs from the wall outwards; where the land is railed in ([RAILINGS.md](RAILINGS.md)), two stand inside the rails and one before them;
  - at a *gatehouse*, two pairs beyond its towers, or one before the rails;
  - at a *moat*, one pair on the far bank by the bridge, and nothing in the moat;
  - at a *barbican*, one pair before its own gate, but not on a crag or by a gorge, where the ground falls away there, and one in its court that faces whoever comes in;
  - at a *porch*, two pairs at the foot of the steps, on the lower ground there.

  A pair beside a road or a moat has a `footing`, a block of stone down into the ground, for that can lean there. In about half of castles on each side, the last pillars of an older building stand in a row before the wall, but not in a moat.

All of them leave room to walk past railings, their posts, gates that stand open and the piers of great arches, none stands under an arch, a bridge or stairs held up by magic, and none stands in the way through tall gates across a court, or before a closed gate or railings that one looks through.

A court ringed by a cloister is a court like any other here: the walk is its rim, and its garth is laid out as above.

What they keep clear of:

- walls by 0.34, and the middle of every door by 0.95; open leaves by 0.4
- routes by 0.45 on each side
- anything overhead, for piers stand under bridges
- the banks of a river or a gorge
- each other by 0.5, or 0.3 in a garden's beds

After each piece, the court is checked on a grid of 0.15: **every door must still lead to every other** for a body as wide as the player's. If not, the piece is left out.

Grass grows up to the foot of a piece and no nearer (`covered`), and none on a path.

The plots of the castle's grounds have pieces of their own ([GROUNDS.md](GROUNDS.md)).

## Drawing

Their stone joins the castle's own outside, so it has the same light, shade, shadows and textures, and **costs no draws**. Hedges, gravel, timber, iron and water are one draw each for the whole castle, however many there are. A castle's pieces are about 10,000 to 40,000 triangles.

Water is worked out in the shader from a shape's texture coordinates: rings that run outwards in a pool, streaks that run down a fall. It throws no shadow.

The player meets each piece as a plain block, and walks on paths.

## Known limits

- The water makes no sound and no splashes, and mirrors nothing.
- In a castle with symmetry, the courts' pieces are not mirror images.
- Hedges are the same green in every season.
- Stones fallen from a broken tower can lie against a pillar.

## A house's statues

In the castle of a house, its statues are of its own animal (the coordinator, 2026-12-28, on #509), but for those in the garden of a cloister, which keep the queen, the knight, the pilgrim and the angel. The small ones on wall-walks and in courts, which fall ([CLATTER.md](CLATTER.md)), are too.

- **They are its guards**, carved by `src/props/carved.ts` from the model file that the castle has for them, so that nothing more is fetched. `carvedGuard` puts a pose on his bones and gives his body and his head apart, without his halberd, his lantern or his keys. `proud`: a paw on the hip and the other in his doublet. `atHisHabit`: at what he can't leave off, such as Crumb's biscuit or Dangle's nap upside down.
- **One in each castle is at his habit**, for somebody to find (`findOf`): one in the grounds, or else the one in the middle of a court, or else the last. The rest are proud.
- **The plinth is the garden's**, made with the castle's stone (`OF_THE_HOUSE`), and so is the block that the player meets and guards can't see through, as wide as the plinth and as high as the statue: 1.2 m or more by 3.4 m, enough to stand behind. The `houseStatues` feature draws who stands on it.
- **Until the file is here** a queen, a pilgrim or an angel stands there, and in a castle of a house without a file, for good.
- **Weathered** (`weathered`): dark where rain doesn't wash it, and mossy in patches on what faces up, most in autumn and spring. Snow lies on them as on the rest.
