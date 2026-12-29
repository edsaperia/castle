# A castle built round a critical route

Ed, 2026-12-27: "The heist decides the critical route(s), the generator fills in the rest." A **critical route** is the rooms and ways that one of the crew uses in a heist's plan, in order. The plan is written first and asks for them; the castle is made round them, and says which it could give. Without an ask every castle is the same as before.

## The ask (`src/recipe/criticalRoute.ts`, the recipe's `criticalRoute`)

- **Stops**, in order, each somebody's (`who`): what its room is for (`purpose`), how high it is (`ground`, `low`, `high`, `top`), whether it is to be the castle's only one (`isOnly`), and whether the plan can do without it (`rank`: `must` or `would like`).
- **A way in** (`wayIn`) at the first stop of one who doesn't come by the gate (Ed, 2026-12-27: "Each gets their own way in."). It decides what the room is:
  - `over the wall`: the nearest stretch of the wall-walk. The way on is down or up, as high as the wall is.
  - `by a window`: a room on one of the high floors with a wall to the open air. The dressing then chooses the window itself, which can be another room's ([minigames/climb.md](minigames/climb.md), *The open window*), and `walksOf` has the way on from there.
  - `from above`: a room on one of the high floors, of the purpose asked for, with a wall to the open air.
  - `in a chest`: a store room on the ground floor, by a court if it can be, with a chest in it.
  - `underneath`: the cellar that the secret passage leads from, with the wall it is in as the `entry` ([UNDERGROUND.md](UNDERGROUND.md)). Not given where the castle has none.
- **Rounds** (`round`, from 1): after each the whole crew leaves or goes on deeper (Ed, 2026-12-27). The castle doesn't choose how deep a round goes: the stops' heights do.
- **A dungeon** (`dungeon`), for whoever is caught ([UNDERGROUND.md](UNDERGROUND.md)). A stop can be for the `dungeon` too, such as to spring somebody: it is the gaoler's room, wherever the castle has it, so a way to it or from it climbs as it has to.
- **Ways** from a stop to the same one's next: whether it climbs, the most things that may be passed (`mostRooms`), and perhaps a `second` way.

- **Places** (`places`), each asked for by what it is: a `crossing`, where the ways of two of the crew meet, or a castle's grand feature ([issue #213](https://github.com/edsaperia/castle/issues/213)). `by` says who comes there, in order: a stop of theirs is `at` it, or their way `from` one stop `to` the next leads through it. `least` is what it has to offer. See *Crossings* and *Grand features*.

The heist's own stops (`src/heist/ask.ts`) are these, with what is to be picked up there, which the generator hands back. An ask that makes no sense, such as a way to a stop that is not there, is refused with the recipe. One that is only too much is not.

## How the castle is made round it

1. **Floors** (`src/topology/criticalStops.ts`). *Low* and *high* are the lower and the higher half of the floors between the ground and the top. Each stop gets the floor of its height that makes the climbs as asked and is nearest to the stops before and after it.
2. **Topology.** Each of the crew has one of the castle's separate paths. Their stops are destination rooms on it, in the order they are passed going up. A **chapel**, a **bath room** and a **best bedchamber** stand beside the path, with one door. Nothing else is hung on the part of a path that somebody walks. A second way is a link to the next path before the one stop, and one back after the other. Open stairwells and ways down again go to paths that nobody has, if there are any.
3. **Floor plan** (`placeStop` in `layOut.ts`). A stop is six cells or more where they fit. A chapel is three cells wide and four or five long, two storeys high, with an octagon for its apse, and is entered at the other end; or else a plain long room. Great halls are two storeys high too, and kitchens and stables stand by a court if they can. The next stair up is near. None of the castle's own rooms opens from a stop. The wall-walk opens from the path of whoever comes over the wall, or from a room beside it, where they touch.
4. **Dressing** (`src/castle/askedRooms.ts` and those who use it). The room is furnished for its purpose. It keeps some walls without windows, and has no balcony and mostly no fireplace, for its shelves, racks or pictures. No other room is made what is to be the only one: it is a parlour or a picture gallery instead. A castle may still have other great halls, on other floors.

Some stops are not rooms of their own, but are found on the finished plan: the **gate hall** and the **crown room**, the nearest **court**, the **wall-walk**, the **dungeon**, and a **way**, which is a room on its floor near the stops before and after it.

## What can't be given

The ground floor takes no more than about four stops. If no castle is found with everything in two tries, stops are given up after each further try, one, then two, then four: the *would likes* first, from the last one on, and the *musts* last. A castle that lacks a *must*, such as an open wall for one from above, is tried up to four times. With no stops left it is the castle without. So there is always a castle where the recipe has one.

## The answer (`plan.critical`)

- **`stops`** and **`ways`**: each that was asked for, once: given, with its rooms, or not, with the reason. A way in over the wall, by a window or from above has its `entry`: the cell they come to, and the open one beyond its edge. From above there is nearly always a large window there, unless a roof stands close against it. `passed` counts the things between two stops: rooms, stairs, and stretches of corridor, however many cells or pieces long.
  Whoever doesn't come by the gate keeps out of its hall, but where every other way is longer than was asked.
- **Kinds of ways:** a way can be asked to go by a beam, a pipe or a roof, and the answer says where it does ([WAYS.md](WAYS.md)).
- **`forks`**: each room on a way with more than one way on, with the door to take and the doors not to. What stands by them can tell which is which.
- **`waysOut`**: for each of the crew and each round, the shortest way out from their last stop of it: by the gate, over the wall where somebody came in there, or by the window that they came in by.
- **`places`**: each that was asked for, given only if everybody who was to come there does: its rooms, the door that each comes in by and leaves by, and what it `offers`. Left out where none was asked for.
- **`meetings`**: rooms between the paths of two of the crew, on the floors that both walk.

A room's id is its id in `plan.rooms`. In `storeys.plan`, which has each open stairwell as one room, `critical` has that room's id too.

The dressing lets nothing stand on the ways and the ways out (`walksOf`, `src/castle/askedRooms.ts`): they can go through any room, and not only those that a path of the plan goes through.

The plan can't know whether a room's furniture fitted. `nameRooms` (`src/heist/places.ts`) reads that from the finished castle.

## Crossings

A **crossing** is a room where one of the crew has a stop and another of them comes on a later beat, so that what the first does there can matter to the second ([issue #94](https://github.com/edsaperia/castle/issues/94)). The heist asks for them only if its recipe has `crossings` (0, 1 or 2; `&crossings=1` in the address), and none is asked for by default; of the campaign's castles, Bearbridge and Owlscar ask for one, for Dog's push ([PUSH.md](PUSH.md)). Goosemere's is its cloister, where Mouse stops the fountain and another of them comes after her ([heist/guards.md](heist/guards.md), *The fountain stopped*); it asks for no other, and if it is asked for one (`&crossings=1`) Mouse has no water to turn, for few heists have beats enough for both. Foxhall asked for one too, until #350: with it, its castles more often had no window to climb to, and it took twice as long to plan. A castle's own machine comes before its crossing: where a heist's castle with both has fewer machines than it asks for, it is planned again without crossings, and is so if that has more (`planFor`, `createCastle.ts`). Whether it has them is told from its plan, by each machine's `canBe` (`makers.ts`), with nothing dressed. Its mill (`millFor`) takes the stop of Dog's that leaves her another for the crossing, where one does.

- **Who and where** (`crossingsIn`, `src/heist/writeAsk.ts`). Dog is first and Mouse or Bat second where the turns allow it, and the order of turns after the first is chosen so that they mostly do. Best is one room for a stop of each, a **shared stop**, for it makes nobody's way longer; else a room of the first's that the second's way leads through, on a way that the plan walks as it is given: not from where they come in, which the castle may change, nor to the first stop of a round, which begins where the last one ended. The room is what the second's stop is, and what there is to take there is theirs.
- **Topology** (`crossingsOf`, `createTopology.ts`). The paths of the two are made neighbours. The room stands on the second's path, and a junction on the first's path has a door to it.
- **Floor plan** (`placeStop`, `layOut.ts`). The room is a rectangle of whole tilted squares, 3 by 3 at the least, with arcades between, if one fits, near the first's path. If no castle is found with the places in it, it is tried again without those that are only a wish (a grand feature is a must), and no stop is lost for one.
- **Room for a puzzle** (`wants`). Where Dog has the first stop, the place wants six squares off everybody's way, to put things aside in, and a clear floor. The room is then 4 by 4 or 3 by 5 squares if there is space, or else 3 by 4, or 3 by 3. Where both of them stop there it is a study, for that is furnished along its walls: whoever had the study has this one's room instead. Its desk, with something to take on it, stands with its shelves in one end, the furthest from every door (`squaresToClear`, `src/castle/askedRooms.ts`), so that the second of them walks right across the room for it. Nothing else stands on the squares. If the desk and a bookshelf don't fit in that end, or there are fewer than two squares to spare, it is furnished as any other room. In 2 castles of 65 even that finds no place for a desk: Bearbridge 4 has one bare table there, and Owlscar 10 nothing.
- **The answer.** The door that each comes in by and leaves by, and what the room `offers`: its cells, its squares, how many storeys high it is, whether it is open to the sky or over water, and the rooms with a gallery over it (`overlookedFrom`).
- **The plan** (`Plan.places`, `src/heist/plan.ts`). A place is in it only if the beats go there, each in turn; `checkPlan` checks it. A place names no minigame, only what it offers. With it are the squares that are on nobody's way in the plan as it came out, ways out among them (`aside`), and those with nothing solid on them as the castle was furnished, an open door's leaf included (`clear`).

- **In a grand feature** (`sharedPlaceFor`, `writeAsk.ts`). With `crossings`, a castle's grand feature is a stop of two of the crew, one after the other, where their turns allow it. What there is to take there is left for the second, who can be whoever was sprung. A great hall is then the crossing, for it has the squares. A bell tower has turrets at its corners and a cloister's walk is one square wide, so there a room of squares is asked for as well, and in Goosemere that room comes first: Dog's push needs it.

- **Looked down into.** With the recipe's `overlooks` (0 or 1, `&overlooks=1`; it does nothing without `crossings`), Fox is to see the room where Dog has a stop from above. The place says so (`overlookedBy`), and it is only a wish. The room is then two storeys high where there is space, the room of a stop of Fox's on the floor above is laid beside its upper half (`TO_LOOK_DOWN`, `layOut.ts`), and a gallery hangs in the hall with a door from it (`addWalkways`), whatever the recipe's `walkways`. The plan has it as `overlooked`: who, from which room, and in which beat, which can be before Dog's or after.

A mirrored castle, or one symmetric about its middle, has none.

In 60 castles of each: Goosemere had its crossing in 60, Bearbridge in 53, Owlscar in 59 and Foxhall in 59, with no stop lost. The heists' walks, counted over the different castles that the seeds gave, are 492 m before and after in Goosemere, 412 and 434 in Bearbridge, 387 and 394 in Owlscar, 537 and 540 in Foxhall.

In 20 castles of each with its grand feature, two of the crew stop in the feature in 10 of Belfry Crag's, 8 of Houndsmoor's and 5 of Goosemere's, and Goosemere has a room for a crossing besides in all 20. The walks are 361 m before and 337 after, 446 and 445, 664 and 618. Belfry Crag is small and pays for it: it loses three beats in its 20 castles, and in two of them a round has nothing to take.

Fox looks down into Dog's room in 6 of 20 castles in Goosemere, 12 in Bearbridge, 12 in Owlscar (7 before its stairwell and its climbing tower) and none in Foxhall, whose stops for Fox are floors above Dog's. It takes a tenth to a fifth longer to plan in the first two.

With Dog first and the room for a puzzle, counted over the 65 different castles that 20 seeds of each gave: a crossing in 17 of 17 in Goosemere, 16 of 18 in Bearbridge, 15 of 18 in Owlscar and 7 of 12 in Foxhall. Of those 55, 50 have 15 squares or more.

## The mill

A castle by a river whose recipe has `machine: 'mill'` (Bearbridge) is asked for a room for it: the place `mill`, at a stop of Dog's on the ground floor (`millFor` in `src/heist/writeAsk.ts`). If hers had something to take, or its round has little else, there is something on the miller's chest. No round has all that it has to take on the ground floor.

`FEATURES.mill` in `layOut.ts` lays it on the bank that the gate is on, for on the ground there is no way over the river: up to three cells by three, and four at the least. One of its walls is on the water, whole, with floor two cells deep behind it for the stones and the hoist, and a cell to one side for the hand wheel. Before that wall three cells along the bank and two out stay open to the sky on every floor (`openRiverBefore`), whatever was to be built over them. Symmetry gives way there. With everybody's first stairs on that bank too, what else is on the ground is given up before the mill is (`isInMillsWay` in `createFloorPlan.ts`).

Of seeds 1 to 80, 79 have it, all with the hoist and the hand wheel, and in each of 1 to 20 Dog can stop it.

## Known limits

- A castle that is symmetric about its middle gives only the gate, the crown, courts and bare ways, since none of its paths is anybody's own. A mirrored one has paths for half as many of the crew. A stop's mirror image is an ordinary room.
- Two stops on one floor are often one stretch of corridor apart.
- Where no crossing is asked for, rooms for two of the crew to meet in are there by chance, and there are few.
- With an ask, a castle may have fewer open stairwells and ways down than its recipe says.

## Grand features

Each of the campaign's castles is to have one thing to be remembered by, with the heist going through it (#213). The recipe's `grandFeature` names it, and the heist then always has one stop in it (`placeFor` in `src/heist/writeAsk.ts`), which the ask says as a *place* (`CriticalPlace`) whose `by` names that stop.

| `grandFeature` | In | The stop is for | What its room is | Of 20 castles |
|---|---|---|---|---|
| `great hall` | Houndsmoor | the great hall, with something on the long table to take | 15 to 21 cells, two storeys high, or three where a floor is left over it; a `greatHall` like any, so vaulted, furnished and lit as one | 20; two of the crew go through it in 6 |
| `great tower` | Belfry Crag | the bell tower | three cells by three with a turret at each corner, open from the stop's floor to `towerRise` storeys over the castle's top floor, under a timber ceiling | 20, one of them with a small room in the tower's place; two of the crew in 2 |
| `great kitchen` | Mousehold | the kitchen, with the silver jug to take | on the ground floor, one storey high, up to four cells by three (12 cells in 18 castles of 20). It is laid first, and the great hall over it: over two cells of it or more in 18, with a wall that both have in the same 18. What the hall has no place for, or only one that nobody can reach, is on another of the kitchen's tables, and its scene there (4 of 20) | 20 |
| `hall over water` | Bearbridge | the great hall, with something on the long table to take | over the river, on the lowest floor that there is over it, two storeys high and up to seven cells by three. Six of its cells at the least are over the water, and mostly 12 to 15. It is never Dog's stop, for hers is the mill | 20 (80 of 80) |
| `cloister` | Goosemere, with `cloisters: 1` | the cloister's walk | the nearest cloister that can be reached, found on the finished plan as a court is | 20; two of the crew in 1 |
| `stairwell` | Owlscar, 3 to 5 storeys; Foxhall, 5 to 7 | nobody: it is on a way | an open stairwell, three cells by three, on the path of one of the crew (`climbOfCrew` in `src/topology/createTopology.ts`) | 20 of each; walked by the beat itself in 19 and 18 |

- **Which way, for a stairwell** (`stairwellFor`): one that goes up from a low floor to a high one, or down from a high one to the ground, and is not the first beat of a later round, for that begins where the last round ended. Its lower stop is then as low as its height allows and its upper one as high, and there is no stop between. If nobody has such a way, another order of turns is taken. With a lift in it, the way is Dog's or else Fox's, and has another scene of its round before it, for Mouse sets the lift going ([MACHINES.md](MACHINES.md)). The answer names its landings, floor by floor, and is given only if the way goes by all of them.
- **Which stop:** the one that is for it already, or else the deepest at a height that suits it; but in a bell tower with a clock, Mouse's in the first round, for she mends it ([MACHINES.md](MACHINES.md)). It always has something to take, which is nowhere else in that heist (`GRAND`): one sort of thing in the hall; another in the tower and another in the cloister, which the castle's own loot then takes the place of, or the next on the list where another room has that. It lies on a desk, or a reading table, or in the cloister a console table (`src/castle/chambers.ts`, *bell tower* and *cloister*).
- **A hall and a tower** are laid out with the floor's other rooms, in their own shapes (`FEATURES` in `src/floorplan/layOut.ts`), the largest that has a place; where none has, it is a stop's usual room. The topology hands on what the room is to be (`Place.stop.is`).
- **The tower's storeys over the top floor** are not in the plan's floors, as the crown room's second one is not: the room says so (`rises`), and the dressing builds them. Three bells hang in it (`src/castle/features/bells.ts`), and nothing else: no banner, chandelier, painting or shield over its first storey, and torches on its walls instead (Ed's coordinator, 2026-12-27: "the bells are what one looks up for"). Their ropes are `src/props/bellRope.ts`.
