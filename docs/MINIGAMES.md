# Minigames

Ed, 2026-12-27: "You can also make a crossbow shooting minigame, and a climbing/grappling hook one." They are pieces of play that a heist's plan can place as beats ([HEIST.md](HEIST.md), [issue #94](https://github.com/edsaperia/castle/issues/94#issuecomment-8110956456)). The first two are **the climb** and **the shot**. The third, **the glide**, is the bat's: "Bat should have a flying one, where you are gliding down to the castle and have to aim through hoops that show the correct flight path." (Ed, the same day.) The fourth, **past the guards**, is a walk, from his example of a scene's goal: "Here Mouse evades the guards". Bat has a second, **the drop**. Two are the others' own: **the lock** is Mouse's, and **the push** is Dog's. Since then each of the crew is given a family of puzzles built on the classics (#222); Mouse's are **the trap floor**, **the puzzle box**, **the clockwork** and **the recipe**.

`minigames.html` plays one by itself: which, at which round, in which castle and at what hour. It opens the castle's page with `?minigame=climb&round=2&seed=6&time=night`; the card at the end has *Again*, the rounds either side and *Another wall*. With nothing asked for in the address, the castle is just as it was. The prototypes' switch is not needed.

## What they share (`src/minigames/`)

| File | What it is |
|---|---|
| `frame.ts` | The **round** (1 to 5, how hard it is), what the thumbs ask for in a tick, and the **result**: quality from 0 to 1, a grade (*well*, *slowly* or *badly*), the seconds against its **par**, noises, mistakes and clean moves. For the clock, the loot, the music and the narrator |
| `minigame.ts` | What a minigame is to the page: it begins somewhere in a castle at once, or says that the castle has no place for it, and then gives a body, a camera, words, a word for its button and a meter, picture by picture |
| `minigames.ts`, `names.ts` | The list, and the names for pages that need none of the code |
| `play.ts`, `hud.ts`, `minigames.css` | On the castle's page: it takes the stick, the button, the body and the camera while it lasts, and gives them back. `begin(name, round, seed, done)` is how a heist starts one. The line about this moment keeps clear of everything else at the top, each picture: the game's own box, its meter, the cog, and the heist's countdown as large as it gets in its last seconds; where it would be over one, it goes under it. `node test/browser/hudRoom.ts` begins every minigame in a heist and finds no two boxes over one another, on a phone held sideways (844 by 390, 667 by 375) or upright, as it is and with the longest line; GitHub runs it in three parts, and it is worth running after a change to the hud or to what stands at the top |
| `button.ts` | **The one button**, whatever presses it: a thumb on the picture, the round button, the mouse or Space. A new press counts at once, but not in the first 0.45 s after a held picture or a flight (`SETTLES`), when it was meant to end that. **One that stays down is never lost:** down from before the game began, or pressed too soon, it is *held* once those 0.45 s are over, and no press; so a hop into the room does nothing, and nobody has to let go and press again. A thumb on the picture before a game was looking round, and does not count |
| `stage.ts`, `src/castle/features/minigames.ts` | Where it draws |
| `windUp.ts` | **Wind up and let go** (#267): Dog's forces 1 to 4 and how long each takes to wind up (`WINDS`), the wind itself (`createWind`: begun, held, let go, saying when the force rises) and the spring heard as it does. The barge, the topple, the tray and the ram have it; the tray stops winding at its own `LONGEST_WIND`. Two others hold a button and are left apart, being other things: the tug and the mill's hand wheel (one run, `tug/tug.ts`) dig in and heave, with a charge that grows smoothly, being dug in itself holding against his pull, and a slip if held too long; and Dog winding the lute (`fit/crossbow`) fills one share while held, with no force to choose and nothing let go |
| `cameras.ts`, `wayCamera.ts` | **The minigames' own cameras** (#267): over the shoulder of one who aims (`overShoulder`: the shot's, the bank shot's and the long shot's, each at its own distances), how far back the room lets a camera go (`roomBehind`: behind Mouse at a bench, the lock, the trap floor and the push, the way's seats and the bow's seat), and the eye that chases Bat along a way and cuts to his bow (`createChase`: the echo and the swing). The long shot's ride follows the bolt, not a way, and is its own; the walk's camera is `src/player/followCamera.ts` |
| `onlyPlays.ts` | **A scene that only plays**: one with no button, or that is done, has no stick, no *Crouch*, no round button and no hint on the page, until there is something to do again. One that has no button and is steered with the stick says so (`isSteered`): past a guard, and inside the walls. A new scene need say nothing |
| `again.ts` | **Again, Undo and help after a while** (#267): the two buttons (Again on R, Undo on U, off while nothing can be put back) and what they do, the moves to put back, their sounds, Dog's help once at twice the par (`HELP_AFTER`), and when Mouse's help comes (`isHelpDue`: so many pars gone, and so long with nothing done). The barge, the topple, the push and the box have the buttons; the clockwork, the brew and the trap floor the help |
| `roomFacts.ts` | **A room measured once** (#267): what a minigame measures of a room that is the same in every round and for every seed, kept by room under a name for the castle and level it was measured in, and for what that level has shut as it is measured: a door barred, or a barricade standing for a game in a doorway, has it measured again (the level's `changing`, which `withShutWays` gives). A heist asks every minigame of every room on its ways, round after round; kept, the shot's walls, the trap floor's clear slabs, Dog's tiles (the barge's and the topple's, one floor for both), the tug's portcullis, the swoop's air and the bench's floor (the box, the brew and the clockwork) are measured once, with the same places to the number. In castles 100 to 103 those nine games search for 12.2 s and not 21.5 s. The scenes past the guards keep the places to stand in a room and what is in view from each, and ask the rest of the stone only where it is wanted. The bank shot, the sweep and the steady paw are not kept: kept, the bank shot was slower |

- **A line before and a line after**, in Fox's words (#161): as a minigame begins in a heist, he says what is to be done and what for (its `told`, or else its `intro`: *"Put out the lantern and ring the bell: we want the dark, and the others to hear it."*); and as it is over, what came of it (its `verdict`, which its page shows the while: *"Out goes the light, but the bell never rang. It will have to do."*), both through `narrator.begin` on the castle's page, said where they are recorded. `tools/narrator/intros.ts` gathers both for recording (`everyIntro`, `everyEnding`). Two fresh players could not tell what the shot or the steady paw was for, nor whether it had gone well.
- **The controls** are one stick and one button, except where a minigame is played on the picture itself (`isByTouch`, the lock): then every finger there goes to it, as `touches`, and there is no stick, no button and no caught mouse. On a phone the left thumb points, and **a tap anywhere on the right half** is the button: its round is only there to say what it does now. On a computer: W A S D or the arrow keys, and Space or a click.
- **It always ends.** A mistake costs time, noise or loot, and never stops the heist.
- **The same castle, round and seed** give the same minigame.
- **Grades:** on par is a quality of 0.75, half as long again 0.5; each noise takes 0.07 and each mistake 0.05 besides the time they cost. *Well* is 0.7 or more, *slowly* 0.35 or more. With help it is at best *badly*.

**The stick of one who walks in.** A heist's minigame begins while the player walks, with the stick pushed. Where the stick points something (`isPointed`: the shot, the bank shot, the keys), that push is not heard until it is let go or goes clearly another way (`walkedIn.ts`): it had tilted the crossbow 48° up to the ceiling before anybody had seen lantern or bell, for all five strangers who came to it.

## The climb (`src/minigames/climb/`)

Up the castle's outside wall. There are two kinds:

- **To an open window**, high up in a tall wall: how a heist opens (Ed, 2026-12-27: "we should zoom in on fox in the middle of scaling a tall wall and help him up to an open window"). The climber is part of the way up already, a paw out for the next hold, and hauls itself in over the sill at the end. They come down 2.2 to 3.1 m inside where there is room: 65 cm from the wall, as it was, the camera had no place, and the first picture of a heist had no fox in it.
- **Over the battlements** on to the wall-walk: everywhere else, and in a heist whose castle has no such window. It starts on a ledge.

**The skill:** point at a hold and press *Leap*. **Leap again just as the paws land and it is a clean spring**, which goes a third further, faster, and tires nothing; so good climbers skip holds, and go up in a third of the time that careful ones take. A white ring closes on the paws as they land: that is the moment. Pressed far too soon, in the air, it is a fumble, and the paws need a moment. A gold ring shows the hold the button goes to, in the air as well; a pale one, a hold that only a clean spring reaches. Pressed where there is nothing to hold, or it is too far, the paws feel about and stay: falls come only from what gives, from tired paws and from the rope. The stick alone reaches slowly from hold to near hold.

| On the wall | |
|---|---|
| **stone** | a good hold; hanging on it tires the paws |
| **ledge** | to stand and rest on; a fall ends on the nearest one below |
| **loose stone** | dark, cracked and askew; it falls a moment after it is touched, and the hole it leaves is a good hold |
| **ivy** | slides down, and tears |
| **beam** | the button throws the hook, and lets go of the rope again: the far hold lights up when that will carry one to it |
| **the battlements** | every low place in them can be gone over, from any hold near enough under it |
| **the guard** | goes by below with a lantern from round 3. Whoever moves in his light is heard: he stops and looks up |

After a fall it is a little kinder: more time on loose stones and ivy, and a wider aim. After five falls, or two and a half times the par, a rope is let down from above.

| Round | Way | Leaps, of the longest | Loose and ivy | Swings | Guard every | Paws last | Clean spring: before to after |
|---|---|---|---|---|---|---|---|
| 1 | 17 m | 55–75%, half of them a reach | 0, 12% | 0 | – | 16 s | 0.14 to 0.28 s |
| 2 | 20 m | 60–82% | 15%, 15% | 1 | – | 13 s | 0.12 to 0.24 s |
| 3 | 23 m | 65–88% | 22%, 18% | 1 | 13 s | 11 s | 0.11 to 0.21 s |
| 4 | 26 m | 72–93% | 30%, 20% | 1 | 11 s | 9 s | 0.10 to 0.18 s |
| 5 | 29 m | 78–97% | 36%, 22% | 2 | 9.5 s | 7.5 s | 0.09 to 0.15 s |

Every number is in `measures.ts`. None has been ruled on by Ed.

| File | |
|---|---|
| `wall.ts` | Finds walls on any castle: outside wall with a wall-walk on top, 6 to 14 m wide, straight or gently bent, with air before it for the camera. It lays each out flat, tries the real stone for ledges, slits and buttresses, and finds the low places in the battlements. A climb is on one of the best three, chosen by the seed |
| `holds.ts` | Lays the holds: a way up in legs across the wall, too far apart to skip from one to the next, in which each hold is a plain leap from the one before; and a few others beside it. Off the castle's banners, torches, ivy and roses |
| `climb.ts` | The climb itself, tick by tick, as plain numbers on the flat wall |
| `onPage.ts` | The climber's body and the camera on the real wall. `climbToWindow(castle, round, seed)` is the climb to the castle's open window, if it has one; `climbIn(castle, round, seed)` is the climb a castle has, and **`climbStart(climb)` is where it begins**: the climber's feet and facing, and the camera's place, for a flight to end at |
| `view.ts`, `src/props/climbingHolds.ts` | The drawing: about ten draws |
| `words.ts` | All that is said |
| `sounds.ts` | All that is heard ([SOUNDS.md](SOUNDS.md)), from the run's `happenings` |

**The open window** (`src/castle/climbWindow.ts`). A heist's castle has one, chosen as its stone is dressed, for only then is it known what stands before a wall:

- in a castle with a climbing tower, in the tower's highest chamber, on the third floor or the fourth; in any other,
  in a room or corridor on the fourth floor or higher (12 m), over two storeys or more of straight wall at least 4.6 m wide, with 4.8 m of open air before it, and clear of balconies, roofs and the piers that come down from a bridge higher up;
- among those, the best by how near it is on foot to the climber's first stop (no more than 38 cells), and then by more clear storeys, more air, more width, and how far one sees from there.

The dressing leaves out its glass, and any window right under it, buttresses, flying buttresses and banners on that wall, and keeps the way on from it clear of furniture. `features/openWindow.ts` draws its casements, its curtain and its light, and puts something solid in it, so that nobody who walks in the room falls out. `Sightlines` is told of it, for one sees in and out by it.

**Its camera** is up to 8.4 m out and turned up to 35° along the wall, to whichever side shows the most beyond it (`seenFrom` in `wall.ts`). It is well over the climber at first, so that the window is in the picture from the start or soon after; at the end it follows them in. Looking down past them at the ground instead was tried: three fresh players felt no higher for it, and could not see where they were going.

**The clean spring is shown first** (`showing.ts`, #287): in round 1, before any press counts, the climber leaps by itself, and again just as the ring closes, at less than half the pace, with the button lit as it is to be pressed: *Watch. Press Leap…*, *…and again, just as the ring closes.* and *Now you.* It takes some 3 s, and is shown until somebody has made a clean spring of their own on that device. Two new players had understood it only on their second and fourth try.

**What helps whoever climbs for the first time:** every hold that a leap goes to from here has a light behind it, and more of them while a press would be a clean spring. In round 1 the ring is on the next hold of the way whenever the stick is let go, and a leap where nothing is in reach goes to what is, further round to a side. The words count the metres down, and say what a fall came of.

**Fresh players** (five, in stopped steps from still pictures): three before those helps took 31, 44 and 73 s, with one to several falls, and marked the opening 3, 3 and 2.5 of 5; two after them took 28 and 32 s, with one fall between them, and marked it 3 and 3.5. All liked the lit window and going in at it. Nobody felt very high up, and the moment for a clean spring cannot be judged from stills.

**Pressing wildly:** a leap pressed far too soon is a *fumble*, and each in a row costs more than the last, up to four times as much, in time (0.45 s) and in grip (9%). In the first round, over 38 castles' walls, a careful script takes 14 s and never falls; one that hammers the button takes 32 s and falls three times. **What comes after ivy** is laid in reach of where the ivy will have slid to, for 1.8 s of thinking in the first round and 0.6 s in the last.

**The campaign's castles** ([CAMPAIGN.md](CAMPAIGN.md)), 20 seeds of each. Below five floors a castle seldom has a window to climb to by itself, so the first five are given [a tower for it](FLOORPLAN.md#the-climbing-tower-climbingtowerts):

| | Floors | Open with the window: before the tower, with it | The climb | The walk on from it: before, with it |
|---|---|---|---|---|
| Mousehold | 3 | 0 of 20, 20 | 6.1 m | 32 m, 40 m |
| Belfry Crag | 3 | 0, 20 | 6.0 m | 33 m, 38 m |
| Houndsmoor | 3 | 0, 20 | 6.1 m | 51 m, 57 m |
| Goosemere | 4 | 0, 20 | 10.4 m | 94 m, 81 m |
| Bearbridge | 4 | 1, 20 | 10.3 m | 86 m, 92 m |
| Owlscar | 5 | 20 | | |
| Foxhall | 7 | 20 | | |

Without a tower they opened with a climb of 2 to 3 m over the battlements. Putting a tower on a plan takes 2 ms, but a castle with no place for one costs the time of the next seed's: at the middle of 20 seeds Goosemere takes 0.23 s to plan and not 0.13 s, and at worst 0.95 s and not 0.44 s. The others take up to a third longer.

**How many castles have one:** 38 of the seeds 1 to 40, with a walk of 48 m on average from the window to the fox's first room, against 121 m from the battlements before. The climb itself is 6 to 10.7 m up, and 17 to 33 s in the plan. By itself a castle has one in 6 of 10; `firstHeistPlan` goes on to the next seed's castle, up to five, until one has.

Of the first 15 castles that the page makes, 14 have a wall to climb; the other, with an irregular wall over a gorge, has none, and says so. In an octagonal wall the climb is 7 m wide and shorter. A castle of four floors or fewer has a curtain wall only one storey high, and its climb is a traverse with no swing.

## The shot (`src/minigames/shot/`)

Across a great hall, a court or a gate hall, over the fox's shoulder: put out the lanterns, cut the rope that a sack hangs on, ring the bell. Never at anybody.

**The skill:** point with the stick, or by swiping with the right thumb (the mouse, on a computer). The bow sways. **Hold the button: the eye comes from the shoulder to the sight over the bow, as the long shot's to its glass, and the breath is held: the ring closes and the bow steadies. Let go to shoot.** It is one way of shooting for both (coordinator, 2026-12-28, after five players missed in two castles, #366 and #353): let go before the eye has come most of the way, 0.28 s of 0.4 s, and it was a tap or a swipe to look round, and nothing is loosed. At the sight the stick and a swipe turn the bow by half what they do at the shoulder (it was 0.3, and the second pair of fresh players found it took three or four nudges a shot), so that a thumb that drifts as it holds does not throw the aim; coming to the sight moves nothing in the middle of the picture, for the eye looks all the while at what is aimed at. Let go within a quarter of a second after the ring was gold, and the bolt goes where it was gold: a hand is no quicker than *Gold: let go!*. It says as it begins why a thief shoots at these: too much light, what we need is in the sack, and one ring of the bell tells the others the way is clear. What is said just now is at the foot of the picture, clear of the marks. A finger on the picture that moves 6 px or more (it was 14, and a player fired twice by drags of some 10 px) is looking round and holds no more, though it went down as a press (`Playing.swipeLooks`, in `play.ts`): a swipe to look is never a shot, and of two thumbs, one still on the button and the other swiping to aim, lifting the still one shoots (two fresh players, 2026-12-28, both loosed bolts by swiping). When the time runs out it says so (*Out of time.*), and in its last third the seconds left are said beside the bolts. The breath lasts a few seconds, and then the bow shakes. A bolt falls as it flies (8 cm at 7 m, 40 cm at 16 m), and lanterns and sacks swing: far shots are aimed over the mark, and ahead of it. In a heist, *Too much light in here. Out with the crossbow.* is said first. After a miss one is told which way it went, and from round 4 that there is no gold ring. The bow takes a second and a half to wind, which the ring shows, and there are only three or four bolts to spare. In the first three rounds the ring turns gold when a bolt loosed now would hit; after that it is one's own eye. The bow turns no faster than half its pace near a mark, so that a thumb can settle on it, and faster after the stick has been pushed all the way for a moment. A rope can be cut anywhere along it.

| Round | Marks | How far off | Swing, each way | Sway | Breath | Bolts to spare |
|---|---|---|---|---|---|---|
| 1 | two lanterns | 6–8 m | 10 cm | 1.0° | 3 s | 3 |
| 2 | a lantern, a bell | 6.5–10 m | 15 cm | 1.3° | 2.7 s | 3 |
| 3 | two lanterns, a bell | 7.5–12 m | 26 cm | 1.6° | 2.4 s | 4 |
| 4 | a lantern, a rope, a bell | 8.5–14 m | 34 cm | 1.9° | 2.1 s | 4 |
| 5 | a lantern, a rope, a bell | 10–17 m | 45 cm | 2.3° | 1.8 s | 3 |

| File | |
|---|---|
| `measures.ts` | Every number. None has been ruled on by Ed |
| `place.ts` | Finds a room, somewhere to stand in it, and places on its walls for the marks, each in plain sight all along its swing, and nothing near the camera: `rangeIn(storeys, level, round, seed)`. Nine castles tried have one for every round, but for one of them at round 5 |
| `shot.ts` | The shot itself, tick by tick. The bolts are the prototypes' own (`src/play/bolts.ts`) |
| `onPage.ts`, `view.ts`, `words.ts`, `src/props/shotTargets.ts` | The body and the camera, the drawing, and all that is said |
| `sounds.ts` | All that is heard ([SOUNDS.md](SOUNDS.md)) |

A bolt wasted costs twice, as a mistake and a noise. A mark left when the bolts are gone makes it *badly* at best.

## The bank shot (`src/minigames/bank/`)

Fox's, from billiards ([issue #222](https://github.com/edsaperia/castle/issues/222)). **Rough**: sounds borrowed from the others. Ropes with sacks on them hang round a corner or behind a pillar, where no straight shot goes, and shields hang on the walls, on iron brackets that turn them. Each rope is shown for a moment, and after that it is seen through the stone as a gold line.

**What it is played with was there already** ([#263](https://github.com/edsaperia/castle/issues/263)). The shields are the castle's own round ones, with its house's arms on them, drawn as those of its furnishings are ([ARMS.md](ARMS.md)). None hangs over a window, a painting, a tapestry, a shelf or a torch (`takenIn`, `hung.ts`). In a heist they and the sacks hang there from when the plan is made (`stand`), for anybody who walks by, and stay as they were left: a sack that was cut lies on the floor. If it is passed without being played, all of them are down. **The castle's shields that hang flat on its walls, and its armour, are not used:** they face straight out, and of some 1,200 tries with one of them, from places to stand in Mousehold and Bearbridge, 2 led on to a rope out of sight.

**The skill:** point at a shield, and a dotted line shows the way in and only some of the way out, through the stone as well. Hold the button and the bow turns finely while it is on a shield; let go and the bolt flies. It leaves a shield as a ball leaves a cushion, with no fall. The picture rides behind it, off the shield and on to the rope. Let go with no shield before it, nothing is shot.

- **In somebody else's scene** (`brought.ts`): the crossbow is Fox's. The picture cuts to him, who is there and takes it up, with whoever's scene it is by him; it is aimed over his shoulder; and at its end it cuts back to them (#553: a stranger was the mouse, was suddenly aiming, and never knew who was shooting).
- **How far off it is** (#436: a stranger was *Wide* five times where the dots crossed the rope on the screen, for they went by well before it or behind it). As far as the dots go, a bar joins the line to the rope where they are nearest to each other (`wideOf`, `path.ts`). It is red, turns gold as it closes, and is gone when the rope would be cut: then the rope and the dots are green. After a miss the bar of that bolt stays, fainter, and the words say how wide it was.
- **By a whisker:** a bolt that passes a bell by less than 13 cm slows time for a blink, and takes a second off the clock. A bolt for the middle of the rope clears the bell by more, so it has to be meant. A bell that is struck is heard.
- **A shield that turns** (from round 3) sends the line to and fro: let go as it crosses the rope.
- **Two shields** (from round 4): the dotted line goes by way of both, and it is the way after the second that is only partly shown.
- **Kinder after misses:** from the second miss at a rope the line after the bounce is longer each time, and the rope easier to cut. It is over at four times its par, cut or not.

| Round | Ropes | Shields that turn | Ropes by two shields | Bells | Line after the last bounce | A rope is cut from |
|---|---|---|---|---|---|---|
| 1 | 2 | 0 | 0 | 0 | 9 m, mostly all the way | 24 cm |
| 2 | 2 | 0 | 0 | 1 | 3.6 m | 20 cm |
| 3 | 3 | 1 | 0 | 1 | 2.6 m | 18 cm |
| 4 | 3 | 1 | 1 | 2 | 2 m | 16 cm |
| 5 | 3 | 2 | 2 | 2 | 1.5 m | 14 cm |

**What it needs of a castle:** a room with 3.5 m to a wall, and a ceiling 2.7 m up or more within about 15 m that is out of sight from there. It is found in all of castles 1 to 40 at every round; where there is nowhere for three ropes, there are two. What can be reckoned is reckoned before a line is looked along, and a room has so many looks and no more.

| File | |
|---|---|
| `path.ts` | The way a bolt takes from shield to shield, until a rope, a bell or the stone ends it: the dotted line, the flight and the search all use it |
| `place.ts` | Finds where Fox stands, and hangs the shields so that each rope can be cut. `findBank` stops every few milliseconds |
| `bank.ts` | The run, tick by tick, and the camera that rides with the bolt |
| `view.ts`, `words.ts`, `onPage.ts`, `measures.ts` | The drawing, all that is said, the page's side, and every number |

`test/helpers/bankers.ts` plays it by a script, from *master* to *poor*. In a heist it is Fox's (`src/heist/games/bank.ts`).

## The vault (`src/minigames/haul/`)

Dog hauls the great door of Foxhall's vault open ([STRONGROOM.md](STRONGROOM.md)), by a chain on the wheel of it. **It is the sluice's haul** (`src/minigames/sluice/hauling.ts`), and so the tug's rules, with a door in place of a river: the bar over the picture and the door itself show how far she has it. As it goes over she lets go, and it swings wide by itself. It needs the floor before that door, which every one of them has, and somewhere to see her and the wheel from (`haulsAt`). `?castle=foxhall&minigame=haul&seed=4`.

## The steady paw (`src/minigames/paw/`)

Fox's, from the wire loop and *Operation* ([issue #222](https://github.com/edsaperia/castle/issues/222)). **Rough**: plain shapes, and sounds borrowed from the others. A guard is asleep at his table with his head on his arms, and his keys hang on a crooked hook behind him. Fox brings the ring along the hook, over every bend and off its end.

**The skill:** hold the button to lift the ring off the wire, move it with the stick, and let go to hang it on the wire again. **The hook heaves with each of his breaths**: a ring that hangs on it goes with it, and one that is held up is struck by it. So it is brought from dip to dip, a breath to each; the wire reddens for 0.8 s before the breath comes. Let go on a slope, the ring slides back to a dip.

- **It shows itself** (`showing.ts`): until Fox takes hold, a ghost of the ring is lifted, goes over the first bend and is let down in the next dip, in two seconds, again and again, and the page's stick leans and its button lights as they are to be used (`shows` of a `Playing`, for any minigame). Two new players who came to the crown without the keys before it did not know what moved the ring. **In the first castle** the first lift is given a whole stillness, however late in the breath it is begun, and until then he says only how it is lifted. Two new players who began with the gaoler's keys there knew what their thumbs were for after 2 and 4 seconds, had them with one clink and with none, and gave it 4 for clear and 4 for fun each. What they had against it is mended (the whisper over the first words; a breath spoken of before the first lift; *not our way* said of the right door), and so is that the wire looked less like a hook than like a line in the air: the keys' is twice as thick as the crown's, with a dark edge, and hangs by a strap from the gaoler's belt, who has no halberd there to stand across it (`beltHook` in `src/props/crookedHook.ts`).
- **By a whisker:** let go on a new dip in the last half second before his breath, time slows for a blink, and a second comes off the clock. The same for staying up all through one by leaning into it.
- **A near touch:** the ring itself turns amber.
- **A clink** rouses him, and so does scraping along. Roused altogether he stirs for 2.4 s, the ring is let go, and after that it is wider. He never wakes, and it is over at four times its par.
- **Once it is over** the hook, the ring and Fox’s paw are put away, and he sleeps on at his table (`stays`) until the next minigame begins.

| Round | Dips to stop on | A bend rises | The ring clears the wire by | Still between two breaths | A breath heaves it |
|---|---|---|---|---|---|
| 1 | 2 | 13 to 17 cm | 4.6 cm | 3.4 s | 6 cm |
| 2 | 3 | 14 to 20 cm | 4 cm | 3.1 s | 6.5 cm |
| 3 | 3 | 18 to 24 cm | 3.4 cm | 2.9 s | 7 cm |
| 4 | 4 | 18 to 25 cm | 3 cm | 2.7 s | 7.5 cm |
| 5 | 4 | 20 to 28 cm | 2.6 cm | 2.6 s | 8 cm |

**What it needs of a castle:** 1.6 m of bare wall in a room with a ceiling, and 2.8 m of clear floor before it. Castles 1 to 20 all have it at every round. In a castle that is nobody's, or whose house has no guard of its own yet, a plain guard is asleep on his feet with his face to the wall.

**The gaoler's keys** ([#263](https://github.com/edsaperia/castle/issues/263)): at Mousehold, where Fox comes alone to spring Mouse, it is played at the gaoler's own table in the dungeon, on the hook that he has on his belt whether it is played or not, and the keys open Mouse's cell. There it is round 1. Anywhere else a guard is still asleep where there was none.

**The crown** (#407, [STRONGROOM.md](STRONGROOM.md), *Foxhall's*): the same game with the crown in place of the keys. One of the family is asleep in the vault, and the crown hangs by a gold ring from a hook of steel that grows out of his chair. Fox holds the ring from the side it has come from, so that neither paw nor arm is before the bends still to come, and the crown hangs behind the wire. **Just as it is free the cousin sits up and stirs** (`CROWN_LINGERS`, off the clock), and Fox keeps still; he drops off again, and the crown is held up in the light. If the time runs out, he rolls over and it slides off by itself, so nobody leaves without it. `?castle=foxhall&minigame=paw&round=3&seed=3` tries it by itself. In the heist it is the last thing of all.

`wire.ts` bends the hook, `paw.ts` is the run, `place.ts` finds the wall, and `test/helpers/paws.ts` plays it by a script. In a heist it is Fox's (`src/heist/games/paw.ts`).

## The sweep (`src/minigames/sweep/`)

Fox's, from *Frogger* ([issue #222](https://github.com/edsaperia/castle/issues/222)). **Rough**: plain shapes, and sounds borrowed from the others. Lanterns swing on their chains down a long floor, each throwing a pool of light to and fro. Fox goes from dark to dark, to the gold line at the far end.

**The skill:** a dash goes to the next dark strip between two rows, which no light ever reaches. The stick to the left or right chooses the side to land on; up, it goes over two rows at once; down, it only changes sides. A paw print shows where it lands, and the dots on the way are red where there is light just now. Hold the button to crouch, and let go to dash as the light leaves. In the light for a tenth of a second, Fox is seen and is back in the last dark strip, 0.9 s the poorer; after that the pools are a little smaller.

- **By a whisker:** a dash that passes the edge of a light by less than 15 cm slows time for a blink, and takes a second off the clock.
- **From round 4** some rows have a second, smaller one, that swings against the first, but not on a floor narrower than 2.9 m.
- It is over at four times its par, across or not.

| Round | Rows | A pool is so wide, of half the floor | To and fro in | Rows with two |
|---|---|---|---|---|
| 1 | 3 | 74% | 4.4 to 5 s | 0 |
| 2 | 4 | 80% | 3.8 to 4.6 s | 0 |
| 3 | 4 | 84% | 3.3 to 4.1 s | 0 |
| 4 | 5 | 86% | 3 to 3.8 s | 1 |
| 5 | 5 | 90% | 2.6 to 3.4 s | 2 |

`floor.ts` has the lights and `wayThrough`, which looks for a way that stays dark, moment by moment: a floor without one, from any of three moments, is not used. `sweep.ts` is the run, `place.ts` finds the floor, and `test/helpers/sweepers.ts` plays it by a script. In a heist it is Fox's (`src/heist/games/sweep.ts`).

## The sluice (`src/minigames/sluice/`)

Dog stops the mill of Bearbridge ([MACHINES.md](MACHINES.md)). Its sluice hangs by a chain from a hand wheel beside the millstones, on a catch. **Rough:** nothing about it has been ruled on by Ed. What it is for is the coordinator's answer on #94: *And Dog stops the mill. Fox goes up the wheel.*

**The rules are the tug's own** ([TUG.md](TUG.md)): `startTug`, with the river on the other end in place of a guard. Hold to dig in, let go to heave. The chain hangs slack, spots fill over the wheel as the river is about to pull, and it pulls. Hauled right in, the sluice is off its catch and the river has it with all its weight: then she lets go, and it drops. The picture cuts to the stones, which stand still 1.7 s after.

- **Where** (`place.ts`): at the hand wheel, on floor that the mill keeps clear for it, from wherever in the room the two of them are best seen; and a second place that the stones are seen from. It looks at the castle as it stands, a few milliseconds at a time.
- **What it leaves:** the fact `mill stopped`. The hand wheel is `shut`, so the wheel outside is still and can be climbed, the room is silent, and its rumble hides nothing any more. It stays so until the heist begins anew (`openAgain`).
- **How far it has come** is a bar at the top, *Sluice*, full as it comes off its catch; it starts at half, for the river can have it back. The words are at the foot, clear of the red spots.
- **What it is for:** the vault behind the mill's water. Dog is sent to it only in a heist with a beat in that vault (`goesBehindWater`, `src/heist/behindWater.ts`), for stopping the mill does nothing else for the crew; then the briefing says so (`VAULT_LINES`), the plan before her scene (`STOPS_THE_MILL`, `goals.ts`) and the task, and as the water runs off, that it is from before the vault. Bearbridge's all do: `placeMillStop` (`src/heist/millStop.ts`) puts it on her last stop at the mill before that, before anything else is asked of her there. It can be left; the mill is stopped all the same by the time somebody goes down.
- **In a heist** (`src/heist/games/sluice.ts`), where there is no room for the guard who goes up with the hoist (below), it is placed when Dog's way goes through the mill's room. In Bearbridge the mill is a stop of Dog's own (`millFor`, `writeAsk.ts`).
- **To play:** `?minigame=sluice&castle=bearbridge&seed=2&heist&tavern=no`.
- `src/props/strain.ts` (the spots and the chain) and `viewFrom` are shared with the tug.

## The guard and the hoist (`src/minigames/hoist/`)

Dog stops the mill, and the guard in it, who hangs on the hoist's rope to see why, goes up with it: [MACHINES.md](MACHINES.md), *The guard goes up with the hoist*. In a heist it takes the sluice's place where there is room for both of them (`millStop.ts`).

## The beam and the ledge (`src/minigames/balance/`)

The first rough stretch of **Fox's own way through a castle** ([issue #273](https://github.com/edsaperia/castle/issues/273): "fox sneaks and balances and climbs"): along a ledge outside, high up, from one window to another, and over a tall hall by a beam, from wall to wall. **Rough**: plain shapes, and sounds borrowed from the others.

**The skill:** the steady paw's thumb, and *keep from touching*. Hold the button to go, upright, with a pole across the paws; every step rocks Fox, and a lean grows of itself. The stick, left and right, is all that keeps it from growing; pushed up as well, it goes faster and rocks more. Let go, and Fox is down on all fours, where nothing moves it but a lean goes only slowly (in 1.6 s or so), so it is no cure for one. **That is for the gusts:** they are seen coming for 1.1 s, by streaks in the air and by the pole, which reddens as the sleeper's hook does, and push whoever is up. **Or lean into it and stay up,** which is bolder and worth as much.

- **By a whisker:** down in the last 0.4 s before a gust, time slows for a blink, and a second comes off the clock.
- **Slipped,** Fox hangs by the front paws from its side, and after 1.2 s climbs up as soon as the button is let go and held again (or by itself after 7 s), 0.8 m further back and a little steadier. So holding on and doing nothing hangs there. Nobody falls.
- **On a ledge** the wind is always off the wall, and whoever leans on the wall comes off it with a push that has to be caught: holding on and doing nothing slips. Each touch of it within a few seconds pushes harder, so leaning on it all the way is no way along.
- **On a short way** the calms are shorter, down to half, so that a ledge of 7 m has two gusts or three; at round 1 the first is 1.4 s later, for one to learn to go, and there may be only that.
- **From the ledge to the beam** Fox is down for 1.1 s, when no stick is heeded, and no gust comes for 3 s.
- A small lantern stands at the end of each.
- It is over at four times its par.

**Along a rope** (Ed, 2026-12-27: "I think fox uses the tightrope by the way, and bat sets it up"): the same, on a level rope that Bat has pulled tight ([ROPES.md](ROPES.md)), with one thing more. **The rope swings:** a gust sets it going, crouched or not, and it takes some 2 s to hang still again; whoever gets up before that is tipped by it. So after a gust one waits for the rope, or goes at once and leans with it. It gives under Fox by 22 cm in its middle, and is drawn so (`castle.ropes.bend`). To try it: `?minigame=balance&rope&round=1&seed=8`, which leaves the longest rope there is a place for, from a walk on the walls, where Bat has left none. Of castles 1 to 20 all but one (16) have a place. **In a heist** it goes over a high bridge that is let down ([WAYS.md](WAYS.md), *Bat's rope over a let-down bridge*).

| Round | Calm between two gusts | A gust pushes | A lean grows | Steps rock it |
|---|---|---|---|---|
| 1 | 4.4 to 5.6 s | 4.2 | 2 | 1 |
| 2 | 3.9 to 5.2 s | 4.6 | 2.7 | 1.5 |
| 3 | 3.4 to 4.7 s | 5 | 3.4 | 2 |
| 4 | 3 to 4.2 s | 5.4 | 4.1 | 2.5 |
| 5 | 2.6 to 3.8 s | 5.8 | 4.8 | 3 |

**What it needs of a castle:** for a beam, an indoor room two storeys high with two walls 4.5 to 14 m apart, square to the way between them, and no chandelier within 1.5 m of it, nor a banner within 0.8 m. For a ledge, two windows on one straight wall and floor, upstairs, as far apart, with open air before them. Of castles 1 to 20 and 100 to 119, 33 have a ledge and 17 a beam, and three (20, 114 and 119) have neither. By itself it is a ledge and then a beam, where there are both.

**Where a heist's way goes round a barred door by a ledge, it is played on the castle's own** ([WAYS.md](WAYS.md), *Fox's ledge*): `alongLedge` makes the course from it. Elsewhere the beam, its two dark openings and the ledge are put there for it, and gone after.
## The long shot (`src/minigames/longshot/`)

One bolt from the battlements, through a spyglass, by the wind, and at Bearbridge down the rope it leaves: [LONG_SHOT.md](LONG_SHOT.md).

## The glide (`src/minigames/glide/`)

The bat comes down out of the sky, over the real castle and its land, and in at a high window that stands open with a light in it. It is seen from behind and a little above. Whoever plays, it is the bat that flies (`Playing.who`).

**The skill:** steer for the middle of each ring. The rings are **fireflies** on a thread of light: the next is gold, those after it paler, and a few fireflies fly along the way between. **A spot of light on the next ring shows where the bat will cross it** as it goes now: white, and gold once that is the middle. Going down gives speed and going up spends it. Through the **middle** (half its radius) gives a fifth of the usual speed, and a little more with every one in a row; its fireflies come along behind the bat, and each sounds a step higher. Just inside gives less, and a ring missed takes nearly a third. The button is a **flap** of the wings, for height and speed; there are three to five of them, and three middles in a row give one back.

**It always gets there.** The bat flies in the world, but the air by its way holds it: it goes no further off than 6 m, or 75 cm from stone, and near that it is turned back. Flying at stone is a **brush** with it, which costs speed; along it, one slides past. Let go, it levels at once. A bend carries it to the outside unless it is steered, more in later rounds. A faint light behind the bat shows it against dark roofs.

**So that nobody feels sick,** the camera never rolls: only the bat leans. It looks at where the way goes 11 m on and at the next ring, and turns towards that slowly, at most 75° a second with the stick thrown about. A device set to less motion has a third of the lean, slower turns, and no wisps of mist going by.

| Round | Way | Ring across | Apart | Moving | Wind | Lantern | Bends flown for you | Usual speed | Flaps |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 215 m | 5.2 m | 19 m | – | – | – | 15% | 8.5 m/s | 5 |
| 2 | 240 m | 4.6 m | 20 m | – | light | – | 10% | 9.2 m/s | 5 |
| 3 | 265 m | 4.0 m | 21 m | 3 in 10 | more | – | 8% | 9.9 m/s | 4 |
| 4 | 290 m | 3.5 m | 23 m | 4 in 10 | more | 9 s round | 5% | 10.6 m/s | 4 |
| 5 | 320 m | 3.0 m | 25 m | half | most | 7 s round | none | 11.3 m/s | 3 |

The lantern's light goes to and fro across the way; whoever is in it is seen, which counts as a noise, as a brush with stone does. Every number is in `measures.ts`. None has been ruled on by Ed.

| File | |
|---|---|
| `course.ts` | Finds the way in any castle, backwards from a window, 3 m at a time, following the best forty ways at once. It keeps 1.9 m of air all round it, turns no tighter than a circle of 14 m, and likes to pass close by stone; where there is none like that, 1.55 m, 10 m and steeper dives will do. The windows are those of the third floor and up, 1 m wide or more, one storey high, with a place to stand inside and open air before them |
| `hoops.ts` | Lays the rings and the lanterns along it: clear of stone, within the bat's reach, each in sight of the one before. How far from the way one may be, at each place |
| `glide.ts` | The rules, as plain numbers |
| `onPage.ts` | The body, the camera, and the way in over the sill |
| `view.ts` | The drawing: all the fireflies are one draw, and the rest four to eight, under 4,000 triangles |
| `words.ts`, `sounds.ts` | What is said and heard, with sounds that there were already |

**What it costs:** finding a way takes 0.1 to 0.7 s on a computer, in steps of a few milliseconds. The search tries the castle's own stone, so it needs nothing from the floor plan.

**Not under bridges.** The castles' bridges lead into closed courts 8 to 12 m across, and flying buttresses span 3.4 m, so a way under one could not go on from there. Tried in 16 castles, with none found.

## The drop (`src/minigames/drop/`)

Bat's second. "Bat drops things to knock people out, and also to deliver items between characters e.g. keys" (Ed, 2026-12-27). Bat flies round and round a hall or a court with something in their feet, and lets go of it: a ham, a flowerpot or a bag of flour on a guard's head, or a ring of keys or a rope into a friend's waiting paws. Whoever plays, it is the bat that flies.

**The skill:** it falls on ahead at Bat's own speed, so it is let go before they are over anybody. **A mark on the floor** shows where it would fall if it were let go now, with a dotted line down to it, which turns yellow as it comes up to somebody and **green** when it is a hit. Bat goes round without being steered; the stick leans them to one side of their way, whichever way it is pushed in the picture, and let alone they go back to the middle of it. In round 1 nothing need be steered to. The button lets go, and says *Wait* while there is nothing in Bat's feet.

- **Green means a hit,** and so does a tenth of a second after it, for a thumb that is a moment late. The mark is green just when it touches the **ring** round whoever the thing is for. For a guard who walks, the ring is a little ahead of him, where he will be when it lands. He paces more or less the way Bat flies, so that the mark goes over him every time round.
- **The moment to let go goes slower** as the mark comes up to somebody. The clock counts the seconds that really go by.
- **A miss** is told as too soon, too late or too wide. Something else is fetched, for another time round. It is heard: a guard near by looks up from his round, and the page sends `heist-noise` as for anything that falls ([CLATTER.md](CLATTER.md)). A thing that comes down beside a friend still counts, with the noise.
- **It always ends.** After two misses at one thing the mark is whole and the ring half as wide again; after six, or six times round without letting go, the crew do without it.

| Round | Things, in turn | Guards pace | Mark | Hit within, head and paws | To be steered to | The moment goes at | Draughts | Speed |
|---|---|---|---|---|---|---|---|---|
| 1 | friend, guard, friend | – | whole | 1.05 m, 1.15 m | not at all | 0.55 | – | 3.9 m/s |
| 2 | guard, friend, guard | 1 m each way | whole | 0.9 m, 0.98 m | 40% | 0.78 | – | 4.6 m/s |
| 3 | guard, friend, guard | 1.4 m | nearly whole | 0.85 m, 0.94 m | 55% | 0.88 | light | 5.1 m/s |
| 4 | friend, guard, friend, guard | 1.6 m | a little fainter | 0.83 m, 0.92 m | 55% | 0.88 | more | 5.3 m/s |
| 5 | guard, friend, guard, guard | 1.8 m | fainter | 0.78 m, 0.87 m | 60% | 0.94 | most | 5.7 m/s |

*To be steered to* is how far off the middle of Bat's way somebody may be, as a share of the free air to that side.

A rope and a bag of flour fall shorter than the rest, for the air slows them. Every number is in `measures.ts`. None has been ruled on by Ed.

**Seen from one place,** to a side of the way round and above it, which leans after Bat but never so far that whoever the thing is for is lost. It is chosen for each hall: everybody below is in plain sight of it, not behind stone or a banner, nor under the words or a thumb, and if it can be helped not behind a chandelier. A camera that followed behind Bat was tried first, and three players lost the mark and the people with every turn. The friend has a lantern beside them, and the page's one warm light, to be seen by at night.

| File | |
|---|---|
| `space.ts` | Finds the way round: the largest oval of free air in a tall room or a court, 3.9 to 6.4 m up, clear of chandeliers. Where something let go on it comes down, stopped by walls |
| `lay.ts` | Where the friend stands and the guards walk: places where things do come down when they are let go on the way, so that everybody can be hit, with every thing that is for them |
| `seat.ts` | Where it is seen from, and how that leans |
| `drop.ts`, `things.ts` | The rules, as plain numbers, and what is dropped |
| `onPage.ts`, `view.ts`, `words.ts`, `sounds.ts` | The body, the friend, the guards and the camera; the drawing; what is said; what is heard, with sounds that there were already |

**In a heist:** Bat's own way seldom goes through a hall high enough, but Bat needs no way to one. So `src/heist/drops.ts` finds a room that a later beat of *another* of the crew goes through, where Bat can bring them something first and knock out whoever guards it: `findBringing(plan, castle, round, 'key')`. It is not in the plan yet: that is for the links between scenes ([HEIST.md](HEIST.md)). Of castles 1 to 12 all have a place for a drop, and seven have one on another's way. The search stops every few milliseconds, 14 ms at the longest on a computer, and takes 0.3 to 8 s in all. By itself the page looks for one all at once, in the largest rooms in an order from the seed: 0.1 to 1.7 s, and 5 s in castle 1, whose court is the largest.

## One swoop (`src/minigames/swoop/`)

Bat's third, and rough: it is being tried in heists (#222). A hall is seen from above with its lid off, and **all that burns in it is the castle's own** (#263): its candelabra, chandeliers and torches, and the candles on its tables. A finger draws **one line** through all of them, as long as his **breath** lasts; let go, he flies it, with the camera down behind him, and puts them out; and at the last he lands, turns and bows. **They stay out** (`src/castle/snuffed.ts`): the flames are gone, their light is off the stone, and whoever comes next finds the hall dark, until the heist begins again.

- **What is shown is what he flies** (`line.ts`): he is languid, makes for a place a little ahead of him, and swings wide of a corner; out of a niche he kicks off the stone. A candle that he will put out turns blue. A line touched is taken up again from there; lifted with some left, it waits.
- **Hold, and he rolls:** faster, and a trick, but with his wings shut he puts out nothing. A candle rolled past flickers and burns on, the row is broken, and it wants another line. Let go, he hurries round; the line is red where it is too late to begin a roll. Wings open again only just in time is a **close shave**. What a trick is worth, his **style**, grows with how many things went right in a row.
- **Help:** after three lines that ran out of breath there is more of it; after 45 s the best line is shown in dots; after 100 s of nothing drawn he flies that by himself.
- **Where** (`hall.ts`): any room of three cells or more with a ceiling, 20 m² of free air 1.95 m up, and 4 to 10 things alight that he reaches there, the highest 3.6 m up; and no fire, which no wing puts out. The castle has a **candlelit hall** or two for it, where Bat comes in its heist (`src/castle/candlelit.ts`): more candelabra about the floor, clear of the furniture and of the ways through. The best line through them is worked out, and flown, before it is used, so there always is one; the breath is that line's length and 1.7 (round 1) to 1.12 (round 5) times as much.
- **Rough:** there is no movement of his for rolling with his wings shut; its sounds are the others'; the guards do not mind the dark yet.

## The swing (`src/minigames/swing/`)

Bat's fourth, and rough like *One swoop* (#222). He goes along his own way through the castle, down rooms and through arches, from chandelier to beam to rope, and comes down by the **bell rope** at the end, that much further on.

- **Hold, let go, spin** (`swing.ts`): held, he hangs on and swings, and works each swing up by himself. Let go, he flies on and turns over and over until the button is held again, which reaches out for the next thing. So the later he catches it, the more he turns.
- **The way ahead** is shown in dots, from his middle to where his paws would be: green, with the next ring, when letting go now brings him to it. The next ring is green too when he can take hold, and amber just before it is out of reach.
- **The flow:** each thing let go of on its first swing, and each whole turn, is one more in the row, and is worth as much as the row is long. A swing back breaks it, and so does a miss.
- **He never falls:** missed, his wings bring him to the nearer thing. Doing nothing, he sets off after 20 s, hangs for 14 s, and then goes on by himself.
- **Where** (`course.ts`): a level stretch of his way of at least 10 m, with 0.85 m between his feet and the floor and a ceiling to hang things from; not over a stair, nor from the sky. Each thing is put where the one before has a moment to let go in that carries him there, worked out by flying it: 0.4 s long in round 1, 0.18 s in round 5. In a heist it begins in a room on the beat's way and follows that (`src/heist/games/swing.ts`).
- **Seen from** behind him (`onPage.ts`): for each half metre the place is chosen from which he, from top to toe, and the next thing are in sight. A bow, here and in *One swoop*, is seen from where nothing stands between (`src/minigames/bowSeat.ts`).
- **Rough:** the things are plain shapes, its sounds are the others', and nobody hears the bell.

## The echo (`src/minigames/echo/`)

Bat's fifth, and rough like *One swoop* (#222): a flight from memory, along his own way through the castle (`src/minigames/way.ts`, which *The swing* shares).

- **One cry** goes ahead of him, and what is across his way rings as it comes by: pans that hang glow amber and ring high, armour that stands glows blue and rings low. It shows 3 things in round 1 to 7 in round 5, each for 1.3 s to 0.7 s. Meanwhile he goes slowly.
- **Then it is dark** (`view.ts`): a dark shell round the eye, just beyond him, and the picture's edges but for him. He never stops. **Hold, and he dips** under what hangs; **let go, and he rises** over what stands. There is no way between. For 1.1 s before each thing a ring closes where it is, with a tick: that it comes, and not which it is.
- **Brushed,** a thing clangs, he turns over, and the row is broken; nothing stops him. *Cry again* shows what is left of this cry's things, and costs the row too.
- **Style:** each thing gone by is worth as much as the row is long, and three times that when he changed only just before it.
- **Where** (`course.ts`): a level stretch of at least 12 m; under an arch lower than 3.1 m there is nothing. At least three in ten are of the kind that there are fewer of (`THINGS.fewer`), or it is not laid: nothing hangs from a high ceiling, and a stranger had eleven that stood and one that hung.
- **Rough:** plain shapes, borrowed sounds, and in most castles it is short.

## Over the roofs (`src/minigames/roofs/`)

Bat's kit, to find its feel ([#269](https://github.com/edsaperia/castle/issues/269)): no task, no clock, and nothing to win. `?bat` in the castle's address sets him down on a roof, with a seed (`?bat&seed=8`) or a campaign's castle (`?bat&castle=belfry-crag`) if one is wanted. It is in no heist yet.

- **Two thumbs.** The stick is where he goes, and one button is always the next thing. It says what that is (`Kit.next`): *Leap*, *Along* (a wall), *Up* (it), *Hook*, *Wings*, and *Let go* while it is held. A swipe turns the view, which goes back behind him 0.9 s after.
- **He never has to stop.** What is no higher than 1.2 m he vaults with no press. A wall met in the air is taken while the button is held; a swing that meets a wall goes on up it or along it.
- **The hook** is thrown at the best thing over him within 18 m, looked for eight times a second in seven directions (`findHold`): something overhead, by the prototype hook's own aim (`src/play/grapple.ts`), or else the top of a wall. A ring shows where it would hold. The rope is a pendulum, and the stick drives it.
- **Nothing hurts him.** Falling fast near the ground, his wings catch him.
- ***Rope down*** is offered wherever a drop is just before him, over a battlement too: down while the button is held, and the rope stays hanging. At its foot the button is *Up*, for as long as it is held, and the stick turns him round on it. ***Fox up***, then *Mouse up* and *Dog up*, has another of the crew come up it after him (`comers.ts`). ***Rope across*** is offered where one could be pulled tight over a drop, for somebody else ([ROPES.md](ROPES.md), *Pulled tight across a drop*). At the top of one that slopes, his own or another's, *Rope down* slides him down it, hanging by his paws, to its far end ([ROPES.md](ROPES.md), *Sliding down*). ***Back up*** is offered when he stands 6 m or more under where he began.

Every number is in `measures.ts`. `kit.ts` is plain rules over a `Level`; `view.ts` draws the rope he has out, the hook and the ring. The ropes he leaves are the castle's ([ROPES.md](ROPES.md)).

## The push (`src/minigames/push/`)

Dog's: crates pushed and pulled over a real room's floor, as in Sokoban, until every plate is held down. Always solvable,
made backwards from its solution; how hard is the number of moves in the best one. It is seen from high above, with
the room's lid off as off a doll's house (`src/castle/lid.ts`): a minigame's camera may say where what is in sight is
worked out from (`View.sightFrom`) and how much narrower it sees (`View.zoom`). Everything about it is in [PUSH.md](PUSH.md).

## Past the guards (`src/minigames/evade/`)

A walk whose way goes through a room that one or two guards walk their rounds in: a corridor, a hall, a court or a chamber. They are to be got past unseen. The player walks as always, by the stick or the keys, with *Crouch* and without *Jump*, and the camera is behind the shoulder.

**It opens with a look at the way out and at a guard with his light,** 2.6 s of it, in one picture where there is a place for that; or else first at him (*There he is.*) and then round to the way out. Of 26 scenes in nine castles, 20 or so have both in one picture and one has only the way out (`test/cameraWatch.test.ts` logs which). A push of the stick ends it, and the task then says where the doorway is from the way they face. They begin facing the guards. It is over once they are through the doorway.

**What can be seen:** a guard's round is the same every time (`round.ts`): up and down a line, standing at each end for some seconds and looking to both sides. **He sees as far as his lantern's light falls on the floor, and no further,** and what stops the light stops his sight. Crouched they are seen less far, and the light draws in as they crouch, so that it is always true. It begins to go yellow at his first glimpse, and grows brighter as he notices. **It ends in a bright rim just where his sight does,** and is dark a hand's width past it, for players could not see where it ended (#230's); its sides are clear too, and where stone stops it short there is no rim, only the light at the stone's foot. Drawn by `lanternLight.ts` from `src/guards/sightShape.ts`, which says where a guard's sight reaches as plain numbers; the bonk's look back is drawn the same way. The faint pool round his feet, grey and with no rim, is as near as he hears a walk; a run is heard 7 m off. At a yellow **?** he turns to look, his light goes yellow, and all the rounds wait for him, so that they stay as they were learnt. A second or more later comes the red **!**. **In a dark part of the room that light, and what he sees, is much smaller** ([GUARDS.md](GUARDS.md), *In the dark*): so putting out the lamps of a room is worth doing before somebody has to cross it. A scene is looked for by the light there is while everything burns, so there is always something to get past. In a room that is dark on the whole it is said once: *It’s dark in there. He’ll hardly see past his nose.* What he goes by is told after that. Where he has only heard something, it is said so: *He’s heard something. Don’t be there when he looks!* Where he all but notices somebody and it passes, his light has yellowed for that moment, he holds up his lantern and says a “hm?”, and then it is told: *By a whisker.* **Behind them he is only heard:** out of the picture, his boots and his voice are 1.7 times as loud, and as loud from 4 m as from close by (`EVADE.behind`), for strangers past him had no idea what he did. The near thing is told as well where his light has been on nose or tail for 0.4 s, and a pillar has kept it from their middle, by which he sees them. It is told once in 12 s at the most.

**Being caught** never ends anything: they are held up by the scarf for two seconds, lose 6 s more, and are put back at the last hiding place they were in. The picture cuts to where both of them can be seen (`shotOf`, as in *The bonk*; `test/caughtSeen.test.ts`), for on a threshold there was only a wall behind them. In a heist, where another of the crew can come for them, they are led off instead (*The bonk*). Whoever leaves by some other way has gone round, and the scene is over without a word of blame.

**It is always possible** (`place.ts`). Rounds are tried at random in the room. For each, every place a metre apart is asked, for every third of a second of the round, whether it is seen. Then a way is looked for from every place at every moment, waiting where that helps, that stays unseen **by somebody so much early or late at any step of it** (the margin: 1.5 s in the first round, 0.6 s in the last). A room is taken only if

- there is such a way from its start whenever one sets out, with no more than 22 s of waiting;
- the start is never seen, and a guard can be seen from it for half of the round at least, so that it can be learnt from there;
- whoever walks straight through is noticed, from a third of the round's moments at least, and always when they set off as it opens: the rounds begin at such a moment, so there is always something to wait for;
- there is somewhere to look at the way out from as it opens, with no guard before it. A place that shows a guard too is preferred, at any moment of the round that will do.

| Round | Guards | See | Margin |
| --- | --- | --- | --- |
| 1 | 1 | 6 m | 1.5 s |
| 2 | 1 | 7 m | 1.2 s |
| 3 | 2 | 7 m | 1 s |
| 4 | 2 | 8 m | 0.8 s |
| 5 | 2 | 9 m | 0.6 s |

None of these has been ruled on by Ed. All of them are in `measures.ts`. The heist's first round asks for round 1, its second for 2 and its third for 3, and for others where the rooms have none.

**Words:** the task says which way out and what lies beyond. A line may tell a habit (*He always stops by the lectern.*), if there is only one such thing in the room, never a moment. A noise turns the head of every guard who hears it: `heist-noise` on the window, `detail: { at: { x, y, z }, carries }` in the drawing's coordinates and grid units, which is sent by whatever makes one. `?minigame=evade&round=1` opens it by itself.

**By something to be taken:** the scene can end at a thing in the room and not at a doorway (`prize`): it is over once that is within reach, the opening look is at it, and the task names it (*Past the guard, unseen, to the jewelled book*). The guard stands there still as it is taken. Goosemere's guard at the fountain has it so ([HEIST.md](HEIST.md), *The fountain stopped*).

**Under the castle's clock** ([MACHINES.md](MACHINES.md), *The clock*): where the castle has one, it strikes a quarter 14 s after the first such scene begins, and for the 5½ s of that nobody hears them, though they run. They are seen as ever. It is said 4 s before, and while it strikes; and at the table, before they set out: *There is a clock in the tower. When it strikes, nobody hears a thing.* Two fresh players at Belfry Crag, two scenes each, with the hour struck at 11 s: both waited for it and ran behind his back, and called that the best moment (fun 3 and 4 of 5). Its 11 s of cover were too long, for they took in a wrong turn as well; the warning did not say why it mattered; and both ran to the wrong doorway. So it is a quarter now, later, in plainer words, and the way out is told by its shield where it has one, and as *ahead on your right* where it is so. Nobody has played that version yet. In a heist the clock strikes only if Mouse has mended it in the first round (*The clockwork*, below).

**Its playtests.** Six fresh players, given only pictures and words, two scenes each. All understood the guard and his light. The first three got lost looking for the way out, found the end came short of the doorway, sat crouched in his light unseen, took *the painting* for another one, and once watched a guard who had noticed them stand still for 19 s: clear 2.8 of 5 on average, fun 3.3. Each of those was changed. The next three knew the way out from the first look: clear 3.8, fun 3.4. They were noticed once between them in six scenes, and found some scenes over before they began, so since then the rounds begin at a moment when walking straight on is noticed, and his **?** comes sooner; that has been played by two new players since, two scenes each: neither was caught, one was noticed once, clear 3.5 and fun 3.4. Two more, two scenes each, played it as it is with the guard in the first picture and his steps heard behind: all four won unnoticed, in 20 to 26 s, clear 3.5, fun 3.8. They knew by *going away* that they had won, but he stopped being there for them once he stood still, so his boots are now heard as he turns about; one saw *There he is* over a bare wall, so all of him has to be clear in the look; and one was told *By a whisker* with no guard in sight, so a graze is only told with him in the picture. Those last three have been played by nobody new. One lost the way out in a wide dark hall and tried three wrong doorways, so the task now names what stands beside it (*by the tapestry*) where there is only one such thing in the room. Four of the first six said that the camera tips steeply down near walls and pillars, just when they want to see the guard.

**In a room put out,** two fresh players had one scene in the dark and one by torchlight each, and were not told of any difference (one room was played by both, lit by one and dark by the other). All four scenes were won, in 17 to 23 s, and one of them was noticed once, for walking close behind him: clear 3 in the dark and 4 by light from the first, 4 and 4 from the second; fun 3 and 2.5, 3 and 4. Asked what the light on the floor is, both said *what he can see*, 90 to 95% sure, though at the first glance both had taken it for light from a window. Both saw that it was shorter in the dark and gave the dark as the reason, but only because Fox says so: *I would not have been sure of the reason without the words*. Both said that they were bolder for it. In the dark the rule about his light was on the screen for less than half a second after Fox's line, *He’s seen something* was said to one whom he had only heard, and black patches flickered on a slab floor; so now the rule is told after Fox's line for as long as ever, what he heard is told from what he saw, and the floor is mended. Not mended: the camera close to walls, pillars and door leaves, which both put first; the player's own figure hiding the guard; and nothing that shows how near one came to being noticed.

**With the camera that keeps the guard in view** (#327's request), two more fresh players had the same two rooms each, one dark and one lit. All four scenes were won, in 17 to 26 s, one of them noticed once: clear 3 and 4, 3 and 4; fun 4 and 3, 4 and 4. Both liked best the moments in which it shows the guard past a corner while they wait; both were startled by how suddenly it went there, with their own animal gone from the picture; both had a head over a guard far off, and a door leaf thinned to dots before them; and one stood half in his light behind a pillar and was told nothing. So it goes over more slowly and keeps the animal in the picture, the head counts as wide as it is, a leaf in the way goes as a whole, and a near thing is told. That has been played by nobody new. Not mended: the first picture shows no guard; once past him, one does not know what he does.

`test/evade.test.ts` tries it in one castle, and `test/watches1.test.ts` and `watches2.test.ts` walk every scene of 12 castles' heists by a script, on time and early and late by the whole margin. **`npm run watches`** does the same for 48 castles, which takes some minutes: run it by hand after a change to `place.ts`, `round.ts`, `measures.ts` or `evade.ts`. `node test/browser/pastTheGuards.ts` plays it in the real page.
## The lock (`src/minigames/fit/`)

Mouse, close up at a lock on a real door of the castle. "Mouse is about lockpicking and generally manipulating small objects. We can do 'fitting puzzle pieces together / into shapes'" (Ed, 2026-12-27). In its plate is a **hollow** of some shape, and beside it, on Mouse's leather, the pieces that fill it. When it is full the works run round, the bolt goes back and the door swings open.

**The skill:** seeing which piece goes where. Drag a piece with a finger; it is held a little over the finger, so that it is never hidden (but in a puzzle whose pieces are drawn larger than a finger, the long shot's, which holds each where it was taken, and takes it anywhere it is drawn: [LONG_SHOT.md](LONG_SHOT.md)); near a place with room for it, it is drawn in and clicks home. **A tap turns it a quarter**, from round 2 on; so does a tap anywhere with the other thumb while one is held. In round 1 a piece goes home from as far as a square and a half, for what glows is a promise. A piece that has no room slides back to where it lay, and one that is in can be taken out again. What is said of it is said until another is taken: *Nearly. A little higher.* where it would go near by, *Turn it first.* where it would go there another way round (`turned wrong`, from round 2), and *It doesn't fit there.* where it would go nowhere near (#382: two fresh players at the long shot took a piece turned wrong for one in the wrong place). Two thumbs can hold a piece each. **Any way of filling the hollow counts.** With the mouse: drag, click, and the right button turns. With keys: W A S D move the paws, Space takes and lets go, R turns.

**From 1.3 squares off the place that it would drop into is lit** in the hollow, in every round (`lands`, `LANDS`), and let go it goes there; from 0.8 on it is drawn in as well. Two new players of two at the vault's door had let go of it too low, for it floats over the thumb (#541). In the long shot's puzzle, whose pieces are held where they were taken, there is none of this. A piece that will stay where it is, let go there, has a bright rim. One let go near a place is told which way it was: *Nearly. A little lower.* With a piece where it leaves no way to fill the rest, that is said after 5 s of nothing done.

Nothing is lost but time. After one and a quarter times the par a piece finds its own place, and another after each further quarter of the par, until it is full; what is in the way is put out.

| Round | Pieces | They turn | Squares cut across | Pairs easily mixed up | Par |
|---|---|---|---|---|---|
| 1 | 4 | no, and the hollow glows where a piece goes | up to 2 | 0 or 1 | 22 s |
| 2 | 5 | yes | up to 3 | up to 2 | 36 s |
| 3 | 6 | yes | up to 4 | 1 or more | 50 s |
| 4 | 7 | yes | up to 5 | 2 or more | 66 s |
| 5 | 8 | yes | up to 6 | 3 or more | 84 s |

Every number is in `measures.ts`. None has been ruled on by Ed.

- **It can always be filled**, for the pieces are cut from the hollow itself: squares join their neighbours until there are few enough parts, and then half a square here and there goes over to the part beside it, which gives the slanting sides. A cut is only taken if no two pieces are the same and there are one or two ways to fill the hollow, every way counted.
- **The door** is one of the castle's own that stands open between two rooms. It is drawn shut, and swings to exactly where the castle has it, so what Mouse opens stays open with nothing to remember. `lockedDoors(dressed, level)` lists them, with the room each opens **into** and the one **before** it, where Mouse stands. Held (`play.hold`), it is drawn shut, nobody can walk through it, and it waits.
- **A dungeon's cells** come first where a castle has one: `lockedCells(dungeon, level)`. That door is the dungeon's own (`cell.door`), and Mouse's lock opens it. `?minigame=fit&cell` asks for one.
- **The long shot** is put together on the lock's rules, with its own puzzle and drawing (`src/minigames/fit/crossbow/`, [LONG_SHOT.md](LONG_SHOT.md), *Putting it together*). `?minigame=fit&crossbow` asks for it.

| File | |
|---|---|
| `hollows.ts` | The shapes, drawn as they are |
| `cut.ts` | Cuts one by a seed, and finds every way to fill it |
| `fit.ts` | The rules, tick by tick: fingers, taps, going home, the help |
| `place.ts` | The door, shut and open, and where Mouse stands |
| `view.ts`, `src/props/lockWorks.ts`, `src/materials/polishedMetal.ts` | The drawing. The metal takes its light from a painted ball (a "matcap"), so it shines by night as by day |
| `onPage.ts`, `words.ts`, `sounds.ts` | The eye that comes in and goes back, what is said, and what is heard |

Mouse stands 0.39 m from the lock while it is being picked, playing `at a lock`, and goes back to `stand` as it is filled, playing `it gives`. Close up only the lock's own two paws are drawn.

## The trap floor (`src/minigames/trap/`)

Mouse's second, and rough (#222): *Minesweeper* on a room's own floor. Ed, 2026-12-27: "if the puzzle has a grid, can that be the floor of the castle itself" (#263). Some rooms are laid with large square flagstones, 67 cm across, as the castle is dressed (`src/castle/slabs.ts`; [CASTLE.md](CASTLE.md)), and the game is played on those very stones: they are there before it, in *Only walk* too, and stay after it. Some of them are **false**, and the room's own lever, on the wall at the far side, locks those (`src/castle/floorLevers.ts`). While it is played, stones that nobody has listened at are in shade; that, the numbers and the pegs are all it adds.

**The skill:** a number says how many of the eight stones round it are false. **Tap** a stone, and Mouse runs there over those that are known, treads on it and listens; where nothing is heard, the stones round it open by themselves. **Hold** a stone to put a **peg** in it, carry one there from the **pouch**, or tap the pouch to have pegs in hand. Tap a number whose false stones are all pegged, and Mouse runs over the rest beside it. Taps wait their turn. With keys: the arrows and Space, and R pegs.

A false stone tips: Mouse hangs from its edge for 3.2 s and is heard, and the stone is known from then on. After one and a half times the par, a stone that must be sound starts to shine. At the lever the false stones lock, one after another, and the floor is safe for whoever comes next.

| Round | Stones | Of them, false | What has to be worked out | How often | Par |
|---|---|---|---|---|---|
| 1 | 9 by 6 | 14% | one number at a time | 5 to 10 times | 30 s |
| 2 | 10 by 6 | 17% | one number at a time | 6 to 14 | 45 s |
| 3 | 11 by 7 | 19% | two numbers together | 12 to 22 | 60 s |
| 4 | 12 by 7 | 20.5% | two numbers together | 16 to 30 | 75 s |
| 5 | 13 by 7 | 22% | two numbers together | 20 to 42 | 90 s |

**It never needs a guess:** `floor.ts` lays floors until one can be crossed by thought alone (`crossByThought`), with as much of it as the round asks, or as near to that as it finds. `place.ts` finds the board: a room with those flagstones where at least seven in ten of the board's stones are whole, level, clear and joined to where Mouse begins. Where the round's own size does not fit it takes an easier round's. The board lies by the lever: with its wall at the right end, or along the far side with the lever over the right end of that. The stones from which it can be reached are gold, and the lever is in the picture from above too where the stones are not made too small by it. Mouse begins, where one can, on a row from which the lever is seen. 11 of castles 1 to 24 have one on Mouse's way.

## Inside the walls (`src/minigames/walls/`)

Mouse's own way through the castle, and rough (#273): in at one mousehole and out at another, along inside the castle's hollow walls, by turns that Fox tells her once. In full: [WALLS.md](WALLS.md).

## The puzzle box (`src/minigames/box/`)

Mouse's third, and rough (#222): bars that slide past each other, the classic of the car park, as the **bolts** in the lid of a box. Each slides along its own length, under the finger, as far as the others let it. **With the gold one all the way to the right** the box opens by itself. A bolt in the way of one that is pushed shakes; *Undo* takes back a slide, *Again* all of them. One bolt moved twice in a row has made one slide.

The fewest slides are 3 or 4, 5 or 6, 7 or 8, 9 to 11 and 12 to 15 in the five rounds, and the par 25, 40, 55, 75 and 90 s. After one and a quarter times the par the next bolt to slide shines, with where to, worked out from wherever one has got to.

The **lids** (`lids.ts`, 24 for a round, and each the other way up as well) are made beforehand by `npm run boxes` (`tools/box/make.ts`, 15 s), so nothing has to be looked for as it begins; a test solves every one. The box stands on a metre of clear floor (`src/minigames/bench.ts`, which the next two share): every one of castles 1 to 24 has a place on Mouse's way.

## The clockwork (`src/minigames/cogs/`)

Mouse's fourth, and rough (#222): gear trains. A clock lies open on a bench: a blue wheel that drives, a gold one or two that are to turn as the arrow on them shows, pegs, and loose **cogs** of five sizes. **Drag a cog onto a peg:** if it touches one that turns, it turns at once, the other way about. The arrow is green when a wheel turns as shown, and red when it turns the wrong way: then it takes one cog more, or one less. Three in a ring jam. What is in the way of a cog is ringed in red.

**It lifts a grille** across the doorway into the next room on Mouse's way, where there is one that can be seen from the room (`src/minigames/gate.ts`; 23 of castles 1 to 24): that is shown first, nobody gets through it meanwhile, and once every wheel is right the picture goes to it as it goes up. Without one the clock only strikes.

**In a castle with a clock** ([MACHINES.md](MACHINES.md), *The clock*) it is that clock's own train, on the plate of its frame, or nowhere: there is no bench of cogs besides. It is seen whole or in pieces before she comes to it and after, it drives the castle's hands and bells, and *Mouse starts the clock: we’ll need it to strike* is so, for the strike is what hides whoever goes past the guards later.

| Round | Cogs needed, and to spare | Gold wheels | Pegs that lead there the wrong way | Par |
|---|---|---|---|---|
| 1 | 2 | 1 | no | 25 s |
| 2 | 3 | 1 | no | 40 s |
| 3 | 4 and 1 | 1 | yes | 55 s |
| 4 | 5 and 1 | 2 | yes | 75 s |
| 5 | 6 | 2 | yes | 90 s |

`works.ts` makes each from a train that works, checks that no fewer cogs would do, and turns every wheel so that its teeth are in the other's gaps. After one and a quarter times the par, one cog after another finds its own peg.

## The pipes (`src/minigames/pipes/`)

Mouse's, on the wall of a cloister ([MACHINES.md](MACHINES.md), *The water*), and rough: nothing about it has been ruled on by Ed. **Tap a pipe and it turns a quarter,** with the clock, **or drag it round** with the finger, either way (`turning.ts`); the water runs at once as far as the ends meet. As it is found it runs to the fountain in the garden. She has it out at the copper goose beside it instead. What it is for: [HEIST.md](HEIST.md), *The fountain stopped*.

- **The clockwork's question, with water for cogs:** what is joined to what, and does it get to the end? Both ask it by `reachFrom` (`src/minigames/reach.ts`). A cog is taken up and put on a peg; a pipe is on its wall already.
- **It is the castle's own:** the pieces turn on the castle's wall (`src/castle/machines/pipeWall.ts`), and its fountain sinks and its goose runs by the machine. This draws only the frame that the keys move, and the water that spurts where it stops. A round glass in the middle of each piece is blue while there is water in it.
- **`course.ts`** lays two ways from the top of the panel to its foot, one to the fountain and one to the goose. Where both go over a square, one piece does for both.
- **On a phone** a square is an eighth of the picture's height, all of it under the words. A cloister's walk is narrow, so the picture is wider than the page's own (`View.isWide`). On a keyboard: the arrows, and Space.
- **At its end** the picture goes to the fountain, which has stopped, and a heist's countdown waits meanwhile (`Playing.isSettled`; so it does as the mill stops). It leaves the fact `fountain dry`.
- After one and a quarter times the par, and seven quiet seconds, one piece after another turns itself right.
- **Every round** can be laid on the castle's wall, over the same goose (`layPipes`): a heist has the castle's own, of round 3, and by itself it has the round that is asked for.
- **By itself:** `?minigame=pipes&castle=goosemere&seed=7&heist&tavern=no`. In a heist: `?heist&try=pipes&castle=goosemere&seed=7`.

| Round | Taps it takes | Pieces on neither way | Par |
|---|---|---|---|
| 1 | 5 to 8 | 0 | 20 s |
| 2 | 8 to 11 | 1 | 30 s |
| 3 | 11 to 15 | 3 | 40 s |
| 4 | 14 to 19 | 5 | 55 s |
| 5 | 17 to 26 | 9 | 70 s |

**Its playtests.** Two fresh players, given only pictures and words, with time standing still between moves. Both knew at once what to do and won each time with no wrong tap, in 8 or 9: clear 4 to 5 of 5, fun 2 to 3, difficulty 1, which is too easy. Both liked the water that spurts from an open end. Neither could tell that the spout was a goose, seen down her own neck and cut off by the picture; both found that round 5 was the same as round 2, for the round was not heeded; the countdown ran on behind the look at the fountain, and blew a heist that had just been won; and *Again* was on two buttons. So since then she is seen from the side, with her bowl, and no desk stands before her where another wall is free; each round is its own; the countdown waits; and the words say *over the bowl, not to the fountain*. Past the guard, one was led by *on your right* and the other into a corner, by words that pointed at the book through a low wall: they now go by the way there. The one who had turned the pipes understood at once that they had put the guard at his dry fountain, and liked that best; the other, begun past them with the fountain running, only wondered whether the pipes were for that. Neither could tell which book was the jewelled one. A third player then had the third round, twice: 11 and 12 taps, none wrong, clear 4, fun 3 and 4, difficulty 2 and 3. The second wall had them think, for the straight way down to the goose is shut by its last bend. The dry fountain, with the guard looking at it and the pipes behind, was *the best thing in the test*. They too saw no goose, only a spout over a bowl, which is why the words name the bowl; found it a chore that a quarter turn back takes three taps; and could not tell the jewelled book, nor see it taken. So a drag turns a pipe back in one go now, and the goose is a whole one, who sits by her bowl. A fourth player named her at once, *a goose or duck*, but not her bowl, of pale stone then: it is copper now. A tap never missed them; of seven drags five did as they meant, so a shorter one is enough since. By itself, their second wall was not the one the water ran through, for the heist that began behind it had put the castle's own pipes back; it cannot now. Nobody new has played that.

A castle's pipes are one of the third round, whatever round of the heist it is; the first two players had the second, and found it too easy.

## The recipe (`src/minigames/brew/`)

Mouse's fifth, and rough (#222): *Mastermind* with bottles. It is `brew` in the code, for a castle has a recipe already. **Put bottles in the rack** in an order, by tapping or dragging; one let go on another changes places with it. **Tap the pot**, and the smoke says how near that was: **gold** for a bottle in its place, **blue** for one that belongs in another, none for the rest. In rounds 1 and 2 each bottle's smoke is over it; from round 3 all of it comes out of the pot together, and the words count it. A slate keeps every try. Once it is right the brew turns to gold.

Three bottles of 4, 6, 5 and 6 in rounds 1 to 4, and four of 6 in round 5; the par is 25, 40, 60, 75 and 90 s. After one and a quarter times the par, one bottle after another goes to its own place and stays.

Heists ask for these three one round harder than their own: fresh players found the first ones easy.

## The snatch (`src/minigames/snatch/`)

Bat's way with a cell: the keys off their hook on the wing, and then the lock. The drop needs a tall hall; this is the same kind of game for a jail one storey high. He goes round and round under the vault by himself, "languid and acrobatic; effortless movement, tricks and showing off" (Ed, 2026-12-27).

**The skill:** one button, at the moment. A light hangs on his way where what he wants lies straight ahead. It turns from white to yellow as he comes to it, and green: a press then sends him down, he has the keys in passing, and comes back up with a roll. The second time round it is the lock, and the door swings open as he lands. Pressed too soon or too late, he only goes round again, and is told which it was: time, never a bump or a noise.

| Round | Pace | The light is green for |
|---|---|---|
| 1 | 2.7 m/s | 0.52 s |
| 2 | 3.2 m/s | 0.4 s |
| 3 | 3.8 m/s | 0.3 s |
| 4 | 4.4 m/s | 0.23 s |
| 5 | 5 m/s | 0.18 s |

After two misses it is green 1.7 times as long, and after four he goes by himself as it turns. Every number is in `measures.ts`. None has been ruled on by Ed.

- **Where** (`lay.ts`): a ring in the air of the gaoler's own room, 0.85 to 1.3 m from its middle and as high as there is air, from which both the keys and a cell's door lie open; and a seat that sees the whole of it, with nothing that matters under a thumb. 51 of 60 jails of Houndsmoor have one, for the keys hang where Bat can have them and a door from one ring (`cellDoors` in `src/castle/chambers.ts`): on a wall in sight of the door with the most air before it and no door of the jail’s own standing open there, or on the bars beside that. Every vault is high enough: without that it was the keys that were round a corner. In the others he has the keys as Fox does. It is played in other castles too, by Bat, for one of the crew whom a guard has locked up ([HEIST.md](HEIST.md), *Caught*).
- **By itself:** `?minigame=snatch&round=1`, in a castle with a dungeon.
- **It opens the dungeon's own door,** and takes its own ring of keys; broken off, the door is shut again.

## The bonk (`src/minigames/bonk/`)

Ed, 2026-12-27: "If someone is caught by a guard, another character can knock the guard out or spring them from the dungeon?" This is the first of the two, played as whoever comes. A guard leads a friend off by the scruff, 8 m ahead. The player comes up behind him, out of his light, and presses **Bonk**: a cartoon bonk, stars round his head, and he is asleep on the floor and snoring. Nobody is hurt, and nothing is shot at anybody.

- **It opens with a look at the two of them** from the side, 2.6 s, which a push of the stick ends. The player walks as always, with *Crouch*, and only the button itself is a press, for the right thumb looks round.
- **He goes slowly** (0.45 to 0.5 m/s) along a level stretch of a real way. Every 6 to 8 s he stops, and 0.7 s later turns round and looks back for about 2 s, as far as his light falls. That stop is what to watch for.
- **Close in while he walks.** He can be bonked from within 1.2 m and from behind, and not while he is turned round. A run is heard 7 m off and a walk 1.9 m, so the last steps are on tiptoe. A noise, or a swing at nothing, has him round in no time, looking for 2 s.
- **The movements** are `held by the scruff` and `bonk` ([CREW.md](CREW.md)), made for each house's guards. What they swing is whatever came to hand, a loaf or a candlestick, by the seed.
- **It is over** when he is bonked, when he is sure of whoever follows him, or when he has reached the end of the stretch.
- **It is only where it can be done** (`place.ts`): on a stretch of 16 m or more with no stairs, on which he is in view for most of the first 7 m, with room for the camera behind whoever begins, and where a patient script (`patience.ts`) does it unheard, in the castle's own stone and furniture.

**Its playtests.** Two fresh players, given only pictures and words, with time standing still between moves, two goes each. All four went well, in 20 to 35 s, and were noticed 0 to 4 times: clear 3.1 of 5, fun 4.3 (4, 4, 5, 4). Both knew the goal within a second and called the blow funny and not unpleasant. Both were put behind the player badly after the opening look, looked for a button called *tiptoe*, could not tell when they were near enough, and had the guard behind their own head as they closed in. So since then whoever comes begins facing him, and only where there is room for the camera behind; the words say *crouch*; the button lights up when it would do it; the camera stands further to the side near him; the blow itself is seen from the side; and the words tell his stopping from his looking, a noise from a sight, and a swing from too far off from one from the front. That has not been played by anybody new.

In a heist it is played only once somebody is caught ([HEIST.md](HEIST.md), *Caught*). `?minigame=bonk&round=1` opens it by itself, with a guard who goes from one place in the castle to another. Its numbers are in `measures.ts`, and none has been ruled on by Ed.

## The great wheel (`src/minigames/wheel/`)

Dog walks a drawbridge down in the treadwheel by the gate: [MACHINES.md](MACHINES.md), *The gate found shut*.

## The wheel that stopped (`src/minigames/stopped/`)

A guard winds that drawbridge up, Dog has hold of his wheel from behind, and he goes to see why: [MACHINES.md](MACHINES.md), *The wheel that stopped*.

## Tuning by playing

`test/helpers/climbers.ts` has players that are scripts, each as quick, steady and careful as its kind: *master*, *practised*, *careful*, *poor*, *masher* (presses as fast as it can) and *random*. `test/helpers/shooters.ts` has the same for the shot, `test/helpers/droppers.ts` for the drop, and `test/helpers/gliders.ts` for the glide: *master*, *practised*, *middling*, *poor*, *wild*, and *idle*, which does nothing.

`node test/browser/heistPlaytest.ts` keeps a heist open so, from one scene into the next, walks and all. `node test/browser/playtest.ts serve` keeps a minigame open with time held still between moves, so that somebody given only its pictures and words can play it. `/new?heist&watch&castle=belfry-crag&seed=2` begins at the first scene past the guards of a castle's heist. `&dark` puts out the lamps of the room past the guards first, in a minigame by itself.

**The lock's playtests.** Three fresh players, given only pictures and words, with time standing still while they thought. All opened both their locks (rounds 1 and 2, 1 and 3, 2 and 5), knew at once what to do, and never put a piece in a wrong place for want of understanding; fun 3.5 of 5 each, and each wanted another. All nine wrong drags were dropped too high, for they took the piece to stay under the finger, which they could not see move. None was told that pieces turn: they guessed it, and gave rounds 2 and 3 only 2.5 for how clear they were. So turning is told of before anything else in every round that has it; a piece goes home where the lock glows and from further off in all rounds; a near miss is told from a wrong place; no piece needs three taps; a second tap in the same place turns the same piece; pieces stay on their own side; and the lock's help comes sooner. They thought the pars of rounds 2 to 5 short for a first try with a real thumb (a minute or more for round 2, several for round 5): nobody has timed that.

Three more played it after that (rounds 1 and 2, 2 and 3, and 4). Clear 5, 3.5, 4, 5 and 4.5; fun 3, 4, 3, 4 and 3.5; all wanted another. Nobody missed that pieces turn. All their wrong drags but three were still of height, and all three asked to see where a held piece would land: so the rim, and the way of a near miss. The one at round 4 got stuck, emptied the lock and began it afresh, and nothing had told them that pieces come out: so that is said. In a small room the closing shot was from inside a wall: the eye now stays in the open. The full lock is shown for longer. The rim, the ways and the longer end have been played by nobody new.

**The glide's playtests.** Six fresh players, given only pictures and words. The first three had two flights each: all got in, understood the goal at once, and gave it 4 of 5 for fun and 3 for how clear it was. They swung past rings after letting go, could not judge how far off a ring was, had the bat in the way, and were not told what most rings gave, which side a gust came from, or what *noticed* meant. So the spot was added, the bat levels at once, the camera went up, and each ring, gust and lantern has its words. The next three had one flight each, at rounds 1, 2 and 4: 8, 6 and 4 rings through the middle, against 1 to 3 in every flight before, with 0, 1 and 2 missed; clear 4, 4 and 3, fun 4 each. They took the spot for a firefly, lost it behind the bat, did not know what a flap was for, and overshot with small pushes. Since then the spot has a shape of its own and shows through the bat, the flap is told of once, and a small push does less; that has not been played by anybody new. *The plan says 24 s* was unclear to five of the six: a limit or a target? Those words are every minigame's.

**The snatch's playtests.** Three fresh players, given only pictures and words, with time standing still while they thought; two games each, at rounds 1 and 3, 2 and 4, 2 and 5. All knew at once what to do, and finished in 7 to 9 s with one press too late between them: clear 4 or 5 of 5, fun 3 or 4, and too easy (2, where 3 is right) but at round 5. All saw a masked show-off in him, and liked the roll with the keys best. All three asked to see the prisoner come out: in a heist that is the next scene, and by itself Dog now does. The ring round the keys turned green as the light did, which made two of one; the keys were pale; he sank out of the picture at the end; and the rounds felt alike. Since then only the light is green, he lands in the picture, and rounds 2 to 5 are quicker. That has been played by nobody new, and nobody has played it with time running.

**The drop's playtests.** Fresh players, given only pictures and words, two or three games each, in four goes with changes between them. All knew at once what to do, and "Bonk! Out like a candle" was what most of them liked best.

- **The first three** (a camera behind Bat): 6, 6 and 7 of 10, and 4 for round 5; 2 to 7 misses a game. The mark could touch the ring, or even be green, and miss; nothing said to wait for green, nor whether a miss was early or late; green was too short, and the picture turned too much to keep anybody in sight. So the ring became honest, the guards' rings go ahead of them, misses are told apart, and the view keeps to one place.
- **The next two:** 12 and 15 s for round 1 and 2 without a miss in a court and a hall; but in halls the mark and Dog went off the picture, a banner hid a guard, and green was still too short. So the seat is chosen for everybody to be in sight, and the moment goes slower.
- **The next three:** 4 to 7 of 10; one of them had 7 misses in round 5. Nothing said what the stick was for, and the pale mark, fainter still in the later rounds, was lost on a lit floor: "too hard because of eyesight, not skill". So the stick is told of, the mark and the rings have a dark edge, the mark is yellow before it is green, and it stays plain in every round.
- **The last two:** 6 and 7 of 10; four games with 12 hits and 2 misses, both let go before green. They found it easy, so rounds 2 to 5 were made harder, and that has been played by nobody new. Both would like far guards easier to see: the rings have been bolder since, and light up as the mark comes to them.

## Checks

- `test/climb.test.ts`: the rules of the climb on walls drawn by hand; that every way laid at every round can be climbed by plain leaps; that the players come out in the order of their skill, and wild pressing does badly; and on a real castle, that holds are on bare stone and clear of the banners, that it ends standing on the wall-walk, and that it begins in the open.
- `test/shot.test.ts`: the same for the shot, in a bare hall; and on a real castle, that every round has a place with every mark in plain sight.
- `test/fit.test.ts`: the lock's cuts over 200 seeds in every round, its rules, its help, and players in the order of their skill. `test/fitCastle.test.ts`: the doors it is on, in three castles.
- `test/trap.test.ts`, `box.test.ts`, `cogs.test.ts` and `brew.test.ts`: Mouse's four puzzles: their rules, their help, and that every one that is laid can be solved, by a solver. `test/trapCastle.test.ts` and the others so named: where they are in a heist's castle, and each solved there by a finger on the picture.
- `node test/browser/mouse.ts [folder]`: those four in the built page, solved by touch.
- `test/glide.test.ts`: the rules of the glide on ways drawn by hand; that it always ends inside; that players come out in the order of their skill; how fast the picture may turn. `test/glideCastle.test.ts`: on a real castle on its land, that the way, the rings, the bat and the camera are clear of stone, however it is flown.
- `test/bonk.test.ts`: the guard's walk and his looks back; that a patient player always does it, in every round, one who runs at him mostly doesn't, and one who does nothing never does. `test/watches1.test.ts` and `watches2.test.ts`: that every castle has a place for it.
- `test/drop.test.ts`: the drop's rules over a floor drawn by hand: where things fall, that green is a hit wherever a guard is on his round, its help, its words. `test/dropCastle.test.ts`: in a castle built round its heist, that the air, the floor and the view are clear, that everybody can be hit, and that it always ends.
- `node test/browser/minigames.ts [folder]`: in the built page, by thumb, sideways and upright.

## Not done

- The shot's marks are its own: the castle's chandeliers and torches can't be shot out, and nothing gets darker when a lantern goes out. A lantern hit does not call the guards off, nor the bell call them.

- **A climb to a balcony.** Tried two storeys up beside their rail: one castle in twelve had one that could be climbed, because the walls there are full of windows and the courts too narrow for the camera.
- **A climb from the ground to the top.** The climb to a window is 6 to 8 m of wall. The generator has no wall that is bare for much more.
- The glide's lantern is its own, on whatever stone is nearest: no guard holds it.
- Any of the crew climbs in the same way; the bat might rather flutter.
- No music of its own: in a heist the band goes on, and follows the plan's clock.
