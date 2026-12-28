# The castle's entrances

Ed, 2026-12-26: "The entrance to the castle seems strangely flat, any ideas here?" Offered four ideas, he chose all four, for each castle's seed to pick what suits it: a gatehouse, a moat and drawbridge, a barbican with a road up to it, and a grand porch and stair.

`src/castle/entrances.ts` works out what stands before each gate, as plain data, from the finished floor plan alone. So the thread that makes the stone and the one that makes the land agree without a word between them. Only the road has to know the land: `approach.ts` lays it where the land is made, and `ground.ts` shapes the land to all of it. `entranceStone.ts` cuts the stone. Everything is in a gate's own frame: `along` the wall, `out` from it, and 0, 0 in the middle of the gate's edge.

## Which kind

`entrance` in the recipe, `?entrance=` in the address and *Entrance* in the form:

| Value | What it is |
|---|---|
| `any` | The seed decides; the page's own recipe asks for this |
| `gatehouse` | Two round towers forward of the wall, with a vaulted passage between them |
| `moat` | A gatehouse behind a moat, or a dry ditch on rock, with a lowered drawbridge |
| `barbican` | Those, and a walled court beyond the bridge with a gate of its own |
| `porch` | A tall carved porch at the head of a wide flight of steps |
| `plain` | A gate in the flat wall; what a recipe that says nothing gets, so old recipes mean what they did |

With `any`, a castle on a crag or by a gorge, or behind two rings, is a fortress and always has a gatehouse. Of the others 28% have a porch, or 55% if they are symmetric, for those read as palaces. Of the castles with a gatehouse 40% have a barbican, 40% a moat alone and 20% neither. All of a castle's gates have the same kind, and the front one is the largest; only the front one has a barbican.

## Sizes

In grid units, 2 m each. The second number is for gates other than the front one.

| Gatehouse | |
|---|---|
| Passage | 1.8 wide, 2.6 high, 3 (2.4) long, under a ribbed pointed vault |
| Front arch | 1.5 wide, 2.35 high, stepped in three orders |
| Block over the passage | 1.6 lower than the storeys at the gate, from 3.4 to 5.2 high (0.3 lower) |
| Towers | 2.3 (1.9) across, 2.6 (2.16) at the foot, and 1.7 (1.1) higher than the block |

| Porch | |
|---|---|
| Porch | 3.5 wide, 2.3 deep, 5.3 (4.7) to the top of its gable |
| Front arch | 1.9 wide, 2.95 high, stepped in four orders |
| Steps | 10 (8) of 0.16, each 0.3 deep, 6 (4.8) wide |

- **Machicolations:** the battlements of the towers and the block stand out 0.27 on small stones, with dark holes between them.
- **A gatehouse's towers** have pointed roofs inside their battlements in 55% of castles, at the front gate only.
- **The doors** stand straight out along the passage's walls. One portcullis hangs in the gate's own arch as before, and another in the front arch. A porch has no portcullis, and its doors open as the castle's others do.
- **The two torches of each gate** light the passage, or stand either side of the porch's door. The front gate has two iron lanterns outside besides (instead of the torches, and over its open doors, if it is plain); [CASTLE.md](CASTLE.md), *Lanterns*.

| Moat | |
|---|---|
| Reach | From 0.3 to 6.4 from the castle's stone, all round it |
| Wet | 1 deep, with water 0.45 deep, 0.55 below the castle's ground |
| Dry ditch | 2.1 deep |
| Drawbridge | 1.56 wide, 2.9 long |

| Barbican | |
|---|---|
| Court | 8 wide, 5.2 deep, with walls 1.75 high under their battlements |
| Towers | One at each corner, 1.6 across and 2.9 high |
| Gate | The gatehouse's front arch again, in one of its sides |

- **A moat is wet on open land, and dry on a crag, a headland or by a gorge,** where no water would stand. There the ditch is cut across the front only, and runs out at the cliffs on both sides; with more gates than one it goes all round.
- **No lake runs in over it,** nor over the lower ground before a porch: one that would is let down until it stands 0.25 under that ground (`letDown` in `ground.ts`), and keeps what lies deeper as a pond.
- **Nobody is caught in it.** The water is shallow enough to wade, and the banks can be climbed. It only looks deep (`murk`).
- **The drawbridge** hangs on two chains from the front arch and lands on a stone bridge, which crosses the rest of the moat on one arch.
- **The barbican's gate is in its side,** left or right by the seed, so that everybody turns on the way in and sees the gatehouse over the water from there.
- With a moat there is no railed forecourt ([RAILINGS.md](RAILINGS.md)).

## The road

Every entrance but a plain gate has a paved road up to it, 1.9 wide. Its first 15 bend down to two posts. From there it goes on through the castle's [grounds](GROUNDS.md) into the nearest wood, and the player starts near its end, among the trees, looking along it.

The way on past the posts (`carryOn`) is the cheapest over a net of places 1.5 apart: climbing costs most, and it keeps 2 clear of water, the moat and stone, on every side. It goes on for 18 at least, to a place with nine trees within 4.5, and the whole road is never longer than 52, which with the way in is under 40 seconds at the fast pace. With no wood in reach it goes as far towards trees as it may. Bends past the posts are no tighter than 3 to their middle. Trees are cut back only 2.1 from the middle of the road, so that they stand close beside it.

- **It is never under a lake.** Where it goes over water it is a low causeway, its bed 0.2 over the surface. If it cannot climb so high in time, a lake there is let down below it, and a stream is a ford 0.3 deep. Otherwise the bounds that keep the player out of deep water would shut the road off, as they did in one castle in 30 (`test/roadsToTheGate.test.ts`).
- **It bends as far to one side as the land lets it,** up to 58°, for the castle to be seen at an angle. `layApproach` tries 13 ways, and weighs the bend against the ground that would have to be cut or filled, and against water. On the narrow ridge of a crag it goes nearly straight.
- **It climbs with the land, evened out over a few steps.** Where it is steeper than 1 in 5 it has steps, in flights of three or more, none higher than 0.165.
- **The land is shaped to it:** level across for 2.4 either side and a little sunk, then running out to its own height. The grass beside it is worn to earth (`bare`), and no tree stands near it, or between its foot and the gate.

## The wall behind

- A gate is either in a straight wall, or in the face of an octagon with the walls 0.35 further back on both sides (`back`). The stone goes back to the wall in either case, and round the octagon.
- **No window** is behind a gatehouse or a porch, and no ivy, arrow slit or banner (`wallCoveredTo`).
- **The sky's light** is worked out with the entrance in it (`fillsStorey`), so a passage is dark.
- No grass stands under it (`isUnderEntrance`).

## The ground

The steps need lower ground at their foot. `groundFall` says how far the land falls before a porch: by 1.6 (1.28), beginning 1.2 before the steps do, so that it is always under them. The low ground is 12 wide and 7 deep, and runs out into the land over 7 more. `ground.ts` takes it from the levelled land.

A moat is cut by how far each place is from the castle's stone (`moatDepth`). On open land the ground is level past its far bank, so that the water has a bank to stand against.

## Known limits

- The gatehouse's rooms are solid: its slits lead nowhere, and nobody can go up its towers.
- The drawbridge moves only in a castle with the treadwheel ([MACHINES.md](MACHINES.md)). The barbican's battlements can't be reached.
- The land has a point every 1.25, so the edge of the water is not quite straight.
- On a river's site the moat has nothing to do with the river: the castle does not know rivers yet ([FLOORPLAN.md](FLOORPLAN.md)).
- The blueprint doesn't show entrances.
