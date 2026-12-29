# The drop (`src/minigames/drop/`)

One of [the minigames](../MINIGAMES.md).

Bat's second. "Bat drops things to knock people out, and also to deliver items between characters e.g. keys" (Ed, 2026-12-27). Bat flies round and round a hall or a court with something in their feet, and lets go of it: a ham, a flowerpot or a bag of flour on a guard's head, or a ring of keys or a rope into a friend's waiting paws. Whoever plays, it is the bat that flies.

**The skill:** it falls on ahead at Bat's own speed, so it is let go before they are over anybody. **A mark on the floor** shows where it would fall if it were let go now, with a dotted line down to it, which turns yellow as it comes up to somebody and **green** when it is a hit. Bat goes round without being steered; the stick leans them to one side of their way, whichever way it is pushed in the picture, and let alone they go back to the middle of it. In round 1 nothing need be steered to. ***Let go*** comes up beside whoever it is for, over the floor's marks ([DEEDS.md](../DEEDS.md)), 1.2 s before the mark is nearest to them, with a ring that closes on its rim until then; half a second after, it is gone till the next time round. It is faint while Bat would pass them too far off to hit. A press anywhere on the right half is one on it, for the eyes are on the mark.

- **Green means a hit,** and so does a tenth of a second after it, for a thumb that is a moment late. The mark is green just when it touches the **ring** round whoever the thing is for. For a guard who walks, the ring is a little ahead of him, where he will be when it lands. He paces more or less the way Bat flies, so that the mark goes over him every time round.
- **The moment to let go goes slower** as the mark comes up to somebody. The clock counts the seconds that really go by.
- **A miss** is told as too soon, too late or too wide. Something else is fetched, for another time round. It is heard: a guard near by looks up from his round, and the page sends `heist-noise` as for anything that falls ([CLATTER.md](../CLATTER.md)). A thing that comes down beside a friend still counts, with the noise.
- **It always ends.** After two misses at one thing the mark is whole and the ring half as wide again; after six, or six times round without letting go, the crew do without it.

| Round | Things, in turn | Guards pace | Mark | Hit within, head and paws | To be steered to | The moment goes at | Draughts | Speed |
|---|---|---|---|---|---|---|---|---|
| 1 | friend, guard, friend | – | whole | 1.05 m, 1.15 m | not at all | 0.55 | – | 3.9 m/s |
| 2 | guard, friend, guard | 1 m each way | whole | 0.9 m, 0.98 m | 40% | 0.78 | – | 4.6 m/s |
| 3 | guard, friend, guard | 1.4 m | nearly whole | 0.85 m, 0.94 m | 55% | 0.88 | light | 5.1 m/s |
| 4 | friend, guard, friend, guard | 1.6 m | a little fainter | 0.83 m, 0.92 m | 55% | 0.88 | more | 5.3 m/s |
| 5 | guard, friend, guard, guard | 1.8 m | fainter | 0.78 m, 0.87 m | 60% | 0.94 | most | 5.7 m/s |

*To be steered to* is how far off the middle of Bat's way somebody may be, as a share of the free air to that side.

A rope and a bag of flour fall shorter than the rest, for the air slows them. Every number is in `measures.ts`.

**Seen from one place,** to a side of the way round and above it, which leans after Bat but never so far that whoever the thing is for is lost. It is chosen for each hall: everybody below is in plain sight of it, not behind stone or a banner, nor under the words or a thumb, and if it can be helped not behind a chandelier. From behind Bat the mark and the people are lost with every turn. The friend has a lantern beside them, and the page's one warm light, to be seen by at night.

| File | |
|---|---|
| `space.ts` | Finds the way round: the largest oval of free air in a tall room or a court, 3.9 to 6.4 m up, clear of chandeliers. Where something let go on it comes down, stopped by walls |
| `lay.ts` | Where the friend stands and the guards walk: places where things do come down when they are let go on the way, so that everybody can be hit, with every thing that is for them |
| `seat.ts` | Where it is seen from, and how that leans |
| `drop.ts`, `things.ts` | The rules, as plain numbers, and what is dropped |
| `onPage.ts`, `view.ts`, `words.ts`, `sounds.ts` | The body, the friend, the guards and the camera; the drawing; what is said; what is heard, with sounds that there were already |

**In a heist:** Bat's own way seldom goes through a hall high enough, but Bat needs no way to one. So `src/heist/drops.ts` finds a room that a later beat of *another* of the crew goes through, where Bat can bring them something first and knock out whoever guards it: `findBringing(plan, castle, round, 'key')`. It is not in the plan yet: that is for the links between scenes ([links.md](../heist/links.md)). The search stops every few milliseconds. By itself the page looks for one all at once, in the largest rooms in an order from the seed.
