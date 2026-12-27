# A castle built round a critical route

Ed, 2026-12-27: "The heist decides the critical route(s), the generator fills in the rest." A **critical route** is the rooms and ways that one of the crew uses in a heist's plan, in order. The plan is written first and asks for them; the castle is made round them, and says which it could give. Without an ask every castle is the same as before.

## The ask (`src/recipe/criticalRoute.ts`, the recipe's `criticalRoute`)

- **Stops**, in order, each somebody's (`who`): what its room is for (`purpose`), how high it is (`ground`, `low`, `high`, `top`), whether it is to be the castle's only one (`isOnly`), and whether the plan can do without it (`rank`: `must` or `would like`).
- **A way in** (`wayIn`) at the first stop of one who doesn't come by the gate (Ed, 2026-12-27: "Each gets their own way in."). It decides what the room is:
  - `over the wall`: the nearest stretch of the wall-walk. The way on is down or up, as high as the wall is.
  - `by a window`: a room on one of the high floors with a wall to the open air. The dressing then chooses the window itself, which can be another room's ([MINIGAMES.md](MINIGAMES.md), *The open window*), and `walksOf` has the way on from there.
  - `from above`: a room on one of the high floors, of the purpose asked for, with a wall to the open air.
  - `in a chest`: a store room on the ground floor, by a court if it can be, with a chest in it.
  - `underneath`: the cellar that the secret passage leads from, with the wall it is in as the `entry` ([UNDERGROUND.md](UNDERGROUND.md)). Not given where the castle has none.
- **Rounds** (`round`, from 1): after each the whole crew leaves or goes on deeper (Ed, 2026-12-27). The castle doesn't choose how deep a round goes: the stops' heights do.
- **A dungeon** (`dungeon`), for whoever is caught ([UNDERGROUND.md](UNDERGROUND.md)). A stop can be for the `dungeon` too, such as to spring somebody: it is the gaoler's room, wherever the castle has it, so a way to it or from it climbs as it has to.
- **Ways** from a stop to the same one's next: whether it climbs, the most things that may be passed (`mostRooms`), and perhaps a `second` way.

- **Places** (`places`), each asked for by what it is: a `crossing`, where the ways of two of the crew meet, or a castle's grand feature ([issue #213](https://github.com/edsaperia/castle/issues/213)). `by` says who comes there, in order: a stop of theirs is `at` it, or their way `from` one stop `to` the next leads through it. `least` is what it has to offer. **Nothing lays one out yet:** the ask is read, and answered as not given.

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
- **`forks`**: each room on a way with more than one way on, with the door to take and the doors not to. What stands by them can tell which is which.
- **`waysOut`**: for each of the crew and each round, the shortest way out from their last stop of it: by the gate, over the wall where somebody came in there, or by the window that they came in by.
- **`places`**: each that was asked for, given only if everybody who was to come there does: its rooms, the door that each comes in by and leaves by, and what it `offers`. Left out where none was asked for.
- **`meetings`**: rooms between the paths of two of the crew, on the floors that both walk.

A room's id is its id in `plan.rooms`. In `storeys.plan`, which has each open stairwell as one room, `critical` has that room's id too.

The dressing lets nothing stand on the ways and the ways out (`walksOf`, `src/castle/askedRooms.ts`): they can go through any room, and not only those that a path of the plan goes through.

The plan can't know whether a room's furniture fitted. `nameRooms` (`src/heist/places.ts`) reads that from the finished castle.

## Known limits

- A castle that is symmetric about its middle gives only the gate, the crown, courts and bare ways, since none of its paths is anybody's own. A mirrored one has paths for half as many of the crew. A stop's mirror image is an ordinary room.
- Two stops on one floor are often one stretch of corridor apart.
- Rooms for two of the crew to meet in are there by chance, and there are few.
- With an ask, a castle may have fewer open stairwells and ways down than its recipe says.

## Grand features

Each of the campaign's castles is to have one thing to be remembered by, with the heist going through it (#213). The recipe's `grandFeature` names it. So far there is one, `great hall`, which Houndsmoor has.

1. **The ask** (`placeFor` in `src/heist/writeAsk.ts`) has one of its stops there, with something to take: the one that is for a great hall already, or else the deepest that is not high up. It says so as a *place* (`CriticalPlace`), whose `by` names that stop.
2. **The topology** hands on what the stop's room is to be (`Place.stop.is`).
3. **The floor plan** lays that room out in the feature's own shapes (`FEATURES` in `src/floorplan/layOut.ts`), the largest that has a place: a hall of 15 to 21 cells, two storeys high, or three where a floor is left over it. Where none has a place, it is a stop's usual room. It is a `greatHall` in the finished plan, so it is vaulted, furnished and lit as one.

Of 20 castles of Houndsmoor, 20 have the hall and in all of them somebody's way goes there; in 6, two of the crew's do. The others' halls, on no route, were passed in 3 of 20.
