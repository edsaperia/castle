# The climb (`src/minigames/climb/`)

One of [the minigames](../MINIGAMES.md).

Up the castle's outside wall. There are two kinds:

- **To an open window**, high up in a tall wall: how a heist opens (Ed, 2026-12-27: "we should zoom in on fox in the middle of scaling a tall wall and help him up to an open window"). The climber is part of the way up already, a paw out for the next hold, and hauls itself in over the sill at the end. They come down 2.2 to 3.1 m inside where there is room, for nearer the wall the camera has no place.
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

Every number is in `measures.ts`.

| File | |
|---|---|
| `wall.ts` | Finds walls on any castle: outside wall with a wall-walk on top, 6 to 14 m wide, straight or gently bent, with air before it for the camera. It lays each out flat, tries the real stone for ledges, slits and buttresses, and finds the low places in the battlements. A climb is on one of the best three, chosen by the seed |
| `holds.ts` | Lays the holds: a way up in legs across the wall, too far apart to skip from one to the next, in which each hold is a plain leap from the one before; and a few others beside it. Off the castle's banners, torches, ivy and roses |
| `climb.ts` | The climb itself, tick by tick, as plain numbers on the flat wall |
| `onPage.ts` | The climber's body and the camera on the real wall. `climbToWindow(castle, round, seed)` is the climb to the castle's open window, if it has one; `climbIn(castle, round, seed)` is the climb a castle has, and **`climbStart(climb)` is where it begins**: the climber's feet and facing, and the camera's place, for a flight to end at |
| `view.ts`, `src/props/climbingHolds.ts` | The drawing: about ten draws |
| `words.ts` | All that is said |
| `sounds.ts` | All that is heard ([SOUNDS.md](../SOUNDS.md)), from the run's `happenings` |

**The open window** (`src/castle/climbWindow.ts`). A heist's castle has one, chosen as its stone is dressed, for only then is it known what stands before a wall:

- in a castle with a climbing tower, in the tower's highest chamber, on the third floor or the fourth; in any other,
  in a room or corridor on the fourth floor or higher (12 m), over two storeys or more of straight wall at least 4.6 m wide, with 4.8 m of open air before it, and clear of balconies, roofs and the piers that come down from a bridge higher up;
- among those, the best by how near it is on foot to the climber's first stop (no more than 38 cells), and then by more clear storeys, more air, more width, and how far one sees from there.

The dressing leaves out its glass, and any window right under it, buttresses, flying buttresses and banners on that wall, and keeps the way on from it clear of furniture. `features/openWindow.ts` draws its casements, its curtain and its light, and puts something solid in it, so that nobody who walks in the room falls out. `Sightlines` is told of it, for one sees in and out by it.

**Its camera** is up to 8.4 m out and turned up to 35° along the wall, to whichever side shows the most beyond it (`seenFrom` in `wall.ts`). It is well over the climber at first, so that the window is in the picture from the start or soon after; at the end it follows them in. Looking down past them at the ground instead, one feels no higher, and cannot see where one is going.

**The clean spring is shown first** (`showing.ts`, #287): in round 1, before any press counts, the climber leaps by itself, and again just as the ring closes, at less than half the pace, with the button lit as it is to be pressed: *Watch. Press Leap…*, *…and again, just as the ring closes.* and *Now you.* It takes some 3 s, and is shown until somebody has made a clean spring of their own on that device.

**What helps whoever climbs for the first time:** every hold that a leap goes to from here has a light behind it, and more of them while a press would be a clean spring. In round 1 the ring is on the next hold of the way whenever the stick is let go, and a leap where nothing is in reach goes to what is, further round to a side. The words count the metres down, and say what a fall came of.
**Pressing wildly:** a leap pressed far too soon is a *fumble*, and each in a row costs more than the last, up to four times as much, in time (0.45 s) and in grip (9%). So hammering the button takes twice as long as care does. **What comes after ivy** is laid in reach of where the ivy will have slid to, for 1.8 s of thinking in the first round and 0.6 s in the last.

**The campaign's castles** ([CAMPAIGN.md](../CAMPAIGN.md)). Below five floors a castle seldom has a window to climb to by itself, so the first five are given [a tower for it](../FLOORPLAN.md#the-climbing-tower-climbingtowerts). The climb is 6 m in the first three and 10 m in Goosemere and Bearbridge; Owlscar and Foxhall have a window by themselves. Without either it is 2 to 3 m over the battlements.

**How many castles have one:** by itself a castle has one in 6 of 10; `firstHeistPlan` goes on to the next seed's castle, up to five, until one has.

A castle with an irregular wall over a gorge may have no wall to climb, and says so. In an octagonal wall the climb is 7 m wide and shorter. A castle of four floors or fewer has a curtain wall only one storey high, and its climb is a traverse with no swing.
