# The beam and the ledge (`src/minigames/balance/`)

One of [the minigames](../MINIGAMES.md).

The first rough stretch of **Fox's own way through a castle** ([issue #273](https://github.com/edsaperia/castle/issues/273): "fox sneaks and balances and climbs"): along a ledge outside, high up, from one window to another, and over a tall hall by a beam, from wall to wall. **Rough**: plain shapes, and sounds borrowed from the others.

**The skill:** the steady paw's thumb, and *keep from touching*. Hold the button to go, upright, with a pole across the paws; every step rocks Fox, and a lean grows of itself. The stick, left and right, is all that keeps it from growing; pushed up as well, it goes faster and rocks more. Let go, and Fox is down on all fours, where nothing moves it but a lean goes only slowly (in 1.6 s or so), so it is no cure for one. **That is for the gusts:** they are seen coming for 1.1 s, by streaks in the air and by the pole, which reddens as the sleeper's hook does, and push whoever is up. **Or lean into it and stay up,** which is bolder and worth as much.

- **By a whisker:** down in the last 0.4 s before a gust, time slows for a blink, and a second comes off the clock.
- **Slipped,** Fox hangs by the front paws from its side, and after 1.2 s climbs up as soon as the button is let go and held again (or by itself after 7 s), 0.8 m further back and a little steadier. So holding on and doing nothing hangs there. Nobody falls.
- **On a ledge** the wind is always off the wall, and whoever leans on the wall comes off it with a push that has to be caught: holding on and doing nothing slips. Each touch of it within a few seconds pushes harder, so leaning on it all the way is no way along.
- **On a short way** the calms are shorter, down to half, so that a ledge of 7 m has two gusts or three; at round 1 the first is 1.4 s later, for one to learn to go, and there may be only that.
- **From the ledge to the beam** Fox is down for 1.1 s, when no stick is heeded, and no gust comes for 3 s.
- A small lantern stands at the end of each.
- It is over at four times its par.

**Along a rope** (Ed, 2026-12-27: "I think fox uses the tightrope by the way, and bat sets it up"): the same, on a level rope that Bat has pulled tight ([ROPES.md](../ROPES.md)), with one thing more. **The rope swings:** a gust sets it going, crouched or not, and it takes some 2 s to hang still again; whoever gets up before that is tipped by it. So after a gust one waits for the rope, or goes at once and leans with it. It gives under Fox by 22 cm in its middle, and is drawn so (`castle.ropes.bend`). To try it: `?minigame=balance&rope&round=1&seed=8`, which leaves the longest rope there is a place for, from a walk on the walls, where Bat has left none. **In a heist** it goes over a high bridge that is let down ([WAYS.md](../WAYS.md), *Bat's rope over a let-down bridge*).

| Round | Calm between two gusts | A gust pushes | A lean grows | Steps rock it |
|---|---|---|---|---|
| 1 | 4.4 to 5.6 s | 4.2 | 2 | 1 |
| 2 | 3.9 to 5.2 s | 4.6 | 2.7 | 1.5 |
| 3 | 3.4 to 4.7 s | 5 | 3.4 | 2 |
| 4 | 3 to 4.2 s | 5.4 | 4.1 | 2.5 |
| 5 | 2.6 to 3.8 s | 5.8 | 4.8 | 3 |

**What it needs of a castle:** for a beam, an indoor room two storeys high with two walls 4.5 to 14 m apart, square to the way between them, and no chandelier within 1.5 m of it, nor a banner within 0.8 m. For a ledge, two windows on one straight wall and floor, upstairs, as far apart, with open air before them. By itself it is a ledge and then a beam, where there are both.

**Where a heist's way goes round a barred door by a ledge, it is played on the castle's own** ([WAYS.md](../WAYS.md), *Fox's ledge*): `alongLedge` makes the course from it. Elsewhere the beam, its two dark openings and the ledge are put there for it, and gone after.
