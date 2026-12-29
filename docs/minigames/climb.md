# The climb (`src/minigames/climb/`)

One of [the minigames](../MINIGAMES.md).

Up the castle's outside wall. There are two kinds:

- **To an open window**, high up in a tall wall: how a heist opens (Ed, 2026-12-27: "we should zoom in on fox in the middle of scaling a tall wall and help him up to an open window"). The climber is part of the way up already, a paw out for the next hold, and hauls itself in over the sill at the end. They come down 2.2 to 3.1 m inside where there is room, for nearer the wall the camera has no place.
- **Over the battlements** on to the wall-walk: everywhere else, and in a heist whose castle has no such window. It starts on a ledge.

**The skill:** every hold that one can go on to has a button on it ([DEEDS.md](../DEEDS.md)), and one presses the hold one wants (Ed, 2026-12-29: "Where you're e.g. climbing a wall, we could have multiple buttons for each hold within reach."), one thumb after the other. There is no stick and nothing in the corner. **Pressed just as the paws land it is a clean spring**, which goes a third further, faster, and tires nothing; so good climbers skip holds, and go up in half of the time that careful ones take. While the paws are in the air a gold ring closes on each button that can be next, and its rim is gold for as long as a press is in time. Pressed far too soon it is a fumble, and the paws need a moment. Falls come only from what gives and from tired paws.

**Which holds have one** (`offers.ts`), three at the most:

- the one that leads on best, by the fewest leaps from there to the top;
- a **gamble**, if there is one: what gives, or what only a clean spring reaches, that is as far on or further. The last is there only from the leap before until the moment has gone;
- others that lead on. Where nothing else can be chosen, one to the side, which leads neither on nor back.

None is within 95 cm of another as they are seen, which is a button's width on the wall. The holds' kinds are told by how they look: the button is open in the middle, and has no word but for whoever hears the page. **On a computer** each has a key, which lies round S as the hold does round the paws (W over them, Q and E to either side of that, A and D level), and is written on it; or it is clicked, for the mouse is free.

| On the wall | |
|---|---|
| **stone** | a good hold; hanging on it tires the paws |
| **ledge** | to stand and rest on; a fall ends on the nearest one below |
| **loose stone** | dark, cracked and askew; it falls a moment after it is touched, and the hole it leaves is a good hold |
| **ivy** | slides down, and tears |
| **beam** | pressed, it has the hook thrown at it. On the rope the far hold has the button, and its ring closes as the swing comes to where letting go carries one there. Pressed at another time the paws keep the rope, and it is a fumble |
| **the battlements** | every low place in them can be gone over, from any hold near enough under it |
| **the guard** | goes by below with a lantern from round 3. Whoever moves in his light is heard: he stops and looks up |

After a fall it is a little kinder: more time on loose stones and ivy, and a longer moment for a clean spring. After five falls, or two and a half times the par, a rope is let down from above.

| Round | Way | Leaps, of the longest | Loose and ivy | Swings | Guard every | Paws last | Clean spring: before to after |
|---|---|---|---|---|---|---|---|
| 1 | 17 m | 55–75%, half of them short | 0, 12% | 0 | – | 16 s | 0.14 to 0.28 s |
| 2 | 29 m | 60–82% | 15%, 15% | 1 | – | 13 s | 0.12 to 0.24 s |
| 3 | 23 m | 65–88% | 22%, 18% | 1 | 13 s | 11 s | 0.11 to 0.21 s |
| 4 | 26 m | 72–93% | 30%, 20% | 1 | 11 s | 9 s | 0.10 to 0.18 s |
| 5 | 29 m | 78–97% | 36%, 22% | 2 | 9.5 s | 7.5 s | 0.09 to 0.15 s |

Every number is in `measures.ts`.

| File | |
|---|---|
| `wall.ts` | Finds walls on any castle: outside wall with a wall-walk on top, 6 to 14 m wide, straight or gently bent, with air before it for the camera. It lays each out flat, tries the real stone for ledges, slits and buttresses, and finds the low places in the battlements. A climb is on one of the best three, chosen by the seed |
| `holds.ts` | Lays the holds: a way up in legs across the wall, too far apart to skip from one to the next, in which each hold is a plain leap from the one before; a choice beside a hold of it, where there is room; and a few others. Off the castle's banners, torches, ivy and roses |
| `climb.ts` | The climb itself, tick by tick, as plain numbers on the flat wall |
| `offers.ts`, `buttons.ts` | Which holds can be pressed now; and their buttons, with their keys, as the page is given them |
| `onPage.ts` | The climber's body and the camera on the real wall. `climbToWindow(castle, round, seed)` is the climb to the castle's open window, if it has one; `climbIn(castle, round, seed)` is the climb a castle has, and **`climbStart(climb)` is where it begins**: the climber's feet and facing, and the camera's place, for a flight to end at |
| `view.ts`, `src/props/climbingHolds.ts` | The drawing: about ten draws |
| `words.ts` | All that is said |
| `sounds.ts` | All that is heard ([SOUNDS.md](../SOUNDS.md)), from the run's `happenings` |

**The open window** (`src/castle/climbWindow.ts`). A heist's castle has one, chosen as its stone is dressed, for only then is it known what stands before a wall:

- in a castle with a climbing tower, in the tower's highest chamber, on the third floor or the fourth; in any other,
  in a room or corridor on the fourth floor or higher (12 m), over two storeys or more of straight wall at least 4.6 m wide, with 4.8 m of open air before it, and clear of balconies, roofs and the piers that come down from a bridge higher up;
- among those, the best by how near it is on foot to the climber's first stop (no more than 38 cells), and then by more clear storeys, more air, more width, and how far one sees from there.

The dressing leaves out its glass, and any window right under it, buttresses, flying buttresses and banners on that wall, and keeps the way on from it clear of furniture. `features/openWindow.ts` draws its casements, its curtain and its light, and puts something solid in it, so that nobody who walks in the room falls out. `Sightlines` is told of it, for one sees in and out by it.

**Its camera** is turned up to 35° along the wall, to whichever side shows the most beyond it, and begins up to 8.4 m out and well over the climber, with the window in the picture where there is room for it (`seenFrom` in `wall.ts`). From there it comes in to 5 m, the same way, as the climb is the player's, and the first buttons come up as it is there: from further off, two holds a leap apart are nearer to each other than two thumbs. At the end it follows them in.

**Whoever climbs for the first time** is told nothing: a ring on a hold just over the paws, and nothing else on the page to press. In round 1 nothing goes on until the first is pressed (for 20 s at the most, or it would never end), so that no paws tire while somebody still looks. Whoever has pressed nothing for 5 s is told *Press a hold.*; after five leaps with no clean spring, in the first two rounds, *Press the next as its ring closes.*; and after a fumble, *Too soon. As the ring closes.* The words count the metres down, and say what a fall came of. They are at the foot of the picture, for the holds are over the climber's head.

**Pressing wildly:** a hold pressed far too soon is a *fumble*, and each in a row costs more than the last, up to four times as much, in time (0.45 s) and in grip (9%); each leap that lands well makes one good again. So hammering the buttons takes twice as long as care does. **What comes after ivy** is laid in reach of where the ivy will have slid to, for 1.8 s of thinking in the first round and 0.6 s in the last. And on ivy the paws go a fifth further than from a stone.

**How the scripted players do** (`test/helpers/climbers.ts`), quality and seconds, the middle of sixty climbs of a bare wall:

| Player | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| master | 1.00, 4 s | 1.00, 6 s | 1.00, 6 s | 1.00, 6 s | 1.00, 8 s |
| practised | 1.00, 7 s | 1.00, 12 s | 1.00, 10 s | 1.00, 11 s | 1.00, 13 s |
| careful | 0.94, 13 s | 0.90, 21 s | 0.84, 19 s | 0.76, 22 s | 0.58, 28 s |
| poor | 0.86, 16 s | 0.80, 27 s | 0.65, 23 s | 0.45, 30 s | 0.00, 55 s |
| masher | 0.07, 37 s | 0.17, 37 s | 0.00, 35 s | 0.05, 36 s | 0.11, 39 s |
| hammerer | 0.13, 36 s | 0.17, 36 s | 0.02, 34 s | 0.04, 36 s | 0.10, 39 s |
| random | 0.92, 13 s | 0.80, 25 s | 0.40, 26 s | 0.16, 35 s | 0.00, 42 s |

**The campaign's castles** ([CAMPAIGN.md](../CAMPAIGN.md)). Below five floors a castle seldom has a window to climb to by itself, so the first five are given [a tower for it](../FLOORPLAN.md#the-climbing-tower-climbingtowerts). The climb is 6 m in the first three and 10 m in Goosemere and Bearbridge; Owlscar and Foxhall have a window by themselves. Without either it is 2 to 3 m over the battlements.

**How many castles have one:** by itself a castle has one in 6 of 10; `firstHeistPlan` goes on to the next seed's castle, up to five, until one has.

A castle with an irregular wall over a gorge may have no wall to climb, and says so. In an octagonal wall the climb is 7 m wide and shorter. A castle of four floors or fewer has a curtain wall only one storey high, and its climb is a traverse with no swing.
