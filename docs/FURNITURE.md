# Furniture for the chambers

Beds, wardrobes, dressers, desks, consoles, vanities, tables for games, globes, washstands, baths and chests (Ed, 2026-12-26: "Beds of various types and sizes, dressers, wardrobes, desks, consoles, vanity's, chess tables, globes, sinks, baths, card tables, chests."), and what each of a castle's own chambers is for. They are on `furnishings.html` and in the walkable castle.

| File | What it does |
|---|---|
| `src/furnitureFitting.ts` | Every kind's designs and sizes, and the floor to keep clear to use it: plain numbers |
| `src/materials/furniture.ts` | The one sheet of pictures that all furniture shows |
| `src/props/furniture.ts` | `furniture(library, kind, space, options)`: the largest of a kind that fits a space |
| `src/props/beds.ts`, `cabinets.ts`, `pastimes.ts`, `washing.ts` | The shapes, built in metres from the parts in `furnitureWork.ts` |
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

**One draw each.** Every part shows some of one sheet, the same in every castle, so all copies of a piece are drawn at once. Small knobs, rivets and handles are a second shape, `Fine work`, drawn from close by.

**A castle keeps to a few sorts:** one timber, oak or stained dark; two of the three dyes; and one design of most pieces. That is about 40 different pieces.

## What a chamber is for

Chambers, tower rooms and the destination rooms that were solars. Libraries, galleries, guard rooms and halls are as they were. Bedchambers that were solars keep their rugs and tapestries.

It goes by the room's **floor area as measured**, not by its cells, by where it is, and by what is beside it (`purposeOf`):

| Room | Purposes |
|---|---|
| Under 6.4 m² of floor | a store room |
| A tower's | study, bedchamber, games room, bath room, dressing room |
| Beside a bedchamber | mostly a dressing room or a bath room |
| Small, on the ground floor | a store room, bath room, study or bedchamber |
| Any other | any but a store room |

Each purpose has a list of what it would have (`wantsOf`). Without its first piece it is no such room, and another purpose is tried. The rest come in turn until a third of the floor is taken. A floor over 32 m² has a second purpose too: a bedchamber is also a parlour, and a study a games room. That brings only what is not there yet.

## Where it stands

`RoomFloor` measures one room: its walls, shafts, windows, doors and their open leaves, lamps, fire and any route through it. A piece stands only where:

- its back is to a plain wall, but for tables for games, which stand out on the floor;
- it is clear of the walls, their shafts, lamps, open doors and other pieces;
- it is not within 1 m of the front of a door, in front of a fire, or, if it is higher than 1.2 m, close beside a window;
- it is off every route, with 0.4 m to each side of it;
- the floor before it is free, and beside beds. A great bed has both sides free, a single bed one;
- **every way into the room can still be walked to from every other**, and so can the floor before every piece. The room's floor is searched for this, 18 cm at a time, as wide as the player.

So it works for a room of any size and shape, and for one that is walked through.

**Hangings.** Nothing hangs behind tall furniture. Over what is lower than 1.12 m there may be a painting.

**Candles.** Desks, card tables and some consoles have candles, and each lights its part of the room as a lamp does, up to three in a room (`candles` in the dressed castle). A room with no lamp gets the console with candlesticks.

## Known limits

- Furniture throws no shadows, like the other furnishings.
- Each piece is solid as one block, its seats and all: nobody can sit, or crawl under a bed.
- Mirrors do not mirror, and water does not move.
- A piece takes one light, from its middle by the wall.
