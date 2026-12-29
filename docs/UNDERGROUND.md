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
- **A stair down** is a straight one over two cells. It takes a corner of a chamber, which keeps 3 cells or more, or the whole of a chamber of two cells. With `usual` rooms a chamber may keep one. Where no chamber has space, it stands in a court, in **a small house** of its own over two cells. Nine cells or more of the court are left, people go all round them, and no balcony hangs over the house. Its door to a court is never in a wall that an outside stair ([WALKWAYS.md](WALKWAYS.md)) goes up: those are there first, and solid from the ground up. It was so in Goosemere 61, whose jail could not be got to.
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

## The secret passage

Ed's thieves each have a way in of their own, one of them from underneath ([#94](https://github.com/edsaperia/castle/issues/94)). It is a tunnel 1.3 m wide and 2 m high in the middle, of rough stone and unlit, from a cellar's wall straight out under the curtain wall to a hidden mouth outside. A castle has one at most, whatever its symmetry, and nearly every castle with rooms on the first floor below has it.

- **The plan** (`src/floorplan/wayUnder.ts`) says where it leaves: `plan.underground.wayUnder` has the room, the cell and its edge, the way it runs and how far on it is clear of the wall. It is found last and changes nothing else. A cellar is taken before a store room, and that before a crypt. Its line goes through no room below, no sunken hall and no river, and it does not come up by a gate. It is no opening and no route, for it leads to nothing of the castle's.
- **The land** says where it comes up (`src/castle/secretPassage.ts`, laid by `features/secretPassage.ts`): from 4 m to 48 m past the wall, preferably out of a hillside, off the lawns and near trees. It goes down first if a moat is in its way. At its end steps climb through a short open cut. Its mouth is **`hillside`** where the land falls and **`hatch`** where it is level, with old stones, brambles and long grass round it. A garden's plots are kept clear of, a lawn is left unmown round it, and trees in its way are cut down. Where it can come up nowhere, its roof has fallen in 7 m from the cellar: **`fallen`**.
- **In a heist** a stop with the way in `underneath` is given that room, with the cell and the earth beyond it as its `entry`. Whoever comes in by it starts **at its inside end, in the cellar**, and can leave by it too.
- It is drawn and walked on as part of what is outside, and its door is a way out in `sight.ts`. The tests' castles on flat ground have earth in its place.

## The dungeon

A castle that is built round a heist has a dungeon (Ed, 2026-12-27: "If someone is caught by a guard, another character can knock the guard out or spring them from the dungeon?"). It is gloomy and comical, and nothing in it is cruel. Other castles have none.

- **The plan** (`src/floorplan/dungeon.ts`), put on the finished castle when its critical route has `dungeon: true` or a stop for the `dungeon`. A cellar or a store room becomes the gaoler's, and **one to three cells** are dug in the earth beside it, each a room of one grid cell with the purpose `dungeon cell`. `plan.dungeon` has the gaoler's room, the cells with the edge that their bars are in, and the **breach**: the wall between a cell and some other room, if there is one. The bars and the breach are no openings of the plan's, so no way goes through them. The secret passage is found again after it, and leaves from the breach's own room if it can: so it does in more than half of the castles. Where nothing is below the ground, a corner of a chamber from the third floor up is the cell, with no breach.
- **The castle** has bars in the arch of each cell, with a door in them, and a wall of loose stones in the breach: two kinds of `Grille` that others don't have (`grilles.ts`). Its gaoler, where the castle is somebody's, is asleep at it ([GUARDS.md](GUARDS.md), *The gaoler*). The gaoler has a table with half of it free, a board for the keys, a portrait turned to the wall and one lamp; a cell has a plank bed on chains if there is a wall for it, straw, and a chain, with the days counted beside it or a drawing of the gaoler (`src/props/dungeon.ts`, furnished as other rooms are, [FURNITURE.md](FURNITURE.md)).
- **To play in** (`src/castle/dungeon.ts`): `castle.dungeon` says where the captive of each cell stands, where the gaoler is, and where the table's free end and the keys are, each as a `Spot` with the way it faces. `door.open(share)` and `breach.open(share)` open a way from 0 to 1, and the castle draws it so. `castle.level` is solid there until the share is 1. `keys.take()` takes the ring from its board, or from the bars beside the first cell where there was no wall for a board, or where Fox comes alone from the gaoler's own hook (`gaolersHook.ts`, [heist/jail.md](heist/jail.md)), and `reset()` puts everything back. With a friend to be sprung ([heist/jail.md](heist/jail.md)), a bundle of their things lies on the table until `things.isGone`.

## Known limits

- With a quarter turn and `usual` rooms there is seldom a chamber that a stair fits in, so many of those castles have only sunken halls, or nothing.
- Light wells open in courts, not in the ground outside the walls, where the moat, the road and the gardens are.
- There is no water gate. On the rivers here the water stands about 2 m under the castle's ground, and a cellar's floor is 4 m down, so a way to the water would be under it, or have no roof. The coasts are cliffs of some 30 m.
- In about one castle in twenty with a secret passage it can come up nowhere, and has fallen in.

### A room of one's own

Our mouse lives at Mousehold, and has been sent to her room without supper, for picking the pantry's lock (Ed, 2026-12-29: "Mouse isn't locked in prison, just in her rooms"). So a recipe with `keptIn: 'own room'` (in an address `&kept=own%20room`; only Mousehold has it) has no dungeon. All that is said above of cells, the keys and the gaoler's table is true of it, but for this:

- **The plan** (`ownRoom` in `src/floorplan/dungeon.ts`) parts a corner cell from a chamber upstairs, of three to eight cells, and as few rooms from the gate as it can. The corner is **her room** (purpose `own room`) and the rest is **the nursery** before it (purpose `nursery`). `plan.dungeon.isOwnRoom` says so. There is no wall to break through. `isJail` and `isCell` (`floorPlan.ts`) hold for these two and for a dungeon's.
- **Nothing leads out of any cell but its door:** no mousehole, no passage inside the walls and no door that leads nowhere, and nobody of the house sleeps in its bed.
- **Her door** is of boards, in a wall of boards that fills the arch, with a hatch of turned rails for her to look out of and hold on to (`roomBoards`, `roomDoor` in `src/props/dungeon.ts`).
- **She has** a small straw bed, a shelf of locks that she has opened with her picks under it (*Lock shelf*), and a chest where there is space. The bed is always there; the shelf in nearly every castle.
- **In the nursery** a guard is asleep on his stool at a small table, as near her door as there is space for that and for Fox behind him, with the keys on his hook: the steady paw, as with a gaoler. There are a spinning wheel, a bench, chests and a child's drawings.
- **Whoever is caught** at Mousehold is shut in there too.
- **The words** go by `friend.roomOf`: *"They've sent our mouse to her room without supper"*, *"There's a guard on a chair by her door"*, *"came out of her room"*.
