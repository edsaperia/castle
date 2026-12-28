# Topology to floor plan

The second stage of the [generator](GENERATOR.md): a recipe's [topology](TOPOLOGY.md), a seed and a footprint go in, and a castle laid out on the sketch grid comes out, floor by floor. `floorplan.html` draws it as plain blocks; `floorplan.html?seed=12` opens a given seed. The code is `src/floorplan/`, plain data with no Three.js; the drawing is `src/render/floorPlanBlocks.ts` and `floorPlanView.ts`.

## What comes out (`floorPlan.ts`)

- **floors**: the cut of every grid square, and the cells that are solid masonry. A cell has the same cuts on every floor, so walls stand on walls.
- **rooms**: groups of cells, each with its kind, its floor, how many floors high it is, whether it is open to the sky, and the topology place or connection it stands for.
- **openings**: every way through a shared edge. `open` is inside one room, `arcade` joins two stretches of corridor, and `doorway` is any other. An edge with no opening is a wall. Edges of 0.5 never have one.
- **stairs**: a spiral stair in an octagon, or a straight one over two tilted squares. Each joins one floor to the next.
- **gate**, **gates**, **crown** and **routes**: the front gate and every gate (a castle that is symmetric about its middle has one on each image of its front), each with its edge and the way in, the middle of the top room, and for each of the topology's paths the cells it walks through from the gate to the crown.

- **mirrored**: whether the whole plan is its own image in the mirror through the gate. **core**: with the symmetry degree `core`, the cells where everything is symmetric.
- **walkways** and **cloisters**: galleries, balconies, outside stairs, and walks round gardens, put on once everything else is done ([WALKWAYS.md](WALKWAYS.md)). A walkway's doors are listed with it, and not in **openings**.
- **underground**: in a castle that asks for floors below ground, its sunken halls, its light wells and the routes that go down. Its rooms are listed with the others, on floors 0 and −1 ([UNDERGROUND.md](UNDERGROUND.md)).
- **air**, **arches**, **towers**, **stairwells** and **scales**: the grand things (below). A castle that asks for none has only the air in the upper storeys of its halls.

The footprint is a disc of the recipe's `size`: a radius of 24 units unless another is asked for, from 14 (56 m across) to 32. Everything is centred on (0, 0). The land made for it is the same whatever the size.

A wall or a site that needs more space is refused below its least size, found with 24 seeds at each: a square wall 14, an eight-sided or irregular one 16, two rings 17, and a river or a gorge 19 (at 18, two seeds in three have no plan). A heist needs a little more than its castle does: over a river it is short of rooms below 22, and within an irregular wall below 18.

## The grid as a lattice (`lattice.ts`)

Main and gap cells together are a plain square lattice turned by 45°, and two cells next to each other share exactly one grid square, whose cut is the edge between them. So a castle can be laid out on squares. Any cell becomes an octagon tower by changing the four cuts round it, as long as no two octagons are next to each other. Two octagons diagonally next to each other share an edge of 1.

## How it is made

`createFloorPlan.ts` tries with random choices from the seed. If a try reaches a dead end, or no route passes over another where one could, it tries again with the next choices.

1. **The castle's parts** (`walls.ts`, `layOut.ts`). A curtain wall one cell thick, near square unless the recipe asks for another shape (below), with octagon towers at its corners, along its sides and either side of the gate. The gate hall is behind the gate, two floors high from 3 floors up. With 7 or 8 paths the gate hall is wider and the top room longer, so that there is a way in for each. The keep stands round the top room, sized for what has to fit on its top floor, with a lower step round it. From 5 paths the keep is larger, and may stand over the ranges at its sides, or its corridors would spill out over long bridges. Lower ranges stand against the curtain wall. Courts are what is left between.
2. **Stairs**, one for each path and climb, chosen floor by floor just before that floor's corridors. If a floor cannot be finished with them, others are tried, and then the floor below is laid out again. They like the outside corners of what is built, and to stand on another stair's tower. On the ground floor and the top floor they stand round the gate hall and the top room in the paths' own order. Otherwise a link between two paths could shut a third one in.
3. **Corridors**, floor by floor (`corridors.ts`). All the paths' corridors on a floor are found at once: they may overlap at first, and shared cells get dearer each round until none are shared. Running beside another corridor costs a little more too, which leaves space between them for rooms. This is how circuit boards are routed ("negotiated congestion").
4. **Junctions, links and side rooms** then hang on those corridors. A junction takes its place on its path's corridor when something needs it, in the topology's order.
5. **The castle's own rooms** (`fillIn.ts`) fill whatever is built and still empty: a great hall, chambers, tower rooms and the wall-walk. Ground that is not built on becomes courts. Each is given one way in, never through the top room, so these rooms add places to explore and no new way round. A part of a floor that nothing reaches gets a stair of its own.

   With `large` or `grand` rooms the routes themselves go through rooms first ([Rooms in sequence](#rooms-in-sequence-routeroomsts)), and there are **no closets** (Ed, 2026-12-26: "One cell is fine for corridors but rooms can feel like closets"). Before the ways in are chosen, a room of one or two cells joins the smallest room of the castle's own beside it, or a great room only if there is no other. With none beside it, it becomes a **bay** of the corridor or room there: part of it, with no wall between and no way through. A destination room so small takes in a chamber instead. What stays small is a tower room with only a corridor beside it (an octagon, 19 m²), and a chamber or two shut in between tall halls, stairs and courts. With `usual` rooms nothing changes, so old recipes keep their castles, closets and all.

A corridor over open air is a **bridge**; one on top of the curtain wall is part of the **wall-walk**.

## Rooms in sequence (`routeRooms.ts`)

With `large` or `grand` rooms a route walks through one room after another, and along corridors in between. Nothing changes in how routes are found. Once a castle is laid out, and before its own rooms fill it, stretches of the corridors become rooms, each with the free cells beside it.

- **About half of the way:** of what a route walks on the level between the gate hall, the stairs and the top room, a little over half is in rooms, and the rest is corridor. Without this it was 2%.
- **They grow along the way:** few cells after a stair (4 or 5), more in between, and most before a destination room or the top room (about 8 with `large`, 12 with `grand`).
- **Where ways meet** there is a room at about half of the junctions, with a door for each way.
- **Doors in line:** a room takes the corridor's own cells, so where a route runs straight, so do the doors from room to room.
- **What stays corridor:** a stretch with fewer than two free cells beside it, so that no such room is a closet; now and then a cell or two for a rest; bridges, wall-walks, and what stands on arches, in a stairwell or in a great tower.
- **Every promise holds**, because a room takes cells of one route or one link only, with at most one place of the topology, and opens no new way between two. It stands for that place or connection (`place`, `connection`), which is how the rest of the castle knows it: `isWayThrough(room)`.
- **Symmetry:** a room is made with its images. In a castle whose wings are free, only the core's corridors get rooms (degree `core`), or those with something built beside them before the wings are raised (`routes`), so its wings have longer corridors.
- A destination room of one or two cells takes free cells beside it first, up to four.
- **Grand rooms take whole stretches** (#213): with `grand`, a room takes up to 8 cells of a stretch, not 2 to 4, and no cell is left between two for a rest. So a way goes through fewer rooms and less corridor: in Foxhall, 2.0 stretches of corridor between two stops on 14 seeds, where large rooms had 2.7.
- **A heist's castle of grand rooms has them on its ways:** its stops are rooms of state larger than any other castle's (`GRAND_STOP_SHAPES` in `layOut.ts`: a great hall of 4 × 5 or 3 × 6, a long gallery of 2 × 6, a library of 3 × 4, a best bedchamber, guard room, games room or study of 3 × 3), and once the layout is cramped as large as other castles' are at first. It has no great hall of its own beside them (`grand.ts`), and what fills the rest is as with `large` (`fillIn`'s `besides`). With all of that it is laid out again for want of its heist no more often than with large rooms: 15 seeds of Foxhall's 56, as with large rooms, and 3 of the first 14 against 5 (`test/foxhallRooms.test.ts`).

In the walkable castle these rooms are lit by the way through them, and are parlours, studies, games rooms, libraries, picture galleries and guard rooms. None is a bath room or a store room ([FURNITURE.md](FURNITURE.md)).

With a **critical route** in the recipe the castle is laid out round the rooms and ways that a heist's plan uses: [CRITICAL_ROUTE.md](CRITICAL_ROUTE.md).

## Grand architecture (`grand.ts`)

Eight dials in the recipe, all off by default. Ed's ruling: "mostly buildable, some magic".

| Property | Values | What it asks for |
|---|---|---|
| `roomSizes` | `usual`, `large`, `grand` | Fewer and larger rooms of the castle's own, some of them crosses, rings, Ls and Ts, and halls up to 3 or 4 floors high |
| `chapel` | `any`, `long` | With `long`, and rooms larger than usual, one destination room beside the paths is laid out as a **long chapel**: three cells wide and four or five long, two storeys high, with an octagon for its apse, or a plain long room of six cells or eight. It has one door, at the end away from the altar. It is the same as the chapel of a [critical route](CRITICAL_ROUTE.md), but only a wish: where it has no space, there is an ordinary room. With a symmetry its images have its shape, and one of them is the chapel. Between four mirrors there is none |
| `greatArches` | 0 to 8 | Blocks of rooms carried on arches over a court or a lower roof |
| `greatTowers` | 0 to 8 | Towers of 4 to 21 cells that rise over the rest of the castle |
| `towerRise` | 1 to 6 | How many storeys they may rise |
| `stairwells` | 0 to 4 | Paths that climb several floors by one open stairwell |
| `descents` | 0 to 3 | The most times any one route goes down a floor on its way to the top; at least one route does it that often |
| `scales` | 1 to 3 | At how many sizes the castle's eight-sided shape repeats |
| `magic` | 0 to 3 | Which rules of building may be broken |

With a symmetry about the middle, or a mirror, grand things come in sets, so there can be more than were asked for, never fewer.

- **Air.** `building.ts` knows two ways for a cell to be built: up from the ground, or from one floor to another with open space beneath. `plan.air` lists every open cell of every floor: the upper storeys of halls and stairwells, and what is under arches and beside the stems of magic towers.
- **Great arches.** A rectangle of cells, 2 to 4 wide and 2 to 9 long, from the third floor or higher, between two supports that are built from the ground up. There is at least one floor of air under it, and the ground below stays a court, a passage or a low room. It carries at least two rooms, and routes may run through it. **No arch is longer than 3 cells (10 m)**: a longer block has a pair of piers at each joint. In castles with large rooms, a hall with rooms over it is listed as an arch too, and has piers only where it is more than 3 cells broad both ways.
- **Great towers.** Each keeps its cells for rooms of its own, from the ground to its top, so no route goes through. It has its own stairs round a landing, which lead to every storey. Some have a solid turret on each corner. With great towers `plan.floors` goes on over the recipe's floors; the top room stays on the recipe's top floor.
- **Open stairwells.** Three cells by three, with a middle that is air all the way up. Each storey's climb is a **flight** over three cells, from a landing at one corner to the next floor's landing at the opposite one. It is a path's own way up, so on the floors between its ends that path has a single place, the landing, where links and side rooms can still hang. The stairwell is one room on each storey; only the lowest has a floor.
- **Descents.** A route climbs to a floor, crosses a little of it, goes down another stair to the floor it came from, walks on there, and climbs again by a third stair. The two extra stairs are spirals a short walk away. It happens at most once from each floor, never down to the ground floor or from the top one, and never on a route in an open stairwell or along a mirror line. Unless one route and its images need more, at most two routes go down from the same floor, since three stairs each leave little space. The number of separate routes stays exact, and so do crossings.
- **Scales.** The grid's octagons with nearly even sides reach 1, 2, 5 and 12 cells out, and each is about 1 + √2 times the one before: that is the width of an octagon with sides of 1. So the wall, 12 cells out, comes again as a keep 5 out, and again as great towers 2 out: eight sides, with an octagon turret over each corner. It needs an eight-sided wall. A single octagon is the smallest size of the same shape.
- **Magic** adds one freedom at each step. 1: arches need no piers, however long. 2: a stairwell may stand in a court with no walls to hold its flights. 3: each great tower carries another of 3 by 3 cells, on a stem of 2 by 2. Nothing else ever stands on nothing but a bridge.

Grand things are put down after the walls and the keep and before the routes, which go round, along and under them.

## Bridges over a river or a gorge (`channel.ts`)

With `siteKind` `river` or `gorge` the castle stands across a **channel**: five rows of cells (17 m) right through its middle, square to the way in through the gate, where there is no ground. It lies where the [terrain](TERRAIN.md) has its river or gorge.

- **Whatever is built over it stands on arches and piers,** as wide and as high as the castle is there: the keep, the ranges along the walls, and the curtain wall itself. Over a river the ground floor is left open to the water, so the lowest rooms are on the second floor. Over a gorge they start on the ground floor.
- **Two arrangements,** and the seed picks one, half the time each (Ed, 2026-12-26: "the seed chooses between the two"). Either the gate is on one bank and the keep on the other, with a great bridge of rooms from the gatehouse to the keep, 3 to 7 cells wide and several floors high, so that every route crosses. Or the keep itself stands on a great bridge, with a foot on each bank. A castle laid out round its middle, or with its shape at several scales, always has its keep on the bridge.
- **`plan.channel`** is there only with a channel. It says which cells it takes, which way it runs, how wide it is, the lowest floor over it and which arrangement it is, and lists each **bridge**: its cells, the rooms on it, whether it goes all the way across, and where its piers stand on the bed. No arch is longer than 3 cells (10 m): a bridge right across has one row of piers in midstream. `plan.air` lists the open ground floor as `overChannel`.
- **The far bank's ground floor** can't be reached at ground level over a river, so it has stairs down from the floors above, and `fillIn` checks that nothing there is an island.
- **What is refused:** a concentric wall, whose bailey would be cut in half; symmetries with a quarter turn or a slanting mirror, but for their outline; and over a river, a castle laid out round its middle, since its hall runs from gate to gate on the ground, or one of fewer than 3 floors.

## The climbing tower (`climbingTower.ts`)

A castle of three or four floors has no window high enough, over a wall bare enough, for a heist's fox to climb to. One whose recipe says `climbingTower: 'one'`, as the campaign's first five do, is given a tower for it (#200). It is built only where somebody of the heist comes in `by a window`.

- **Where:** outside the curtain wall and against it, three cells along the wall (10 m) and two out from it. Where the wall has no flat stretch so long near enough, as in many an eight-sided one, it is two cells along it (7 m). So nothing of the castle is moved, and its three free sides go straight down to the ground with only air before them: three cells before its front, and one at each side. (A narrow one may have a step of the wall beside its back row.)
- **What:** solid stone as high as the wall. On the wall-walk's floor, a chamber with a door to the walk. Over that, a chamber on each floor up to the window's: the third floor in a castle of three (its sill is 9 m up), and the fourth in a castle of four (13 m). With `climbingTower: 'low'` the window is on the third floor however high the castle, and the tower goes on over it; Houndsmoor has that. A spiral stair in one of the back corners joins them. The dressing puts a bare storey on top, with battlements, and one more on the stair (`src/castle/roofs.ts`), so that it stands over the castle beside it. Its front stands up to 2 units outside the castle's footprint.
- **Which stretch of wall:** the nearest on foot to the fox's first stop, no more than 26 cells from the tower's door (32 until 2026-12-27, when Goosemere's first walk was 100 m; it is 57 m now); in a castle with a tower that stop is on the wall-walk's floor, never up another stair (`writeAsk.ts`), and rather near the front, for it to be seen from the road. The road up to the gate bends to its side if the land lets it (`src/castle/approach.ts`): its top can be seen from somewhere on the road in 62 castles of 100, 18 of Mousehold's 20. It is no nearer than 18 m to a gate, not over a river or a gorge, and off the line of the secret passage.
- **When:** last of all, on a plan that is finished, dug and answered. Its rooms, ways and stairs are listed after the others, and `plan.climbingTower` names them. The stair is an octagon, so the four grid squares round it are cut again, and no others.
- **The way on** from its window is kept clear of furniture, but for the middles of the rooms that the heist asked for (`roundStops` in `climbWindow.ts`): those keep the tables and shelves that a player knows them by.
- **If there is no place for it,** `firstHeistPlan` goes on to the next seed's castle. That was so for 0 of 20 seeds of Mousehold, 3 of Belfry Crag, 1 of Houndsmoor, 7 of Goosemere and 3 of Bearbridge.

The window itself is chosen as in any castle (`src/castle/climbWindow.ts`), but only from the tower's highest chamber.

## When no castle is found

The generator counts its corridor searches and stops after 20,000 for one castle, about 4 seconds on the build machine. It counts work rather than time, so a castle comes out the same on a slow phone. It then throws `NoFloorPlan`, whose message says to try another seed, or fewer paths or other rooms, and with anything grand, or less of it. This is rare, and only with many paths: see the pull request for the measured rates.

The walkable castle waits for its plan, so the busiest loops are written for speed: the search for corridors (`corridors.ts`), and the choice of places for arches (`grand.ts`) and stairs (`layOut.ts`). A change that is only for speed must draw the same random numbers in the same order and settle ties the same way, or every seed gets another castle. `test/corridors.test.ts` compares the search with its plain form, kept in `test/helpers/plainCorridors.ts`: a change that is meant to find other corridors changes both.

## Promises, each tested

- Every room can be reached from the gate.
- Everything over the ground stands on something, unless it is a bridge, an arch or magic. No arch is longer than 3 cells without magic, and both ends of it stand on what is built from the ground up.
- The number of separate routes from the gate hall to the top room is exactly what the recipe asks for. It is counted on the plan by a maximum flow, cell by cell and again room by room.
- Without symmetry, the plan joins the places the topology joins, and no others.
- With 2 or more paths and 3 or more floors, one route passes straight above another somewhere. With mirrors this needs more paths (below).
- Each kind of symmetry holds, for as much of the castle as its degree says.
- Recipes from before there were kinds of symmetry and wall shapes still give the same castles (`test/oldCastles.test.ts`).

## Kinds of symmetry (`symmetry` in the recipe)

All of them are symmetries of the sketch grid itself (`src/symmetry/symmetry.ts`). Each is a set of **motions**, ways to move the plan onto itself.

| `symmetry` | What it is | Paths it can have | Paths needed for a crossing |
|---|---|---|---|
| `none` | | 1 to 8 | 2 |
| `mirror` | across the diagonal in through the front gate | 1 to 8 | 4 |
| `axisMirror` | across the axis from the castle's front corner to its back corner | 2, 4, 6, 8 | 4 |
| `halfTurn` | turned by 180° | 2, 4, 6, 8 | 2 |
| `quarterTurn` | turned by 90° | 4, 8 | 4 |
| `twoMirrors` | across both diagonals | 2, 4, 6, 8 | 8 |
| `fourMirrors` | across both diagonals and both axes, so turned by 90° too | 4, 8 | never |
| `eightfold` | turned by 90°, and nearly by 45°; needs an octagonal or concentric wall | 4, 8 | 4 |

**`mirror`** has its mirror line on the diagonal x = y, so that the gate is in the middle of a straight wall. Half the castle is laid out, and the other half is its image. The middle path of an odd number runs along the line itself, so its rooms and stairs stand in a row there.

**All the others are symmetric about the castle's middle** (`layOutRound.ts`). The top room stands in the very middle. The hall runs in from a gate on each image of the front and meets under the top room: straight through with two gates, a cross with four, and an L with the mirror across an axis. The topology thinks up one **sector** (`src/topology/createRoundTopology.ts`), and `Building` does whatever is done to one part to all its images.

- **A route cannot cross a mirror line**, because it would meet its own image there. So there must be two routes on the same side of every line before one can pass over the other. That is geometry, not a limit of the generator.
- **A turn has no such line.** A route only has to keep clear of its images on its own floor, and on the next floor it can pass over them. So a half turn has a crossing with 2 paths, where a mirror needs 4.
- Between four mirrors there is never space for two, so none is promised there. The gate hall, which every route starts in, does not count as passing over a route.
- With two or four mirrors, a path can run along the line in through the gate. Its first stair then stands in the middle of the hall.
- **Refused, with the reason:** numbers of paths that can't be shared out (the table), and other destination rooms that can't. With a turn, rooms come in twos or fours, except that a room in the very middle is its own image. There is space for one of those on each floor between the first and the last.
- A room of the castle's own that lies across a mirror line, or in the middle, has a door on each side. It then joins parts that the topology does not. The number of separate routes stays the same.

### Nearly eightfold

The grid has walls at 45°, but turned by 45° it does not land on itself: only quarter turns take every corner to a corner. So with `eightfold` the quarter turn holds exactly, and the wall, its towers and the keep come as near to an eighth of a turn as the grid allows.

- **The wall**, on the usual footprint, is 12 cells out on the straight sides, with |a| + |b| at most 17 on the slanting ones. Its corner towers are at (±12, ±5) and (±5, ±12), 22.6° off the straight ways out, where a true octagon has 22.5°.
- **A straight side** is the 11 cells from (12, −5) to (12, 5): 17.07 between its corner towers. **A slanting side** is the 8 outer cells from (12, 5) to (5, 12), each one step slantwise from the last, with a cell behind each pair: 16.90. That is 1% shorter.
- **Each side** has a tower at each corner and two between, 24 in all. Turned by 45°, each comes down within 0.4 of another; a tower is 2.4 wide.
- **What gives it away:** the gates are only on the four straight sides, and the slanting walls go in steps.
- With two rings, the inner one is 9 cells out and at most 13 slantwise. Its slanting sides are 12% shorter than its straight ones.
- The keep has eight sides in the same way. With free wings (`core`), corners are cut off the wall as in any other castle.

### Eightfold symmetry in a single cell

A cell that is an octagon has all eight mirrors and turns by itself, exactly: all its sides are 1 long. So whatever is built in one and centred on it, such as a tower, a vault or a spire, can be truly eightfold in any castle. Those cells have the shape `octagon` in `completeCells(plan.floors[0].cuts)`. What breaks it is where the ways through are: the four sides at 45° can each lead to a neighbouring cell, and the four upright and level ones only to another octagon.

## Degrees of symmetry (`symmetryDegree`)

- **`outline`**: the curtain wall and its towers. Everything inside is laid out as if there were no symmetry, and there is one gate.
- **`routes`**: the outline, and everything the topology asks for: hall, top room, destination rooms, corridors and stairs. How high the ranges stand along the wall, and all the castle's own rooms, are free.
- **`core`**: the routes, and everything in the keep, the hall and between them and the gates, on every floor. The wings are free, and one or two corners of their wall are cut off. The routes stay symmetric where they run through the wings.
- **`nearly`**: every cell has the same kind of room on it as its image, but about one in five of the rooms at the ends of the ways has its door in another wall, or a wall across it (`vary.ts`).
- **`full`**: everything.

The generator checks the finished plan against its degree, and tries again if the wings have spoilt the core.

## Shapes of the curtain wall (`curtainWall`, `walls.ts`)

Each goes with every kind and degree of symmetry, except that `eightfold` needs one with eight sides.

- **`square`**: the largest near-square rectangle that fits the footprint.
- **`octagonal`**: with the corners cut off along the grid's axes. The slanting walls go in steps of one cell, with a tower at every other step.
- **`irregular`**: along the edge of the site. `siteEdge(terrain)` measures how far the ground reaches in 72 directions before it has fallen or risen by 2, and `createFloorPlan` takes that as its `edge` option. The wall has the edge's shape, drawn in to fit the footprint, and never comes in further than 68% of the way. A stretch before the gate is always straight. Without an `edge`, one is made up from the seed.
- **`concentric`**: two octagonal rings, with an outer bailey between them, two cells wide (one from 7 paths up). The gate hall reaches in through both. From 4 floors the inner ring is a floor higher. Nothing is laid out in the bailey but its court, and low buildings with a stair up to the outer wall-walk. The bailey takes much of the ground, so with many paths or rooms this shape is refused more often than the others.

## Known limits

- Most cells are chambers, and with `usual` room sizes many are small. A default castle has over 300 rooms and corridors, counting each stretch of corridor.
- There are no roofs. Only great towers rise over the castle.
- A route sometimes crosses a river or a gorge by a narrow bridge of its own, for which the plan has no piers, as for no narrow bridge. The walkable castle gives it some.
- Each grand thing by itself is nearly always possible. Several at once, with a strong symmetry, are often refused: which of them the page gives up with which symmetry and wall, and how often what is left has no plan, is in [CASTLE.md](CASTLE.md#the-castle-where-nothing-is-asked-for). So are castles whose routes go down 2 or 3 times and have 6 or more paths.
- Floors of the curtain wall under its wall-walk are solid.
- The outer ring of a concentric castle with 7 or 8 paths has no way up to its wall-walk, so it has none.
- Recipes with 7 or 8 paths and no symmetry can take a second or more, and are sometimes refused.
