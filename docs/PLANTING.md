# Planted gardens

Ed, 2026-12-26: "Flower beds, rose bushes, hedge maze, topiary, etc?" They are planted in the plots of the castle's grounds ([GROUNDS.md](GROUNDS.md)) and among the stone pieces in its courts ([GARDENS.md](GARDENS.md)).

| File | What it does |
|---|---|
| `src/materials/flowers.ts` | Paints one picture of all the flowers: a column for each plant, a row for each season |
| `src/props/plants.ts` | The shapes: flower beds, knot gardens, rose bushes, arbours and topiary, as garden pieces |
| `src/castle/maze.ts` | A hedge maze as plain data: which hedges stand between the cells of a net |
| `src/castle/planting.ts` | What goes in each plot, laid on the land where the land is made |
| `src/castle/plantingView.ts` | Draws it |
| `src/castle/features/planting.ts` | Adds it to the castle, as a feature ([CASTLE.md](CASTLE.md#adding-a-feature)) |

`furnishings.html` shows each plant by itself, at any size and in every season.

## The plants

Sizes in grid units, 2 m each.

| Piece | Across | High | Kinds |
|---|---|---|---|
| Topiary | 0.3 to 1.2 | twice that | cone, ball, spiral, tiers, and now and then a peacock |
| Rose bush | 0.25 to 0.8 | the same | pink, white |
| Rose arbour | 0.8 to 1.6 | 1.35 times that | one walks through it |
| Flower bed | up to 4 by 4 | flowers up to 0.5 | edged with low box or with stone |
| Knot garden | 2 to 5 square | hedges 0.17 | diamond, rings, squares |

- **Flowers are upright cards** that cross, with a picture. They are lit from above on both sides, as the ground is.
- **The seasons** move the picture up by a row, and nothing else: spring bulbs, summer bloom, russet and rose hips in autumn, bare stems with a little snow in winter. Hedges and topiary are evergreen.
- **Climbing roses** grow on some sunny walls of the castle ([WEATHERING.md](WEATHERING.md)).

## In the grounds

`plantGrounds` works from the list of plots, the castle's seed and the height of the ground. Plots alike on both sides of the way in are planted alike, and a plot that the road crosses is left as lawn.

- **`beds`**: four flower beds, those across from each other the same, and most often a statue, bird bath, urn, sundial or topiary between them.
- **`knot garden`**: one knot garden.
- **`lawn`**: topiary at its corners round a centrepiece, or two rows of roses and perhaps benches, or nothing.
- **`maze`**: see below.
- **Arbours** stand over some of the paths beside beds and knots.
- **A palace**, which has a porch, has more topiary, more planted lawns and more arbours.

Beds, knots and hedges follow the slope of the land corner by corner (`drape`). What stands by itself is set in by 0.04 at its middle; stone has a footing below that, and an arbour's posts go on down.

## The maze

9 by 9 cells of about 1.2, with hedges 0.3 thick and 1.02 high, over the player's eyes. Its ways are dug from cell to cell from the way in, so every cell can be reached. The room in the middle is 3 cells across, has one door, never on the side of the way in, and holds a fountain or a statue with benches. The way in is under an arbour, on the side nearest the gate. About half of the front page's castles have the space for one.

## Drawing

There is one mesh for each material. For each picture `plantingView.ts` takes only the plots that are in view, all of whose flowers are drawn nearer than 8, every other card up to 18, and one in four beyond that. Hedges are drawn first, for they hide much. Everything casts its shadow once, with the castle.

## Known limits

- Flowers don't move in the wind.
- One walks through flowers and over the low hedges, and is stopped by the rest.
- Snow lies on the beds in winter, whether or not it does on the land round them.
