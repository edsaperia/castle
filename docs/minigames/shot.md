# The shot (`src/minigames/shot/`)

One of [the minigames](../MINIGAMES.md).

Across a great hall, a court or a gate hall, over the fox's shoulder: put out the lanterns, cut the rope that a sack hangs on, ring the bell. Never at anybody.

**The skill:** point with the stick, or by swiping with the right thumb (the mouse, on a computer). The bow sways. **Hold the button: the eye comes from the shoulder to the sight over the bow, as the long shot's to its glass, and the breath is held: the ring closes and the bow steadies. Let go to shoot.** It is one way of shooting for both (#366, #353): let go before the eye has come most of the way, 0.28 s of 0.4 s, and it was a tap or a swipe to look round, and nothing is loosed. At the sight the stick and a swipe turn the bow by half what they do at the shoulder, so that a thumb that drifts as it holds does not throw the aim; coming to the sight moves nothing in the middle of the picture, for the eye looks all the while at what is aimed at. Let go within a quarter of a second after the ring was gold, and the bolt goes where it was gold: a hand is no quicker than *Gold: let go!*. It says as it begins why a thief shoots at these: too much light, what we need is in the sack, and one ring of the bell tells the others the way is clear. What is said just now is at the foot of the picture, clear of the marks. A finger on the picture that moves 6 px or more is looking round and holds no more, though it went down as a press (`Playing.swipeLooks`, in `play.ts`): a swipe to look is never a shot, and of two thumbs, one still on the button and the other swiping to aim, lifting the still one shoots. When the time runs out it says so (*Out of time.*), and in its last third the seconds left are said beside the bolts. The breath lasts a few seconds, and then the bow shakes. A bolt falls as it flies (8 cm at 7 m, 40 cm at 16 m), and lanterns and sacks swing: far shots are aimed over the mark, and ahead of it. In a heist, *Too much light in here. Out with the crossbow.* is said first. After a miss one is told which way it went, and from round 4 that there is no gold ring. The bow takes a second and a half to wind, which the ring shows, and there are only three or four bolts to spare. In the first three rounds the ring turns gold when a bolt loosed now would hit; after that it is one's own eye. The bow turns no faster than half its pace near a mark, so that a thumb can settle on it, and faster after the stick has been pushed all the way for a moment. A rope can be cut anywhere along it.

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
| `place.ts` | Finds a room, somewhere to stand in it, and places on its walls for the marks, each in plain sight all along its swing, and nothing near the camera: `rangeIn(storeys, level, round, seed)`. |
| `shot.ts` | The shot itself, tick by tick. The bolts are the prototypes' own (`src/play/bolts.ts`) |
| `onPage.ts`, `view.ts`, `words.ts`, `src/props/shotTargets.ts` | The body and the camera, the drawing, and all that is said |
| `sounds.ts` | All that is heard ([SOUNDS.md](../SOUNDS.md)) |

A bolt wasted costs twice, as a mistake and a noise. A mark left when the bolts are gone makes it *badly* at best.

Its marks are its own: the castle's chandeliers and torches can't be shot out by it, and a lantern hit does not call the guards off, nor the bell call them.
