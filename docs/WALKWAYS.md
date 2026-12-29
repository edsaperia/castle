# Walkways at height, and cloisters

Narrow ways high along the castle's walls, each with a stone balustrade at its edge (Ed, 2026-12-26), and vaulted walks round gardens in its courts. The recipe asks for them: `walkways` is `none`, `some` or `many`, and `cloisters` is the most there may be, from 0 to 3. Both are none unless asked for, and the page's own recipe has some walkways and one cloister.

| File | What it does |
|---|---|
| `src/floorplan/walkways.ts` | Where they go, as plain data on the finished plan (`plan.walkways`, `plan.cloisters`), and how a stair's deck lies |
| `src/castle/walkways.ts` | Their stone: decks, brackets, steps, rails and posts, and where the balusters stand |
| `src/castle/cloisters.ts` | The arches round a cloister's garden |
| `src/castle/features/walkways.ts` | All of that as a feature of the castle: it builds the balustrades of bridges and open stairwells too |
| `src/props/balusters.ts` | The one baluster, and the plainer one that stands in for it from afar |
| `src/castle/wells.ts` | Adds their doors to the plan's openings, for everything that dresses the castle |

## What there is

- **Galleries** run along the walls of a hall over its floor, 1.6 m from the wall's middle to their edge, on carved brackets. In a hall three cells broad or more one can go all the way round. Otherwise it takes one long wall, and a second one round a corner where there is space. It stops only in the hall's corners.
- **Balconies** hang outside a room's wall, one to three bays long, over a court, the land or the water. They keep 10 m from each other, and 12 m from the gates.
- **Outside stairs** climb a court's wall on solid stone, from the ground to a wall-walk or to a door on the second or third floor. The steps are 20 cm high and 30 cm deep, and level where the stair turns a corner of the court. A way to pass is left beside them.
- **Cloisters** are a walk one cell (3.4 m) wide round a garden, in a court of 3 cells by 3 or more with nothing over it lower than the fourth floor. The walk is vaulted, and open to the garden by an arch on every bay: the middle one of each side is a way in, and the others have a low wall to sit on and a slender column. What is left of the court beyond the walk is open to it by arches too. The garden is grass right up to the arches, and [GARDENS.md](GARDENS.md) puts its pieces there: a well with paths and beds in the larger ones, and a bird bath, a sundial or an urn in the middle of the smallest.

Some bridges between buildings have a balustrade in place of battlements, in castles with walkways. The curtain wall and the roofs always keep their battlements. The flights and landings of open stairwells have the same balusters, in every castle.

## No new way round

Everything is put on the plan once it is finished, so the walls, the routes and all the topology's rooms are just as they are without. A walkway often joins two parts of a castle. Then the room it leads to, which is always one of the castle's own, **loses the door it had**, and is reached this way instead. So the number of separate routes stays exact, and every room is still reached.

### Every room is reached

- **The guards' graph (`navigation.ts`) knows neither galleries nor outside stairs**, and `onFoot.ts` no outside stairs, for no guard and no way of a heist goes by one. So a room that they lead to looks cut off there, and all that opens from it: 21 rooms in Bearbridge 8, behind one gallery. It is not.
- **Counted** on 2026-12-28 over seeds 1 to 20 of each of the campaign's castles and the page's own, 109 castles built for their heist: no room that nothing leads to. The player's own movement walked all 169 galleries and outside stairs of seeds 1 to 12, with everything standing in the rooms.
- `campaignRooms.test.ts` keeps it so.

With a symmetry of degree `full` or `nearly` each comes with all its images, or not at all.

## Balustrades

- **Rails, plinths and posts** are part of the stone of the room, or of the outside, that they are in, so they cost no draw of their own. The rail is what the player meets.
- **All the balusters of a castle are one shape**, 40 triangles each, drawn at once however many there are: usually 300 to 1,000. More than 16 m away they are 12 triangles, drawn at once too.

## Known limits

- They are the castle's own additions: no route goes along one.
- A symmetry with four mirrors hardly ever has space for a gallery or a cloister.
- A cloister can be fewer than was asked for, or none, where no court is large enough and open above. With the demo's recipe about two castles in five have one.
- Balconies have an open arch and no door leaf.
