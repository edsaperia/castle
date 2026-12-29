# Furnishings that fit any space

Windows, carpets, tapestries, banquet tables, fires and bookshelves, each built from whole repeating units, so that it can be asked for at any size (Ed, 2026-12-26: "Ideally there are repeating units so we can make them long/wide as we need them to be to fill spaces"). The page is `furnishings.html`.

Sizes are in grid units, 2 m each.

## Using them

```ts
const fit = fitCarpet({ width: 4, length: 7 });            // plain numbers: how many repeats, and the size it will be
const rug = carpet(library, { width: 4, length: 7 }, { design: 'Medallion', seed });
const window = greatWindow(library, { width: 4.4, height: 6 }, { glazing: 'Grisaille', tracery: 'Branching bars', seed });
```

- `src/fitting.ts` has a function for each piece. It takes the space (`width` and `height` of a wall, `width` and `length` of a floor) and gives the largest piece of whole repeats, or nothing if not even the smallest fits. It draws nothing, so a floor plan can use it. `fitRow` is the sum they all use.
- Each builder in `src/props/` takes the same space and gives that piece, or nothing.
- What the options leave out, the seed chooses. The pictures come from the **library's** seed and are shared by every piece of one design. The piece's own seed only says which version of a unit goes where. So give each piece its own seed, and one library to all of them.

| Piece | Builder | Unit | Ends or frame |
|---|---|---|---|
| Lancet row | `lancetRow` | a light, 0.32 wide, and 0.08 of stone; panels 0.48 high | 0.08 all round |
| Great window | `greatWindow` | a light, 0.42 wide, and a bar of 0.08; panels 0.63 high; 2 to 12 lights | 0.12 all round |
| Rose window | `fittedRoseWindow` | a petal: 8 to 32 in the outer ring, in 1 to 3 rings | 0.6 to 6 across |
| Large rug | `carpet` | 0.4 square | a border of 0.15 |
| Runner | `carpet`, `kind: 'Runner'` | 0.4 long, one wide | a border of 0.1 |
| Trestle and feasting tables | `banquetTable` | a middle unit of 0.6, for two people each side | two ends of 0.3 |
| High table | `highTable` | the same | the dais is 0.3 longer at each end, and 1.4 deep |
| Tapestry | `wallTapestry` | 0.4 square for millefleur and heraldic, 0.8 for hunting and castle scenes, gardens, and arms and supporters | a border of 0.1, 0.05 of rod at each side and 0.08 above |
| Fireplace | `fireplace` | a carved quatrefoil, 0.2 wide; 2 to 12 | two sides of 0.22; its breast fills the wall's height |
| Fire-pit | `firePit` | a kerb stone of 0.2; 8 to 20 in the ring | 0.6 clear all round |
| Long hearth | `longHearth` | a middle unit of 0.4; 1 to 8 | two ends of 0.2; 0.6 wide; 0.6 clear all round |
| Brazier | `brazier` | a bar about every 0.08 | 0.2 to 0.45 across; 0.4 clear all round |
| Bookshelf | `bookshelf` | a bay of 0.6 and a shelf of 0.2 | none |

Paintings are on the same page too, and in [PAINTINGS.md](PAINTINGS.md). Flags, pennants and banners for outside are on the same page, and in [FLAGS.md](FLAGS.md). So are doors, gates and portcullises, in [DOORS.md](DOORS.md), shields, weapons and armour, in [ARMS.md](ARMS.md), and beds, cabinets, tables for games and baths, in [FURNITURE.md](FURNITURE.md).

A great window's arch is always as tall as an equal-sided one, so a wide, low wall gets fewer lights. For such a wall, use a lancet row, or several great windows side by side: `fitRow(wall.width, { ends: 0, unit: window.width + gap })` says how many.

## A house's means

Ed, 2026-12-29 ([#213](https://github.com/edsaperia/castle/issues/213)): "The treasure has to be worth more than the scenery objects in the house. […] We can make scenery objects in earlier castles less grand. Even books and dyed cloth are relatively expensive things in this setting. Cheap things might be; plain flatware and cups, wooden items." And: "I think with Mousehold we can have carpets and tapestries but they're in loose cloth and in cream/grey/yellow/brown, as they can't afford nice dyes."

A recipe says what its house can afford (`means`; in an address `&means=poor`), and every part of the furnishing asks `src/castle/means.ts` (`livingOf`): one table, as plain data. `any`, which free play has, goes by nothing in it. The floor plan is the same whatever it is.

| `means` | Castle | On the walls | Cloth (`yarn`) | Furniture | Glass | To knock over |
|---|---|---|---|---|---|---|
| `poor` | Mousehold | brooms, onions and herbs, cloaks on pegs, a child's drawings; hangings | `undyed`: loosely woven stripes of cream, grey, brown and a weak yellow, frayed, patched here and there | pine; straw beds and one real bed, benches, small tables, spinning wheels, churns, one book on a chain | small plain panes | milk churns, stacks of pails |
| `plain` | Belfry Crag | holy pictures, cloaks; few hangings | `close`: the same colours, and one dull red | iron and clay for gilt and china; benches, single beds, libraries as before | plain, but the chapel's | tall candlesticks |
| `comfortable` | Houndsmoor | hunts, weapons, some banners | `worn`: the livery, faded | as before, less the globes, screens and libraries | the middle design at best | churns, pails |
| `fine` | Goosemere, Bearbridge | as before | the livery's clear dyes | as before | as before | vases; armour by the gate only |
| `rich`, `richest` | Owlscar, Foxhall | as before | `deep`, `deepest`: the livery darker, its gold thread as bright | as before | as before | as before |

- **What a heist's plan asked for** keeps its own furniture whatever the means, for its things are taken from it. In a poor house too, but for its work rooms.
- **In place of** (`instead`): what a room would have goes over to what the house has. A room has one of each such piece, or as many as `MOST_IN_ROOM` says. Halls of a poor house have benches, churns and a wheel along their walls besides (`crowd` in `furnish.ts`), and rushes on their flags.
- **No piece is made twice.** A piece in a poorer house's *ware* is the same shape that shows other stuffs of the one sheet (`IN_WARE` in `src/props/furnitureWork.ts`): pine for oak, clay for china, homespun for velvet.
- **The house's colours** are, in the poorest, only on what is painted: the shields at the doors, and the flags over its towers. Nothing hangs outside, or overhead.
- **What its rooms are called** goes by what it has: *a corridor with the brooms*, *a bedchamber with straw beds*, *a dairy*, *a room with a spinning wheel* (`src/heist/places.ts`).
- **New things for it** are in `src/props/homely.ts`: straw bed, bench, plain table, spinning wheel, chained book, churns; and on the wall brooms, herbs, cloaks and drawings. Their loose cloth is `src/materials/yarn.ts`.
- **It is lighter:** Mousehold’s furnishings have two fifths fewer triangles than before, and a fifth of the pictures to paint.
- **Would want new things:** whitewash, a plain cross and hand bells for Belfry Crag; antlers, leads, dog baskets and a chewed hanging for Houndsmoor. Shutters for Mousehold's windows.

`test/means.test.ts` holds Mousehold to it.

## Stained glass

Ed, 2026-12-26: "More stained glass designs." The glazing of every window, lancet, great or rose, is one of nine designs (`src/materials/glazing.ts`), each a panel one light wide in 8 versions, every piece of glass a pane of its own colour with lead between, painted unevenly over (`glass.ts`). In three tiers of richness (`GLAZING_TIERS`):

- **Richest**, for halls, the top room and chapels: *Figures* (a figure under a canopy, crowned, mitred or hooded, holding a staff, a book or a sword), *Medallions* (a ring round a flower, rosettes between), *Scene roundels* (a roundel with a walker, a stag, a hound after a hare, a tree or a ship, the versions taking turns), *House arms* (the castle's first house's arms under a helm and mantling, `housesOf` in `flags.ts`; in a castle painted for each castle, on the pages for the library's seed).
- **Middle**: *Shields* (arms of no house), *Grisaille* (grey-green panes, a hoop and a strapwork lozenge), *Vine borders* (a vine scrolling up a coloured border, pale panes within).
- **Plainest**: *Pale quarries* (pale diamonds, one coloured in twelve, a small roundel now and then), *Plain quarries* (small diamonds of faintly tinted glass only).

A round opening shows the round part of its design (`GLAZING_HEART`). The light shafts still take their colours from the glass itself.

## Not looking repetitive

Ed, 2026-12-26: "we'll be seeing a lot of these textures as we navigate the castle so do what you can to make them not look repetitive when tiled".

- **Versions.** Each unit is drawn several times over, with other flowers, charges, figures or books, on one sheet (`src/materials/sheet.ts`): 6 of a carpet's field, 4 of its border, 8 of a glazing panel, 6 of a tapestry's field, 12 of a shelf. All versions have the same edges, to the pixel, so any may stand by any other without a seam. Glazing panels are leaded all round instead, as real ones are.
- **Which goes where** (`pickVersions`). No two alike touch, and those alike are kept as far apart as the number of versions allows.
- **Slow tone** (`slowTone`). A carpet, tapestry or bookshelf is a little darker in some places than others, over several repeats.

## Tapestry designs

Millefleur (small flowers, now and then an animal), hunting scenes, castle scenes, heraldic (shields in a net of flowers), **gardens** (a walled garden: a fountain, an arbour of roses or raised beds, people walking, a castle over the wall) and **arms and supporters** (the house's own arms, helm and mantling, held up by lions, harts or hounds on a mound, in a field of flowers). A castle keeps to two designs. Its arms tapestry carries the arms of its first house (`housesOf` in `src/materials/flags.ts`), so that one is painted for each castle; the furnishings page shows the arms of its own seed.

## Thickness

Ed, 2026-12-26: "Carpets and tapestries and other flat decorations look very flat; is there a way we can cheat to give them a bit of thickness against the surfaces they sit on?" The cheats:

- **Contact shadows** (`src/props/contactShadow.ts`): a soft dark rim on the floor or wall just round a carpet, tapestry, painting or banner. On a wall it lies a little lower than the thing, as if lit from above. Each of these props says where it touches in `userData.contact`, and `contactShadowsIn(room)` makes the shadows of everything in a room as one shape, in one draw. A prop does not bring its own shadow: whoever places it asks for them. The walkable castle has one shape of them for each room (`src/castle/furnishingsView.ts`).
- **Carpets** are 2 cm thick, with a rolled binding from the floor up over the pile. A fringe lies 8 cm past each end where the floor has room for it. `fitCarpet` does not count the fringe, so for a floor of exactly the carpet's size, ask with `isFringed`. In the walkable castle every carpet has one but the square ones in octagons, where the piers leave no room.
- **Tapestries** have a hem 2.2 cm deep, folds with darker hollows, and a sag of 3 cm between their loops.
- **The weave** is cut lower and a little darker where two colours meet, so that light picks out the pattern.

## Fires

- **A fireplace is in proportion to its wall**, not as large as fits: within 0.6 of its width. On an octagon's wall it is 0.84 wide with an opening of 0.4 by 0.43. On a wall of 3.4 it is 2.04, and its opening, 1.6 by 0.97, is high enough to walk into. It stands against the wall, so it needs no hole; its back is at z = 0.
- **The flames** (`src/props/fire.ts`) are one shape, drawn in one go: 4 to 24 tongues that each turn to face the camera, their fire worked out by a small shader. They need no picture and throw no shadows.
- **One lamp for each fire**, however large, which flickers. Make them move with `createFlicker`, as for candles. `isLit: false` gives a cold hearth, with neither.
- **With the light shafts:** a fire is drawn after the shafts, and its lamp adds to their light. Each lamp costs every material in sight a little, so light only the fires near the player.

## Tables that suit the grid

A table keeps 0.4 clear beyond each end and 0.45 along each side. Walls are taken as 0.12 thick on each side of the room.

| Room | Clear inside | Trestle table | Feasting table |
|---|---|---|---|
| Tilted square | 1.467 × 1.467 | 0.6 long (no middle unit) | too narrow |
| Octagon | 2.174 × 2.174 | 1.2 (1 middle unit) | 1.2 (1) |
| Hall of 2 tilted squares | 1.467 × 3.174 | 1.8 (2) | too narrow |
| Hall of 4 tilted squares | 1.467 × 6.588 | 5.4 (8) | too narrow |
| Hall of 2 octagons, joined through the wall between | 2.174 × 4.588 | 3.6 (5) | 3.6 (5) |

A hall two tilted squares wide (3.174 clear) takes two rows of trestle tables, or one of feasting tables and a runner on each side.

## Things to know

- **Windows and the light.** The glass is a repeating picture, so each window also carries a small picture of its whole self, `userData.lightPicture` on its glass, which `windowOfProp` in `src/lighting/` uses. Its shafts and pools then have the right colours in the right places. Its longer side is at most 512 pixels.
- **Cutting the wall.** `userData.outline` on a window is its edge, for the hole.
- **Carpets and the light.** A carpet's top is 0.01 above the floor and its binding 0.012, and pools of light are laid at 0.014 (`POOL_LIFT`), so they fall on the carpet. A pool still shows the floor's stone in its light, faintly. A hero window's lamp lights the carpet itself.
- **Lamps.** A laid table has a flame on each candle but only one lamp for all of them, and `isLamp: false` leaves that out, for a hall already lit.
- **Bookshelves** are a flat picture on a plain case. Seen from the side, the books have no depth.
- **Sharing.** `disposeProp` frees the shared pictures too. That does no harm, as they are loaded again if another piece still shows them, but it costs a moment.
