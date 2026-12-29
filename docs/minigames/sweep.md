# The sweep (`src/minigames/sweep/`)

One of [the minigames](../MINIGAMES.md).

Fox's, from *Frogger* ([issue #222](https://github.com/edsaperia/castle/issues/222)). **Rough**: plain shapes, and sounds borrowed from the others. Lanterns swing on their chains down a long floor, each throwing a pool of light to and fro. Fox goes from dark to dark, to the gold line at the far end.

**The skill:** a dash goes to a dark strip between two rows, which no light ever reaches. An arrow stands at each that can be reached ([DEEDS.md](../DEEDS.md)): on the **left** and the **right** of the next strip, **two ahead**, straight on over two rows at once, and **across**, to the other side of the same one (not from the middle, where Fox begins). A press goes, at once: as the light leaves. The dots on each way are red where there is light just now. There is no stick; on a computer it is A, D, W and S. In the light for a tenth of a second, Fox is seen and is back in the last dark strip, 0.9 s the poorer; after that the pools are a little smaller.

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

`floor.ts` has the lights and `wayThrough`, which looks for a way by those arrows (`reachFrom`) that stays dark, moment by moment: a floor without one, from any of three moments, is not used. `sweep.ts` is the run, `place.ts` finds the floor, and `test/helpers/sweepers.ts` plays it by a script. In a heist it is Fox's (`src/heist/games/sweep.ts`).
