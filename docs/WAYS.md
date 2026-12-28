# The kinds of ways

Ed, 2026-12-27 ([issue #273](https://github.com/edsaperia/castle/issues/273)): "they all walk sometimes; fox sneaks and balances and climbs, mouse goes through pipes and cracks, dog makes paths with strength. Bat glides, swings, rappels, parkours."

A way from one stop to the next is made of **stretches**, each of one **kind**. All that is not walked goes by a **passage**: a beam, a ledge, a pipe, a weak wall, a roof.

| Kind | Whose | Told as |
|---|---|---|
| `walked` | everybody's | as ever, by doors and stairs |
| `crept` | Fox | "We creep round by the wall behind the guard on the left" |
| `balanced` | Fox | "We balance along the beam ahead on the left" |
| `climbed` | Fox | "We climb the ivy straight ahead" |
| `crawled` | Mouse | "We crawl in at the crack in the skirting on the right" |
| `forced` | Dog | "We break through the cracked wall straight ahead" |
| `over` | Bat | "We go over by the hall's roof behind us" |

**No heist asks for a passage yet:** every way is walked. Of the makers there is one, `balanced` (`src/floorplan/balanced.ts`): beams over tall halls and ledges along outside walls. Asked of the first castles that a heist has (seeds 100 to 120, one of which could not be asked), a beam alone was on no way of Fox's in the 11 tried, for they stand where nobody is going; with ledges, 11 of 20 castles have a way for Fox by one, and it is often shorter than on foot. Neither is built in stone yet.

## From the ask to the words

1. **The ask** (`CriticalWay.kinds`, `src/recipe/criticalRoute.ts`): the kinds a way is to have besides walking, in order. They are only a wish. `notTheirs` (`src/heist/ways.ts`) says if one is asked of somebody who does not do it (`KINDS_OF`).
2. **The castle** (`FloorPlan.passages`, made in `src/floorplan/passages.ts`): each `Passage` has its kind, what it is called, the cell at each end, and the line between them. The makers are run only for the kinds that the heist asks for, so every other castle stays as it was.
3. **The answer** (`plan.critical.ways`): the shortest way by those passages, if it passes no more than `mostRooms`. `stretches` says which passage is taken, and after which of its `rooms`. `without` says which kinds it has not, and why. That way is then walked, or goes by the others.
4. **The graph** (`NavGraph.passages`, `src/guards/navigation.ts`): the places along each passage are in it, joined to nothing, so no guard goes there, and nobody is sent there who did not ask. `withPassages` (`src/heist/route.ts`) joins them for whoever goes by them.
5. **The plan** (`PlanRoute.stretches`): from which place of the path to which, in what kind, by which passage. It is left out where all is walked; `stretchesOf` gives it either way. `checkPlan` checks that they make up the whole way, that each passage is there, and that its kind is one of theirs.
6. **The words** (`src/heist/guide.ts`, `words.ts`): the line for the room it begins in, and its part of the way in one sentence. The verbs are `GONE_ALONG` in `src/heist/ways.ts`, and the rest is the passage's own `called`.

## Adding a passage

1. Write a maker (`PassageMaker`): it looks at a finished plan and gives every passage of its kind that there is a place for. Put it on a line in `PASSAGE_MAKERS`.
2. Draw it, as a feature that reads `plan.passages`.
3. Play it: `stretches` says when the way comes to it.
4. Have a heist ask for its kind, in `src/heist/writeAsk.ts`.

## Not there yet

- **The mouse door is no passage.** It was tried as one of the kind `crawled`, chosen from the castle's answer: a door on Mouse's way that another of the crew goes through after her. In the seven campaign castles, seeds 1 to 6, none of Mouse's 56 ways shares a step with anybody else's, for the castle gives each of them rooms of their own. So it is made by the plan's link instead, which sends her to it ([HEIST.md](HEIST.md)).
- **What Dog breaks open** is no way for anybody else afterwards: a passage is taken only by a way that asks for its kind. Where there is a doorway she breaks open what shuts it, and then it is one for everybody ([RAM.md](RAM.md)).
- **After a wrong turn** the way is found again on foot. Whoever has gone along a passage within a room is still told of it until they leave that room.
- **Whoever begins a way elsewhere** than the castle thought, such as the first of a round, goes by a passage only if that makes the way at most half as long again (`WORTH_GOING_ROUND`).
- **The blueprint** draws no kind in a line of its own.
