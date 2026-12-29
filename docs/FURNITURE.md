# Furniture for the chambers

Beds, wardrobes, dressers, desks, consoles, vanities, tables for games, globes, washstands, baths and chests (Ed, 2026-12-26: "Beds of various types and sizes, dressers, wardrobes, desks, consoles, vanity's, chess tables, globes, sinks, baths, card tables, chests."), and what each of a castle's own chambers is for. Kitchens, libraries, store rooms and stables have pieces of their own (Ed, 2026-12-26: "Kitchens, libraries, store rooms, stables."). They are on `furnishings.html` and in the walkable castle.

| File | What it does |
|---|---|
| `src/furnitureFitting.ts` | Every kind's designs and sizes, and the floor to keep clear to use it: plain numbers |
| `src/materials/furniture.ts` | The one sheet of pictures that all furniture shows |
| `src/props/furniture.ts` | `furniture(library, kind, space, options)`: the largest of a kind that fits a space |
| `src/props/beds.ts`, `cabinets.ts`, `pastimes.ts`, `washing.ts` | The shapes, built in metres from the parts in `furnitureWork.ts` |
| `src/props/kitchen.ts`, `stores.ts`, `library.ts`, `stables.ts` | The same for the rooms that work is done in, and libraries |
| `src/castle/workRooms.ts` | Which rooms are the kitchen, the stable and the store rooms |
| `src/castle/chambers.ts` | What a chamber is for, and where its furniture stands: plain data |
| `src/castle/furnish.ts` | Asks for it, room by room, before the walls are hung |

## What there is

Sizes are in metres, as width × depth × height. Each stands with its back at z = 0.

| Piece | Sizes | Designs |
|---|---|---|
| Four-poster bed | 1.9 or 1.5 × 2.2 × 2.3 | red, blue or green hangings |
| Canopy bed | 1.6 or 1.3 × 2.1 × 2.2 | the same |
| Single bed | 0.95 × 2 × 1.05 | the same |
| Truckle bed | 0.8 × 1.75 × 0.5 | the same |
| Day bed | 1.9 or 1.7 × 0.8 × 0.85 | the same |
| Chest | 1.2 or 0.95 × 0.55 × 0.62 | iron-banded, carved |
| Dresser | 1.5 or 1.1 × 0.5 × 1.01, or 1.95 with plates | drawers, plates |
| Wardrobe | 1.65 or 1.1 × 0.62 × 2.1 | carved, painted |
| Desk, with its chair | 1.5 or 1.2 × 1.12 × up to 1.15 | books and candles, papers, a small globe |
| Console table | 1.3 or 1 × 0.4 × up to 1.25 | candlesticks, a vase |
| Vanity, with its stool | 1.15 × 0.9 × 1.6 | round mirror, arched mirror |
| Washstand | 0.75 × 0.5 × up to 1.2 | basin and ewer, stone sink |
| Bath | 1.6 × 0.85 × 0.78 | wooden tub, copper bath |
| Folding screen | 1.5 or 1.2 × 0.42 × 1.75 | flowers |
| Chess table, with two chairs | 1.87 × 0.7 × 1.06 | set out, a game begun |
| Card table, with four stools | 1.6 × 1.6 × 1.03 | round, square |
| Globe | 0.75 × 0.75 × 1.2 | on a stand |
| Kitchen hearth, lit | 2.6 or 2.1 × 1.05 × 2.3; as the great spit's ([MACHINES.md](MACHINES.md)) 2.6 × 1.38 × 3.66 | a spit and a cauldron, or a great spit |
| Bread oven | 1.5 × 1.2 × 1.9 | domed |
| Work table | 2.6, 2 or 1.5 × 0.85 × 1.14 | bread and dough, vegetables |
| Pan rack, over a bench | 1.7 or 1.2 × 0.5 × 1.95 | copper pans, onions and herbs |
| Water butt | 0.75 × 0.75 × 1 | with a ladle |
| Barrels | 1.5 or 0.75 × 0.75 × 0.95, or 1.5 on a rack | standing, on a rack |
| Sacks | 1.4 or 0.85 × 0.75 × 0.95 | grain, flour |
| Crates | 1.4 or 0.8 × 0.65 × 1.05 | apples, roots |
| Bottle rack | 1.4 or 0.95 × 0.4 × 1.7 | wine |
| Ropes | 1.1 × 0.6 × 1.6 | on pegs |
| Firewood | 1.6 or 1.1 × 0.5 × 1.1 | split logs |
| Tall bookcase | 2.1, 1.5 or 1 × 0.38 × 2.38 | books, books and scrolls |
| Bookcase and ladder | 2.1 or 1.5 × 0.9 × 2.38 | books |
| Reading table, with its chairs | 2.2 or 1.7 × 1.6 × 1.15 | open books, maps |
| Stalls, two or one | 2.6 or 1.4 × 2.2 × 1.85 | with hay |
| Tack rail | 1.7 or 1.1 × 0.6 × 1.75 | saddles and bridles |
| Hay heap | 1.7 or 1.2 × 1 × 1.5 | with a fork |
| Water trough | 1.7 or 1.2 × 0.6 × 0.6 | stone |
| Cart | 1.45 × 2.9 × up to 1.5 | with hay, empty |
| Straw, walked on | 2.4 or 1.7 × 2.4 × 0.03 | strewn, rushes |
| Straw bed | 1 or 0.85 × 1.85 × 0.52 | patched |
| Bench | 1.6 or 1.1 × 0.42 × 0.72 | with a blanket, with a basket |
| Plain table, with two stools | 1.75 × 0.8 × 0.85 | laid for supper, scratched for a game |
| Spinning wheel, with its stool | 1.35 × 0.5 × 1.2 | with a stool |
| Chained book | 0.8 × 0.58 × 1.32 | open |
| Churns | 1.4 or 0.8 × 0.52 × 1 | milk, crocks |
| Brooms, herbs, cloaks, drawings, on the wall | 1.1 to 1.3, or half that | on pegs, onions and herbs, the house, the family |

The last eight rows are a poor house's ([FURNISHINGS.md](FURNISHINGS.md#a-houses-means), *A house's means*), which has them in place of the rest.

**One draw each.** Every part shows some of one sheet, the same in every castle, so all copies of a piece are drawn at once. Small knobs, rivets and handles are a second shape, `Fine work`, drawn from close by.

**A castle keeps to a few sorts:** one timber, oak or stained dark; two of the three dyes; and one design of most pieces. That is about 40 different pieces, and up to 36 more for work rooms and libraries.

## What a chamber is for

Chambers, tower rooms and the destination rooms that were solars. Galleries, guard rooms and halls are as they were. Bedchambers that were solars keep their rugs and tapestries.

It goes by the room's **floor area as measured**, not by its cells, by where it is, and by what is beside it (`purposeOf`):

| Room | Purposes |
|---|---|
| Under 6.4 m² of floor | a store room |
| On the ground floor | study, games room, store room, and a parlour if it is large |
| A tower's, over the ground floor | study, bedchamber, games room, bath room, dressing room |
| One that a route goes through ([rooms in sequence](FLOORPLAN.md#rooms-in-sequence-routeroomsts)) | parlour, study, games room, and over the ground floor sometimes a bedchamber; never a bath room or a store room |
| Beside a bedchamber | mostly a dressing room or a bath room |
| Any other | any but a store room |

A room that a heist's plan asked for is what it was asked to be, and no other room is the same if it is to be the only one ([CRITICAL_ROUTE.md](CRITICAL_ROUTE.md)).

**No bedchamber is below the first floor** (Ed, 2026-12-26: "No bedrooms below the first floor."), nor a dressing room or a bath room, which go with them. The first floor is taken as the one over the ground: the plan's floor 2 (`LOWEST_BEDCHAMBER`). A room on the ground floor that would have been a solar is a plain chamber or a guard room, or for a destination room a feast hall or a gallery.

Each purpose has a list of what it would have (`wantsOf`). Without its first piece it is no such room, and another purpose is tried. The rest come in turn until a third of the floor is taken. A floor over 32 m² has a second purpose too: a bedchamber is also a parlour, and a study a games room. That brings only what is not there yet.

## The rooms of state on a grand castle's ways

In a heist's castle of `grand` rooms (Foxhall, #213) every room and corridor that a way goes through, and that is no stop, is a room of state and no spare chamber (`waysLooks` in `src/castle/waysLooks.ts`). It has none of a chamber's furniture, only a **look**:

- **the family's portraits**, fewer than five, so that it is not taken for the portrait gallery, over a runner
- **arms**: trophies and the house's shields, and in a room suits of armour
- **the house's banners**, over a runner in a room
- **tapestries**, over a large rug in a room

Its look also gives a corridor its floor: boards under the portraits and the tapestries, stone under the arms and the banners (`floorOf`, given the plan). Never chequered tiles or slabs, which Dog's barge and the trap floors look for. A corridor of a way has windows all down whatever side of it is outside, not one side in two (`chooseWindows` in `dressCastle.ts`). Over each doorway between two rooms of a way, on both faces, hangs the house's own heater shield, just over the arch (`armsOverDoorways`). These shields hang over every doorway, so they tell no room from another, and the guide does not name a room by them (`isOverDoorway`). Their models are their own, in `modelKey`.

A look is never that of the room before or after it on the same floor of any way. The guide then names each by its look ([heist/told.md](heist/told.md)), so that no two in a row are named alike (`test/foxhallLooks.test.ts`). A corridor of one cell, whose walls are all doorways, shows nothing, and in Foxhall 4 rooms of 197 of two cells or more on 14 seeds' ways have no wall to show it on.

## No doubles

Nothing that stands on the furniture of a room can be taken for the thing that a heist takes from it. So there is no jug on a kitchen's table beside the silver ewer, no gilt cup by the golden salt cellar, no bottle or box on a dressing table, no blue book by the jewelled one. `test/doubles.test.ts` keeps it: it measures every loose part of every piece found in a room with such a thing, and refuses what is of the thing's colour and within half to twice its size, or, for metal and china ware, any pot of nearly its size. A stick with a candle in it is a candle. A new piece, or a new thing to take (`src/heist/loot.ts`), is held to it too.

## Kitchens, stables, store rooms and libraries

**Work rooms** are chosen first, once the walls and windows are (`workRooms.ts`), for their floors, lamps and doors go by them too. All have flagstones.

| Room | Which | What is in it |
|---|---|---|
| Kitchen, one | A chamber on a great hall's floor, up to 88 m². It is the nearest to the hall, but a door to the hall, a way out to a court, or a court beside it are each worth some distance | A lit hearth, a work table, a bread oven, pans, crockery, barrels and sacks, and a water butt if a court is beside it. Two chandeliers at most |
| Stable, one | A ground-floor chamber with a way out to a court, the nearest to the front gate. That way has no door | Stalls, a cart in a large one, tack, hay, a trough, and straw on all of its floor |
| Store rooms, two | The smallest and nearest to the kitchen, under 52 m². Any other small room may be one too, as before | Barrels, sacks, crates, bottles, ropes, firewood and chests, in an order of its own. No lamp |

A kitchen is only chosen where its hearth fits, and a stable where stalls do. Rooms off every route come first.

**Libraries** are the same rooms as before. Tall bookcases go along their walls for as long as there is room, one with a ladder, with a reading table, a globe and a lectern among them, all placed as furniture is.

**A stall can be walked into**, as far as its manger: its partitions are solid blocks of their own (`more` in a `Furnishing`).

## Where it stands

`RoomFloor` measures one room: its walls, shafts, windows, doors and their open leaves, lamps, fire and any route through it. A piece stands only where:

- its back is to a plain wall, but for tables for games, which stand out on the floor;
- it is clear of the walls, their shafts, lamps, open doors and other pieces;
- it is not within 1 m of the front of a door, in front of a fire, or, if it is higher than 1.2 m, close beside a window;
- it is off every route, with 0.4 m to each side of it;
- it is off the room's **lanes** (`lanes.ts`), 0.64 m wide: from each doorway straight to every other, by one of the shortest ways from cell to cell, and through each **neck**, where the room is one cell's side wide and there is no other way on;
- the floor before it is free, and beside beds. A great bed has both sides free, a single bed one;
- **every way into the room can still be walked to from every other**, and so can the floor before every piece. The room's floor is searched for this, 18 cm at a time, as wide as the player. Where an open door leaves a gap too narrow for that search to see, the gap itself is kept clear.

**The rest of the castle's rooms** keep the same doorways, necks and lanes clear of shelves, weapon racks, suits of armour and chairs (`isOffLanes` in `furnish.ts`). The long tables of halls keep only the doorways and necks clear, for one walks round them.

So it works for a room of any size and shape, and for one that is walked through.

**Hangings.** Nothing hangs behind tall furniture. Over what is lower than 1.12 m there may be a painting.

**Candles.** Desks, card tables, reading tables and some consoles have candles, and each lights its part of the room as a lamp does, up to three in a room (`candles` in the dressed castle). A room with no lamp gets the console with candlesticks.

**The hearth** gives the kitchen its light, as a fireplace does (`fires` in the dressed castle).

## Known limits

- There are no horses. No library has a gallery.
- A stable may have stained glass, for windows are chosen before it is.

- Furniture throws no shadows, like the other furnishings.
- Each piece is solid as one block, its seats and all: nobody can sit, or crawl under a bed.
- Mirrors do not mirror, and water does not move.
- A piece takes one light, from its middle by the wall.
