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
| `over` | Bat | "Over the battlements on the left, and our bat glides down" |

**Every heist asks for `balanced` on Fox's ways** (`OWN_WAYS`, `src/heist/writeAsk.ts`), and the rest of a way is walked. It is only a wish: no castle is passed over for want of it. Mouse's way inside the walls (`crawled`) is asked for with the recipe's `ownWays` (`&ownways=1`), which Goosemere has. So is Dog's weak wall (`forced`). Neither is asked for on a way to Goosemere's cloister, where one has the pipes to turn and the other the fountain's guard to pass, for a beat has one minigame. Bat's (`over`) is not asked for: it is found in the castle as it stands (*Over the edge*, below). Nobody asks for the other kinds yet.

## Fox's ledge

**A door on Fox's way is barred from its far side, and a ledge outside goes round it:** out at a window of the room before the door, along the wall, in at a window of the room behind it, and then Fox lifts the bar, and the door is open for everybody. Along the ledge the balance is played ([minigames/balance.md](minigames/balance.md)). To try one: `?heist&try=balance&seed=113`.

- **Why a door:** a ledge that is only there makes Fox's way a shorter one in about 4 castles of 20, and the detours to others are silly (116 m in place of 20 m). Round a door it is needed, and costs some 5 to 20 m.
- **Which can be one** (`ledgesRoundDoors`, `src/floorplan/balanced.ts`): a straight outside wall upstairs, 4.5 to 14 m between the two windows, open air before it and under it, and one doorway and no other way between the two rooms. The nearest to 8 m comes first.
- **Which are built** (`chooseLedges`, `src/castle/ledges.ts`): for each of Fox's ways the first that its way has a door for and whose walls can have a window, chosen as the castle is dressed, for only then is it known where Fox climbs in. It can begin at that very window. The castle opens both windows, lays the ledge in its own stone, and keeps banners, buttresses, furniture and door leaves away from it.
- **The plan** (`roundDoor`, `src/heist/fromAnswer.ts`) sends Fox by it if nobody has been through the door before, and gives the door as one that a link keeps shut (`Plan.doors`; [heist/links.md](heist/links.md)).
- **Played** (`withLedges`, `src/heist/games/balance.ts`) as that beat's minigame, from the moment that Fox comes up to the window and is turned to it.
- **How many castles:** of heists 100 to 121, 9 of 22 have one. More would have one if a ledge could go round a corner of the wall: 13 of 20 by the shapes alone, against 9.
- **Beams** over tall halls are found too (`beamsOver`), but none is built: in the 11 castles tried, none stands where Fox is going.

## Inside the walls (`crawled`)

The hollow walls are the castle's own ([WALLS.md](WALLS.md)). The maker gives the shortest way through them, for each two rooms of a floor that have no door from one to the other, that is 7 to 28 m long and has two corners or more where Mouse can go wrong. There are 80 to 550 in a castle, found in about 50 ms, and only those that somebody's way goes by matter to the rest (`crawlsOf`):

- **The dressing** leaves their walls whole: no grille and no blind door is set into them. The mouseholes of the two rooms are in the walls that the way begins and ends in, as near their middle as can be, and furniture keeps off the floor before them.
- **The minigame** *Inside the walls* is played along it, from the one hole to the other.

Mouse has one in 10 of 20 heists in Goosemere (all of them with the fountain's guard as well), 16 in Bearbridge, 18 in Owlscar and 15 in Foxhall, 10 to 28 m long. The crew's walks are 2 to 9% longer for it.

## The weak wall (`forced`)

Two rooms side by side on a floor, indoors, with a wall between them and no door in it. The maker gives one wall for each such two, the widest, where:

- the wall is 2 m wide or more, and there is 2.5 m of floor straight before it on either side, to run up in and to come through to;
- by doors, stairs and galleries it is 30 m or more from the one side to the other;
- neither room is a stair, out of doors, the crown's or a cell of the dungeon.

`line` is the run: it begins 2.5 m before the wall and ends 2.5 m past it, with the wall in its middle.

There are 31 to 187 in a castle, found in 8 to 19 ms. Asked for on each of Dog's ways, 72 of 87 ways take one: 19 castles of 20 in Goosemere, 12 in Bearbridge, 14 in Owlscar and 16 in Foxhall. In 7 of those there was no way at all without it, in 11 it passes fewer rooms than walking, in 7 as many, and in 47 more.

**In a heist** they are asked for with the recipe's `ownWays`, on each of Dog's ways, and one wall in a castle is broken: the first that a way of hers would go by, and never one that Mouse crawls inside.

- **It becomes a doorway** (`src/floorplan/walledUp.ts`): one more of the plan's `openings`, which `plan.walledUp` names. The castle is dressed for it like for any other, so no picture, blind door or furniture is in the way, but no door is hung in it. The ways are answered again, and Dog's way by it is then simply walked.
- **Her ram shuts it** with loose stones from the heist's start (`placeAtWall`, `src/heist/walledUp.ts`; [RAM.md](RAM.md)), and once she is through it is a way for everybody. The first of the others whose way goes through it after her is told so as where she is sent to open one (`withBroken`, `links.ts`): on the plan, *Dog breaks through a wall, so that Mouse can come through*, and there, *Dog has been here*.
- **Until then nobody is sent through it:** the plan's ways before hers go round (`setWalled`, `src/heist/fromAnswer.ts`), and so do the directions after a wrong turn (`roundShut`), as past anything that another's minigame shuts. No guard walks through it at all.
- **If her ram finds no place there,** or in *Only walk*, it is an open doorway from the start.

## Over the edge

**Where Bat's way goes down and he comes by a drop, he goes over it and glides** (`src/heist/glides.ts`). At the edge a button comes up, *Glide* ([DEEDS.md](DEEDS.md)); pressed, it takes him over, his wings open by themselves, and the player steers him down. To try one: `?heist&castle=foxhall&try=edge&seed=3`.

- **The edges** are those of the cells that he walks over (bridges, wall-walks, landings), and of the balconies and galleries off the rooms he goes through. The castle has them for its own sake: none is laid out for him, and a castle without one is as it was.
- **Which is taken** (`glideOn`): the ways on from below never go up again, have all that this way has to go by (a door that is opened for him, a room where he crosses another), and are 8 m shorter at least. Of those it is the one that gives up the least of the walk, and one that comes back to a room he was going through before all others.
- **It is flown there beforehand** by the movement itself (`fly`): to the place, slowly, from a step to either side, and aimed 60 cm to either side of it. In each there has to be a way on from where he comes down.
- **The leap** (`GLIDE.leap`, `Wish.leap`) is 1.3 m high there, straight up and then out, and he springs off a merlon if he touches one. A jump clears 0.9 m and a balustrade is 1 m high, so nobody jumps over one anywhere else.
- **A miss never strands him** (`play/gliding.ts`): come down where there is no way on, on a roof or out on the land, he is back at the edge, *"Not there. Back up, and once more."* Anywhere else he goes on from where he is.
- **By the stairs** it is as it was: the way is told on foot once he has gone by, and told over the edge again if he comes back. The scene's time stays the walk's, so the stairs lose him nothing and the glide wins him time.
- **In the graph** it is a passage like any other, put there with the plan (`layPassage`), and not among the floor plan's `passages`. It has no minigame.
- **How many heists have one,** by the plans of seeds 1 to 12, each castle once: Foxhall 6 of 10 (2, 3, 4, 5, 6 and 12), Bearbridge 2 of 12 (3 and 9), Owlscar 1 of 10 (1), and Goosemere, Houndsmoor, Belfry Crag and Mousehold none. He goes down 8 m in three of the nine, and 4 m in the rest. More would have one if the castle were laid out for it, as it is for a high bridge.

## Bat's rope for Fox

Where Bat can string a rope from window to window that saves Fox much of a walk, Fox's way goes by it: a passage called *our rope*, that is there only because of Bat's scene before it ([ROPES.md](ROPES.md), *In a heist*).

## Bat's rope over a let-down bridge

**At night a high bridge is let down in its middle.** Bat ties a rope over the gap at the end of a scene; in a later one Fox walks it, and hangs on the lever on the far side, and the bridge comes up on its chains for everybody. Ed, 2026-12-27: "I think fox uses the tightrope by the way, and bat sets it up." To try it: `?heist&castle=bearbridge&seed=5&try=balance`.

- **The bridges** (`chooseDrawnBridges`, `src/castle/drawnBridges.ts`): in a heist's castle every high bridge has a timber part, if any of it is a straight line of square bays with open air under them and no vault. It is the whole of a bridge of one or two bays (3.4 m each), and up to three bays in the middle of a longer one. A lever stands at each side, on a post of its own, on the side that the way does not turn to: Dog’s shield comes over at a run.
- **They are up,** as one of the castle's machines ([MACHINES.md](MACHINES.md)): two halves of the gate's own drawbridge, which hang from their hinges when it is let down. The drum of its chains is `shut` while it is down, and either lever mends that; but the one on Fox's side is over already, and stuck, for it is what let the bridge down.
- **Which one is let down** (`withRopeWalk`, `src/heist/games/balance.ts`, which gives the plan its `rope`): one on a way of Fox's, after a scene of Bat's, that nobody goes over between the two, and with a way round. The longest of them.
- **It is up until Bat's scene begins,** so whoever comes that way before, which is often Fox on the first walk of all, walks over it as over any other. Then it is let down for the night.
- **The heist asks for one** (the recipe's `highBridges`, `&highbridges=1`; of the campaign's castles Owlscar has it, for the castles are to differ by what is done in them: Coordinator, 2026-12-28). `withHighBridge` (`src/heist/writeAsk.ts`) has each way of Fox's after Bat's first scene wish for one (`CriticalWay.hasBridge`). The corridors of Fox's path between the two stops (`Topology.overAir`) are then found so that they go straight over a cell of open air, if that is not much longer (`Net.over`, `src/floorplan/corridors.ts`), and the way given is the one over a bridge that passes the fewest things, if it passes no more than was asked. It ranks below everything else: where a castle can't be laid out with it, it is the first to be given up, and a crossing on the same way comes before it. A way over a bridge does without the ledge.
- **Nobody is left without a way:** it comes up by itself once Fox's scene is over, or as soon as anybody leaves.
- **Guards** go over no such bridge, whether it is up or down (`offBridges`, `src/guards/play.ts`).
- **Bat's scene** is his first, over the roofs to the gap ([ROPES.md](ROPES.md), *In a heist*). Where there is no way for him to it, the rope is simply there from the end of the scene before (`tendBridge`, `src/heist/play.ts`).
- **How many heists have one,** with the plans made as the page makes them: of seeds 1 to 12, Owlscar 8, Foxhall 3, Bearbridge 2 and Goosemere none. Asked for in all four, on batch 30, it was in 37 of the 48, and in 13 without the asking. The crew's walks are no longer for it.

## From the ask to the words

1. **The ask** (`CriticalWay.kinds`, `src/recipe/criticalRoute.ts`): the kinds a way is to have besides walking, in order. They are only a wish. `notTheirs` (`src/heist/ways.ts`) says if one is asked of somebody who does not do it (`KINDS_OF`).
2. **The castle** (`FloorPlan.passages`, made in `src/floorplan/passages.ts`): each `Passage` has its kind, what it is called, the cell at each end, and the line between them. The makers are run only for the kinds that the heist asks for, so every other castle stays as it was.
3. **The answer** (`plan.critical.ways`): the shortest way by those passages, if it passes no more than `mostRooms`. `stretches` says which passage is taken, and after which of its `rooms`. `without` says which kinds it has not, and why. That way is then walked, or goes by the others. A passage that goes round a door (`past`) is taken where the way would go through that door, whatever is shorter.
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

- **The mouse door is no passage.** It was tried as one of the kind `crawled`, chosen from the castle's answer: a door on Mouse's way that another of the crew goes through after her. In the seven campaign castles, seeds 1 to 6, none of Mouse's 56 ways shares a step with anybody else's, for the castle gives each of them rooms of their own. So it is made by the plan's link instead, which sends her to it ([heist/links.md](heist/links.md)).
- **After a wrong turn** the way is found again on foot. Whoever has gone along a passage within a room is still told of it until they leave that room.
- **Whoever begins a way elsewhere** than the castle thought, such as the first of a round, goes by a passage only if that makes the way at most half as long again (`WORTH_GOING_ROUND`).
- **The blueprint** draws no kind in a line of its own.
