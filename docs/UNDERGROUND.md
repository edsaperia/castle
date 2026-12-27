# Below the ground

Crypts, cellars, store rooms, halls that are half sunken, light wells, and routes that go down on their way up (Ed, 2026-12-26: "It would be nice to have halls that are half sunken. Also light wells with railings"). The recipe asks for them: `floorsBelow` is how many floors there may be below ground, from 0 to 2. It is 0 unless asked for, and the demo's castle asks for one. The castle's form has it as *Floors below ground* and its address as `&below=2`; `floorplan.html` draws the plan of it.

The plan's code is `src/floorplan/underground.ts`, which works on a finished floor plan as the walkways do ([WALKWAYS.md](WALKWAYS.md)). It has random numbers of its own, so nothing else about a castle changes.

## What comes out

- **Rooms, openings and stairs** below ground are in the plan's own lists, on floor 0 and, under that, floor −1. A floor's height is (floor − 1) × 2 units, as over the ground. `plan.floors` still starts at floor 1: whatever is on no list below it is earth.
- **`plan.underground`** is there only in a castle that asks for floors below ground:
  - `lowest`: the lowest floor with a room on it. It is 1 if there was no space for any.
  - `sunkenHalls`: each hall, how deep it is, and the cell of each flight of steps with its door's edge.
  - `lightWells`: each one's place and size, the court it opens in and the room under it.
  - `dips`: which of the `routes` go below ground.

## What there is

| | One floor below | Two |
|---|---|---|
| Parts on the first floor below, each with a stair of its own | up to 2 | up to 3 |
| Parts on the second | | up to 2 |
| Sunken halls | up to 1 | up to 2 |
| Light wells | up to 2 | up to 3 |
| Routes that go down | up to 1 | up to 1 |

With a symmetry each comes with all its images if they fit, so there can be more. Where they don't all fit, it comes by itself: what is below ground, and the stair to it, may then differ between the castle's halves.

- **A part** is a passage from the foot of its stair, 3 to 7 cells long, with 2 to 4 rooms along it. A **crypt** (4 to 10 cells) lies right under a great hall or a destination room. A **cellar** has 4 to 7 cells and a **store room** 2 or 3. None is a closet of one cell.
- **A stair down** is a straight one over two cells. It takes a corner of a chamber, which keeps 3 cells or more, or the whole of a chamber of two cells. With `usual` rooms a chamber may keep one. Where no chamber has space, it stands in a court, in **a small house** of its own over two cells. Nine cells or more of the court are left, people go all round them, and no balcony hangs over the house.
- **A route goes down** by one stair and up by another, through a crypt between them. Each stair is beside the route's corridor, or takes a straight stretch of it, or a corner of a room that the route walks through. What is left of the corridor keeps the rooms that hang on it, and gets a door of its own if both stairs cut it off.
- **A sunken hall** is a great hall on the ground floor, or a large chamber, whose floor lies half a storey down: 2 m. Inside each of its doors ten steps go down over one cell. One leaves them at their foot alone, straight on from the door, and the plan has no opening at their sides. Its walls stand as high as before, so its windows are high over its floor and low over the ground outside. It has at least two walls to the open, for those windows.
- **A light well** is a square opening, 1.8 m across, in the middle of a court's cell, over a room or passage on the first floor below. There is nothing over it, people can go past it everywhere, and the next is 8 m away or more.

## Promises, each tested

- Nothing over the ground changes, but for the rooms that stairs take a corner of, the courts with a house for one, and the corridor of a route that goes down.
- Every room is still reached, and **there is no new way round**: each part hangs on one stair.
- The number of separate routes stays exact, and one route still passes over another if one did.
- **A route that somebody has asked for as it is stays so**: `createFloorPlan` takes the numbers of such routes as `keptRoutes`, and none of them is moved, cut or sent down.
- Nobody digs under the curtain wall, under a sunken hall, or in or beside a river or a gorge.

## The castle

- **The rooms** are dressed as those above (`dressCastle.ts` starts at `storeys.lowest`). Below ground `Storeys` calls everything that is no room stone, so that walls stand against the earth. All have vaults, and none has windows. A crypt has tombs (`features/crypts.ts`) and a few candles; cellars and store rooms have barrels, sacks and crates, and little light. A sunken hall is lit as other halls are.
- **The land has holes** (`pits.ts`) over stairs down, in sunken halls and in light wells. The ground that is walked on is cut there, triangle by triangle, and the ground that is drawn looks the holes up in a small map. Their edges lie under a wall or a kerb.
- **What stands on the ground** goes 60 cm into it, but over a room below only 12 cm, to stay clear of its vault (`isOverRoom`).
- **A sunken hall** has its floor 2 m down, and its walls, its pillars and all that stands on the floor or hangs low on the walls go down with it. Its windows start 60 cm over the ground outside, which is 2.6 m over its floor, and the light falls in from there. Inside each door ten steps go down past a balustrade. No door, closed gate or blind door hangs over its floor.
- **A light well** (`lightWells.ts`) is a stone shaft from under the vault to a kerb in the court, with iron railings on it 1.15 m high. The vault, its ribs and the paving are cut to it. The sky lights the room under it, more the nearer to it (`daylight.ts`), the sun shines down it when it is high enough, and the air in it glows a little.
- **What can be seen**: from under a well the outside is drawn, as from a window, and from the court the room below, as far off as one can see past the shaft's edge (`sight.ts`).
- **Guards** walk down the steps into a sunken hall and round a light well, not through it (`guards/navigation.ts`).

`Storeys` answers for the heights: `floorAt` (the floor someone is on), `dropOf` (how far down a room's floor is), `levelCells` and `roundFloor` (its level floor, and what is round that).

## Known limits

- With a quarter turn and `usual` rooms there is seldom a chamber that a stair fits in, so many of those castles have only sunken halls, or nothing.
- Light wells open in courts, not in the ground outside the walls, where the moat, the road and the gardens are.
- There is no way out under the walls, and no water gate, yet.
