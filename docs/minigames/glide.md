# The glide (`src/minigames/glide/`)

One of [the minigames](../MINIGAMES.md).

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

The lantern's light goes to and fro across the way; whoever is in it is seen, which counts as a noise, as a brush with stone does. Every number is in `measures.ts`.

| File | |
|---|---|
| `course.ts` | Finds the way in any castle, backwards from a window, 3 m at a time, following the best forty ways at once. It keeps 1.9 m of air all round it, turns no tighter than a circle of 14 m, and likes to pass close by stone; where there is none like that, 1.55 m, 10 m and steeper dives will do. The windows are those of the third floor and up, 1 m wide or more, one storey high, with a place to stand inside and open air before them |
| `hoops.ts` | Lays the rings and the lanterns along it: clear of stone, within the bat's reach, each in sight of the one before. How far from the way one may be, at each place |
| `glide.ts` | The rules, as plain numbers |
| `onPage.ts` | The body, the camera, and the way in over the sill |
| `view.ts` | The drawing: all the fireflies are one draw, and the rest four to eight, under 4,000 triangles |
| `words.ts`, `sounds.ts` | What is said and heard, with sounds that there were already |

**What it costs:** finding a way takes 0.1 to 0.7 s on a computer, in steps of a few milliseconds. The search tries the castle's own stone, so it needs nothing from the floor plan.

**Not under bridges.** The castles' bridges lead into closed courts 8 to 12 m across, and flying buttresses span 3.4 m, so a way under one could not go on from there.
