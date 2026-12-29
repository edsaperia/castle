# The pipes (`src/minigames/pipes/`)

One of [the minigames](../MINIGAMES.md).

Mouse's, on the wall of a cloister ([MACHINES.md](../MACHINES.md), *The water*), and rough. **Tap a pipe and it turns a quarter,** with the clock, **or drag it round** with the finger, either way (`turning.ts`); the water runs at once as far as the ends meet. As it is found it runs to the fountain in the garden. She has it out at the copper goose beside it instead. What it is for: [heist/guards.md](../heist/guards.md), *The fountain stopped*.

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

A castle's pipes are one of the third round, whatever round of the heist it is, for the second is too easy.
