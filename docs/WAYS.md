# The kinds of ways

Ed, 2026-12-27 ([issue #273](https://github.com/edsaperia/castle/issues/273)): "they all walk sometimes; fox sneaks and balances and climbs, mouse goes through pipes and cracks, dog makes paths with strength. Bat glides, swings, rappels, parkours."

A way from one stop to the next is made of **stretches**, each of one **kind**. All that is not walked goes by a **passage**: a beam, a ledge, a pipe, a weak wall, a roof.

| Kind | Whose | Told as |
|---|---|---|
| `walked` | everybody's | as ever, by doors and stairs |
| `crept` | Fox | "Creep round by the wall behind the guard on your left" |
| `balanced` | Fox | "Balance along the beam ahead on your left" |
| `climbed` | Fox | "Climb the ivy straight ahead" |
| `crawled` | Mouse | "Crawl in at the crack in the skirting on your right" |
| `forced` | Dog | "Break through the cracked wall straight ahead" |
| `over` | Bat | "Go over by the hall's roof behind you" |

**Three kinds have a maker:** `balanced` (`src/floorplan/balanced.ts`), beams over tall halls and ledges along outside walls; `crawled` (`src/castle/crawled.ts`) and `forced` (`src/floorplan/forced.ts`), below. A heist asks for Mouse's alone, and only with the recipe's `ownWays` (`&ownways=1`), which no campaign castle has yet: Fox's has no minigame that is played along a passage (`goesBy`). Asked for on each of Fox's ways, 9 castles of 20 in Goosemere, 15 in Bearbridge, 14 in Owlscar and 9 in Foxhall have a way by a beam or a ledge, but it is seldom where he is going, and mostly longer.

## Inside the walls (`crawled`)

The hollow walls are the castle's own ([WALLS.md](WALLS.md)). The maker gives the shortest way through them, for each two rooms of a floor that have no door from one to the other, that is 7 to 28 m long and has two corners or more where Mouse can go wrong. There are 80 to 550 in a castle, found in about 50 ms, and only those that somebody's way goes by matter to the rest (`crawlsOf`):

- **The dressing** leaves their walls whole: no grille and no blind door is set into them. The mouseholes of the two rooms are in the walls that the way begins and ends in, as near their middle as can be, and furniture keeps off the floor before them.
- **The minigame** *Inside the walls* is played along it, from the one hole to the other.

Mouse has one in 16 of 20 castles in Goosemere, 16 in Bearbridge, 18 in Owlscar and 15 in Foxhall, 10 to 28 m long. The crew's walks are 2 to 9% longer for it.

## The weak wall (`forced`)

Two rooms side by side on a floor, indoors, with a wall between them and no door in it. The maker gives one wall for each such two, the widest, where:

- the wall is 2 m wide or more, and there is 2.5 m of floor straight before it on either side, to run up in and to come through to;
- by doors, stairs and galleries it is 30 m or more from the one side to the other;
- neither room is a stair, out of doors, the crown's or a cell of the dungeon.

`line` is the run: it begins 2.5 m before the wall and ends 2.5 m past it, with the wall in its middle.

There are 31 to 187 in a castle, found in 8 to 19 ms. Asked for on each of Dog's ways, 72 of 87 ways take one: 19 castles of 20 in Goosemere, 12 in Bearbridge, 14 in Owlscar and 16 in Foxhall. In 7 of those there was no way at all without it, in 11 it passes fewer rooms than walking, in 7 as many, and in 47 more.

**No heist asks for it yet**, and nothing draws or plays it. Whoever does that also keeps the dressing off it, as `crawlsOf` does for Mouse's walls: no blind door, picture or furniture on the wall or in the run, on both sides. A wall that Mouse crawls inside (`crawlsOf(storeys).walls`) must not be broken.

## From the ask to the words

1. **The ask** (`CriticalWay.kinds`, `src/recipe/criticalRoute.ts`): the kinds a way is to have besides walking, in order. They are only a wish. `notTheirs` (`src/heist/ways.ts`) says if one is asked of somebody who does not do it (`KINDS_OF`).
2. **The castle** (`FloorPlan.passages`, made in `src/floorplan/passages.ts`): each `Passage` has its kind, what it is called, the cell at each end, and the line between them. The makers are run only for the kinds that the heist asks for, so every other castle stays as it was.
3. **The answer** (`plan.critical.ways`): the shortest way by those passages, if it passes no more than `mostRooms`. `stretches` says which passage is taken, and after which of its `rooms`. `without` says which kinds it has not, and why. That way is then walked, or goes by the others.
4. **The graph** (`NavGraph.passages`, `src/guards/navigation.ts`): the places along each passage are in it, joined to nothing, so no guard goes there, and nobody is sent there who did not ask. `withPassages` (`src/heist/route.ts`) joins them for whoever goes by them.
5. **The plan** (`PlanRoute.stretches`): from which place of the path to which, in what kind, by which passage. It is left out where all is walked; `stretchesOf` gives it either way. `checkPlan` checks that they make up the whole way, that each passage is there, and that its kind is one of theirs.
6. **The words** (`src/heist/guide.ts`, `words.ts`): the line for the room it begins in, and its part of the way in one sentence. The verbs are `GONE_ALONG` in `src/heist/ways.ts`, and the rest is the passage's own `called`.

7. **The minigame** (`src/heist/ownWays.ts`): before any other is placed, each such stretch gets the one whose `goesBy` is its kind, along that very passage (`asked.along`, `src/heist/games/game.ts`). Where there is none, or it has no place in the castle as furnished, or that kind is in the heist already, the way is walked after all and told so.

## Adding a passage

1. Write a maker (`PassageMaker`): it looks at a finished plan and gives every passage of its kind that there is a place for. Put it on a line in `PASSAGE_MAKERS`.
2. Draw it, as a feature that reads `plan.passages`.
3. Play it: give its minigame the kind as `goesBy`, and have its `place` use `along`.
4. Have a heist ask for its kind: a line in `ASKED_OF`, in `src/heist/ways.ts`.

## Not there yet

- **The mouse door is no passage.** It was tried as one of the kind `crawled`, chosen from the castle's answer: a door on Mouse's way that another of the crew goes through after her. In the seven campaign castles, seeds 1 to 6, none of Mouse's 56 ways shares a step with anybody else's, for the castle gives each of them rooms of their own. So it is made by the plan's link instead, which sends her to it ([HEIST.md](HEIST.md)).
- **What Dog breaks open** is no way for anybody else afterwards: a passage is taken only by a way that asks for its kind.
- **After a wrong turn** the way is found again on foot. Whoever has gone along a passage within a room is still told of it until they leave that room.
- **Whoever begins a way elsewhere** than the castle thought, such as the first of a round, goes by a passage only if that makes the way at most half as long again (`WORTH_GOING_ROUND`).
- **The blueprint** draws no kind in a line of its own.
