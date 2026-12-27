# Weathering, and what grows on the walls

Ed, 2026-12-26, on breaking the castle's regularity: "Following the land, weathering by direction, ivy and roses", and later "Add wisteria too". Following the land is the floor plan's.

| File | What it does |
|---|---|
| `src/castle/weathering.ts` | The shader that weathers the stone, and the one for rain's streaks |
| `src/castle/outerWalls.ts` | The outside walls as plain data, storey by storey, with their windows and ways |
| `src/castle/rainStreaks.ts` | Streaks under sills and ledges |
| `src/castle/wallPlants.ts` | Ivy, wisteria and climbing roses |
| `src/materials/climbers.ts` | One picture of ivy and wisteria: a column for each kind of cluster, a row for each season |
| `src/castle/onWallsView.ts` | Draws it all |
| `src/castle/features/wallParts.ts` | The feature: which walls each plant likes, and how the castle uses all this |

## The stone

Worked out for each pixel of the ashlar and carved stone outside, with no picture of its own. Rooms are left as they were.

- **Damp** darkens and greys a wall a little: more to the north, more where it sees little sky, and most near the ground.
- **Moss** takes hold low down and on ledges, in the shade first, and in the stone's darker parts.
- **Sun** makes walls that face south a little warmer.
- **No two walls are alike**: slow patches cross the castle, laid from another place for each seed.

The castle stays white. High up, no wall loses more than a tenth of its light, which a test holds.

**Streaks** are thin shapes just before the wall that darken it. They begin under a sill's ends or the ledge at the top of a wall, are each of their own length, and stop before a window.

## North

The castle is turned on its land, and the stone is made before that is known. So more plants are grown than are shown, and each has a range of `shade`, from -1 for a wall that faces south to 1 for north. The page shows those that fit (`showsAt`). `Weather.set` gives the shader the way to the north.

## What grows

All of it keeps off windows, doors, slits, torches and banners. Nobody is stopped by it. The banners are placed first.

- **Ivy** starts at up to 14 places, at least 10 m apart, and about half are shown: nearly all on north walls and about one in five on south ones. It grows as if the wall were unrolled, round corners and up from storey to storey, thickest at the foot and in tongues that thin as they rise. On a tower that has lost its spire it goes up to the top. Green, red in autumn, sparse in winter.
- **Wisteria** has up to 6 places, on sunny walls with room for it: a twisted trunk, and boughs trained to both sides at the height that has the most bare wall. Lilac in spring, green with a few flowers in summer, yellow in autumn, bare wood in winter.
- **Climbing roses** have up to 12, on sunny walls: in courts of four cells or more, round their doors, and a few outside, more on a palace. Their pictures and seasons are the gardens' ([PLANTING.md](PLANTING.md)).

## Drawing

Ivy and wisteria are one draw, the streaks one, and the roses one. `DressedCastle.wallParts` has one mesh for each material, and lists its parts, each with a ball round it and its stretch of the index. So any part can be left out by itself: `onWallsView.ts` draws only those in view, and every other cluster of ivy further off than 52 m.

## Known limits

- Leaves don't move in the wind.
- Ivy on a corner tower can stop at a pier that stands out far.
- What the rain leaves does not change with the weather of the day.
- The gatehouses, bridges and barbicans have weathered stone, but no streaks and no plants.

## A plant for each house

Each of the campaign's castles has one plant on its outside walls, its house's, and no other (Ed, 2026-12-27: "Each castle should have a different plant growing on the outside"). A castle that is nobody's, and those of Nod and Fleece, keep the mixture above.

| House | Castle | Plant | How it grows |
|---|---|---|---|
| Crumb | Mousehold | climbing roses | fans of canes from one foot, and round doors |
| Dangle | Belfry Crag | Virginia creeper | flat, wide sheets, cut round the windows |
| Drool | Houndsmoor | brambles | a low thicket, with canes that arch out of it |
| Honk | Goosemere | wisteria | long boughs that dip and climb, hung with flowers |
| Scratch | Bearbridge | honeysuckle | twisted ropes, each to a shaggy head |
| Hoot | Owlscar | old ivy | a dark mass on thick stems, up to the battlements where the wall is low enough |
| Swank | Foxhall | grape vine | one thick trunk, with level arms over each other |

- `src/materials/housePlants.ts` says whose is which and paints each plant's sheet, four seasons of it, as large as the mixture's sheet, whose place it takes. `src/castle/housePlants.ts` grows them.
- They start by the front gate and go on all round the castle, in some courts too. They do not ask which way is north.
- They keep off windows, ways, slits, banners, lanterns, the brackets of balconies, and the wall that a heist's climber goes up.
- Foxhall's vine nearest the front gate has a lantern of its own under its arm (`plantLantern` in `src/castle/lamps.ts`), for its leaves are lost in the dark otherwise.
- The house is read from the plan's recipe, and not by the seed: a seed without a floor plan hands its castle on to the next one, which the stone's thread has not been told the house of.
- In winter the ivy keeps its leaves, with snow on them, and the brambles some of theirs. The others are bare wood with hips or berries.
- Checked by `test/housePlants.test.ts`.
