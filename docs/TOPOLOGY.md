# Recipe to topology

The first stage of the [generator](GENERATOR.md): a castle recipe and a seed go in, a topology comes out. `topology.html` draws it. Nothing here knows about the sketch grid.

## The castle recipe (`src/recipe/recipe.ts`)

| Property | Accepted | Default |
|---|---|---|
| `floors` | 2 to 12 | 4 |
| `otherDestinationRooms` (besides the top room, which every castle has) | 0 to 24 | 4 |
| `pathsToTopRoom` | 1 to 8 | 3 |
| `symmetry` | `none`, `mirror`, `axisMirror`, `halfTurn`, `quarterTurn`, `twoMirrors`, `fourMirrors`, `eightfold` ([what each is](FLOORPLAN.md#kinds-of-symmetry-symmetry-in-the-recipe)) | `none` |
| `symmetryDegree` (how much of the castle it holds for) | `outline`, `routes`, `core`, `nearly`, `full` | `full` |
| `curtainWall` (for the floor plan, and ignored by the topology) | `square`, `octagonal`, `irregular`, `concentric` | `square` |
| `roomSizes`, `greatArches`, `greatTowers`, `towerRise`, `stairwells`, `descents`, `scales`, `magic` | [grand architecture](FLOORPLAN.md#grand-architecture-grandts); of these, the topology reads only `stairwells` and `descents` | nothing grand |
| `siteKind` (where the castle stands; for the [terrain](TERRAIN.md), and with a river or a gorge the [floor plan](FLOORPLAN.md#bridges-over-a-river-or-a-gorge-channelts); ignored by the topology) | `valley`, `crag`, `coast`, `river`, `gorge` | `valley` |
| `entrance` | `plain`, `gatehouse`, `moat`, `barbican`, `porch`, `any` ([what each is](ENTRANCES.md)); the topology and the floor plan ignore it | `plain` |
| `grandFeature` (for a heist's castle) | `none`, `great hall`, `great tower`, `cloister` ([grand features](CRITICAL_ROUTE.md#grand-features)) | `none` |
| `machine` (ignored by the topology) | `none`, `spit`, `clock`, `treadwheel`, `waterworks`, `mill`, `lift`, `all` ([MACHINES.md](MACHINES.md)) | `none` |
| `climbingTower` (for a heist's castle; ignored by the topology) | `none`, `one`, `low` ([the climbing tower](FLOORPLAN.md#the-climbing-tower-climbingtowerts)) | `none` |

`readRecipe` fills in what is left out, or refuses the recipe with every reason at once. One floor is refused because the top room would not be above the entrance, and no paths because the top room could not be reached. The upper limits are not a rule of the game: Ed asked for larger ones for the combined demo (2026-12-26), and the generator is tested on every recipe within them. A property it does not know is refused, so that a misspelling is not ignored.

`criticalRoute` is the rooms and ways that a heist's plan asks for, and none by default ([CRITICAL_ROUTE.md](CRITICAL_ROUTE.md)).

**Adding a property:** give it a default that means what castles did before it existed, and every old recipe still reads the same.

**Paths and the mirror.** Mirrored paths come in pairs, except one that lies on the mirror line. So an odd number of paths always has exactly one there, and an even number has none; two separate paths cannot both follow one line. The generator arranges this itself, so three mirrored paths are accepted: one in the middle and two mirrored. The other kinds of symmetry can only have some numbers of paths and rooms, and refuse the rest with the reason.

## The topology (`src/topology/topology.ts`)

Plain data:

- **places**, each on a floor (floor 1 is the ground): the **entrance** (floor 1), the **top room** (top floor), the other **destination rooms**, **junctions** (where paths meet or split: three or four connections) and **waypoints** (where a path goes straight on, such as the foot or head of a stair: two connections);
- **connections** between two places: **level** (on one floor) or **climb** (a stair between a floor and the next, written from its lower end);
- **paths**: the separate paths the recipe asked for, side by side in order, each a list of places from the entrance to the top room;
- **mirror**: each place's mirror image, itself on the mirror line; `null` with any other symmetry, or none;
- **round**, only with a symmetry about the castle's middle: each motion's image of every place, and the **sector**, one place out of each set of images.

## How it is made (`src/topology/createTopology.ts`)

1. The paths run side by side from the entrance to the top room.
2. Each destination room goes on a random floor in one of three ways: **on a path**, which then goes through it; as a **side room**, with one way in; or as a **joining room** between two neighbouring paths, with a way in from each.
3. Two neighbouring paths not already joined on a floor get a plain **link** there one time in three.
4. A path with nothing on a floor gets a waypoint there. Between the ground and top floors it sometimes gets two, so that the path crosses the floor from one stair to another.

With mirror symmetry, whatever is done to one path is done to its mirror image in the same step. With a symmetry about the castle's middle (`createRoundTopology.ts`) only one sector is made this way, and then repeated by each motion. With the degree `outline` the topology has no symmetry at all.

With `stairwells` in the recipe, some paths climb three or more floors by one open stairwell. On the floors between its ends such a path has a single place, the stairwell's landing. `topology.stairwells` says which paths, and from which floor to which.

With `descents`, one path goes down a floor exactly that many times on its way to the top, and the others up to as often. There the path runs: its places on a floor, one or two waypoints on the floor above (`upper`), one or two back on the floor (`lower`), and then its places on the floor above. Nothing hangs on those waypoints. `topology.descents` lists them. The topology page does not ask for descents, and its diagram is not made for them.

Two promises for the floor plan stage:

- **The number of separate paths is exact.** The top room is joined only to the last place on each path. Closing those places cuts it off, so there can never be more paths than were asked for, whatever links there are lower down.
- **Connections on one floor never need to cross.** Neighbouring paths are joined at most once on each floor, and nothing joins paths that are not neighbours.
