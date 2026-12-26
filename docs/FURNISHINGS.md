# Furnishings that fit any space

Windows, carpets, banquet tables and bookshelves, each built from whole repeating units, so that it can be asked for at any size (Ed, 2026-12-26: "Ideally there are repeating units so we can make them long/wide as we need them to be to fill spaces"). The page is `furnishings.html`.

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
| Bookshelf | `bookshelf` | a bay of 0.6 and a shelf of 0.2 | none |

A great window's arch is always as tall as an equal-sided one, so a wide, low wall gets fewer lights. For such a wall, use a lancet row, or several great windows side by side: `fitRow(wall.width, { ends: 0, unit: window.width + gap })` says how many.

## Not looking repetitive

Ed, 2026-12-26: "we'll be seeing a lot of these textures as we navigate the castle so do what you can to make them not look repetitive when tiled".

- **Versions.** Each unit is drawn several times over, with other flowers, charges, figures or books, on one sheet (`src/materials/sheet.ts`): 6 of a carpet's field, 4 of its border, 8 of a glazing panel, 12 of a shelf. All versions have the same edges, to the pixel, so any may stand by any other without a seam. Glazing panels are leaded all round instead, as real ones are.
- **Which goes where** (`pickVersions`). No two alike touch, and those alike are kept as far apart as the number of versions allows.
- **Slow tone** (`slowTone`). A carpet or bookshelf is a little darker in some places than others, over several repeats.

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
- **Carpets and the light.** A carpet's top is 0.0025 above the floor, and pools of light are laid at 0.004, so they fall on the carpet. A pool still shows the floor's stone in its light, faintly. A hero window's lamp lights the carpet itself.
- **Lamps.** A laid table has a flame on each candle but only one lamp for all of them, and `isLamp: false` leaves that out, for a hall already lit.
- **Bookshelves** are a flat picture on a plain case. Seen from the side, the books have no depth.
- **Sharing.** `disposeProp` frees the shared pictures too. That does no harm, as they are loaded again if another piece still shows them, but it costs a moment.
