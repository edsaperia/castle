# Arms on the walls

Shields, weapons, racks of weapons and suits of armour (Ed, 2026-12-26: "Shields and weapons decorating walls."). They are on `furnishings.html` and in the walkable castle.

Sizes are in grid units, 2 m each.

| File | What it does |
|---|---|
| `src/armsFitting.ts` | The sizes of everything, how weapons lie in a display, and what fits a wall: plain numbers |
| `src/materials/arms.ts` | One sheet of pictures for a castle: its houses' arms, and patches of steel, iron, timber, leather and gilding |
| `src/props/arms.ts` | The shapes: `wallArms`, `weaponRack` and `suitOfArmour` |
| `src/castle/furnish.ts` | Which of them hang and stand in which room |

## What there is

| Piece | Size | Notes |
|---|---|---|
| Heater shield | 0.3 × 0.36 | flat top, curved sides to a point |
| Round shield | 0.32 across | a steel boss, and the figure in each quarter round it |
| Kite shield | 0.28 × 0.56 | round top, long point |
| Sword, axe, mace | 0.62, 0.48, 0.45 long | |
| Spear, halberd | 1 long | |
| Crossed weapons | 0.32 to 0.52 wide | a pair behind a shield. Before short weapons the shield is 0.8 of its size |
| Trophy | 0.59 or 0.96 wide | a fan of three pairs behind a shield: swords and axes, or spears and halberds |
| Weapon rack | 0.44 to 1.16 wide | posts of 0.08 together, and 0.12 for each of 3 to 9 spears and halberds. 0.145 deep |
| Suit of armour | 0.36 × 0.955 | on a stand 0.28 deep, its house's arms on its tabard, its hands on its sword |

- **The arms** are those of the castle's three houses, the same as on its flags (`housesOf`, [FLAGS.md](FLAGS.md)); in a castle that is somebody's, all three are that house's, in three forms (*One livery*). In a castle each house has its own form of shield. Weapons, trophies and armour are the castle's own house's; about a third of single shields are a guest's.
- **One draw each.** Every part of every piece shows some of the one sheet, so all copies of a piece are drawn at once. The metals and timber on it are patches of the library's own *Wrought iron*, *Gilding* and *Rough timber*; steel is the iron, polished.
- **Near and far.** Rivets, bindings, bosses' rims and gilt edges are a second shape, `Fine work`. The castle draws it within 5 units, for the two nearest of each piece, as it does what is on tables.

## Where they are

| Room | Arms |
|---|---|
| Gate hall, and about one chamber in eight, a guard room | on most walls: racks, trophies, crossed weapons, shields. Two suits of armour in the gate hall, and one in some guard rooms |
| Great hall, and other feast halls | a trophy by the end of the longest table that is further from the door, one over the fire on the storey above, and a crossed pair on each side of the fire. If it has neither by a plain wall, one on its widest wall. Two suits of armour in a great hall, if it has cells that nobody walks through |
| Top room | two suits of armour, likewise |
| Corridors | about one plain wall in twenty: a shield or one weapon |
| Plain rooms | about one wall in eleven: a shield or a crossed pair |

They go only on the plain walls that tapestries and paintings use (`plainWalls`): with no window, door, grille, torch or fireplace. Each wall has one thing on it, so none crosses a tapestry or a banner. What a door leaf would touch as it swings is left out (`clearOfDoors`). Large trophies and racks keep off walls that end in a sharp corner, where a pier may stand close before them.

Racks and suits of armour are solid. A rack is as deep as a bookshelf, and goes where one may. Armour is deeper, so it stands only in cells that no route crosses and no door opens from.

## Known limits

- They throw no shadows, like the other furnishings. Shields press a soft one on the wall behind them.
- The metals do not mirror anything: their shine is painted.
- A page that has shown several castles keeps the sheet of each, about 1 MB.
