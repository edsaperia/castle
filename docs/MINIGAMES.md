# Minigames

Ed, 2026-12-27: "You can also make a crossbow shooting minigame, and a climbing/grappling hook one." They are pieces of play that a heist's plan can place as beats ([HEIST.md](HEIST.md), [issue #94](https://github.com/edsaperia/castle/issues/94#issuecomment-8110956456)). The first is **the climb**.

`minigames.html` plays one by itself: which, at which round, in which castle and at what hour. It opens the castle's page with `?minigame=climb&round=2&seed=6&time=night`; the card at the end has *Again*, the rounds either side and *Another wall*. With nothing asked for in the address, the castle is just as it was. The prototypes' switch is not needed.

## What they share (`src/minigames/`)

| File | What it is |
|---|---|
| `frame.ts` | The **round** (1 to 5, how hard it is), what the thumbs ask for in a tick, and the **result**: quality from 0 to 1, a grade (*well*, *slowly* or *badly*), the seconds against its **par**, noises, mistakes and clean moves. For the clock, the loot, the music and the narrator |
| `minigame.ts` | What a minigame is to the page: it begins somewhere in a castle at once, or says that the castle has no place for it, and then gives a body, a camera, words, a word for its button and a meter, picture by picture |
| `minigames.ts`, `names.ts` | The list, and the names for pages that need none of the code |
| `play.ts`, `hud.ts`, `minigames.css` | On the castle's page: it takes the stick, the button, the body and the camera while it lasts, and gives them back. `begin(name, round, seed, done)` is how a heist starts one |
| `stage.ts`, `src/castle/features/minigames.ts` | Where it draws |

- **The controls** are one stick and one button. On a phone the left thumb points, and **a tap anywhere on the right half** is the button: its round is only there to say what it does now. On a computer: W A S D or the arrow keys, and Space or a click.
- **It always ends.** A mistake costs time, noise or loot, and never stops the heist.
- **The same castle, round and seed** give the same minigame.
- **Grades:** on par is a quality of 0.75, half as long again 0.5; each noise takes 0.07 and each mistake 0.05 besides the time they cost. *Well* is 0.7 or more, *slowly* 0.35 or more. With help it is at best *badly*.

## The climb (`src/minigames/climb/`)

Up the castle's outside wall and over the battlements on to the wall-walk. It starts with the climber already on a ledge.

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
| `onPage.ts` | The climber's body and the camera on the real wall. `climbIn(castle, round, seed)` is the climb a castle has, and **`climbStart(climb)` is where it begins**: the climber's feet and facing, and the camera's place, for a flight to end at |
| `view.ts`, `src/props/climbingHolds.ts` | The drawing: about ten draws |
| `words.ts` | All that is said |
| `sounds.ts` | All that is heard ([SOUNDS.md](SOUNDS.md)), from the run's `happenings` |

Of the first 15 castles that the page makes, 14 have a wall to climb; the other, with an irregular wall over a gorge, has none, and says so. In an octagonal wall the climb is 7 m wide and shorter. A castle of four floors or fewer has a curtain wall only one storey high, and its climb is a traverse with no swing.

## Tuning by playing

`test/helpers/climbers.ts` has players that are scripts, each as quick, steady and careful as its kind: *master*, *practised*, *careful*, *poor*, *masher* (presses as fast as it can) and *random*.

`node test/browser/playtest.ts serve` keeps a minigame open with time held still between moves, so that somebody given only its pictures and words can play it.

## Checks

- `test/climb.test.ts`: the rules of the climb on walls drawn by hand; that every way laid at every round can be climbed by plain leaps; that the players come out in the order of their skill, and wild pressing does badly; and on a real castle, that holds are on bare stone and clear of the banners, that it ends standing on the wall-walk, and that it begins in the open.
- `node test/browser/minigames.ts [folder]`: in the built page, by thumb, sideways and upright. CI does not run it.

## Not done

- **A climb up a tower or a high hall.** Tried for balconies, two storeys up beside their rail: one castle in twelve had one that could be climbed, because the walls there are full of windows and the courts too narrow for the camera. The floor plan ([#106](https://github.com/edsaperia/castle/pull/106)) could leave room for one.
- Any of the crew climbs in the same way; the bat might rather flutter.
- No music of its own: in a heist the band goes on, and follows the plan's clock.
