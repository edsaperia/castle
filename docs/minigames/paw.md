# The steady paw (`src/minigames/paw/`)

One of [the minigames](../MINIGAMES.md).

Fox's, from the wire loop and *Operation* ([issue #222](https://github.com/edsaperia/castle/issues/222)). **Rough**: plain shapes, and sounds borrowed from the others. A guard is asleep at his table with his head on his arms, and his keys hang on a crooked hook behind him. Fox brings the ring along the hook, over every bend and off its end.

**The skill:** hold the button to lift the ring off the wire, move it with the stick, and let go to hang it on the wire again. **The hook heaves with each of his breaths**: a ring that hangs on it goes with it, and one that is held up is struck by it. So it is brought from dip to dip, a breath to each; the wire reddens for 0.8 s before the breath comes. Let go on a slope, the ring slides back to a dip.

- **It shows itself** (`showing.ts`): until Fox takes hold, a ghost of the ring is lifted, goes over the first bend and is let down in the next dip, in two seconds, again and again, and the page's stick leans and its button lights as they are to be used (`shows` of a `Playing`, for any minigame). **In the first castle** the first lift is given a whole stillness, however late in the breath it is begun, and until then he says only how it is lifted. The keys' wire is twice as thick as the crown's, with a dark edge, for it to look like a hook, and hangs by a strap from the gaoler's belt, who has no halberd there to stand across it (`beltHook` in `src/props/crookedHook.ts`).
- **Both thumbs:** its words say that one thumb holds and the other steers, and in a heist, where it is a rough one, *Leave it* comes after 12 s and not 30 (`leaveAfter` of a `Playing`), for a new player held with one thumb alone and was stuck (#429).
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

**What it needs of a castle:** 1.6 m of bare wall in a room with a ceiling, and 2.8 m of clear floor before it. In a castle that is nobody's, or whose house has no guard of its own yet, a plain guard is asleep on his feet with his face to the wall.

**The gaoler's keys** ([#263](https://github.com/edsaperia/castle/issues/263)): at Mousehold, where Fox comes alone to spring Mouse, it is played at the gaoler's own table in the dungeon, on the hook that he has on his belt whether it is played or not, and the keys open Mouse's cell. There it is round 1. Anywhere else a guard is still asleep where there was none.

**The crown** (#407, [STRONGROOM.md](../STRONGROOM.md), *Foxhall's*): the same game with the crown in place of the keys. One of the family is asleep in the vault, and the crown hangs by a gold ring from a hook of steel that grows out of his chair. Fox holds the ring from the side it has come from, so that neither paw nor arm is before the bends still to come, and the crown hangs behind the wire. **Just as it is free the cousin sits up and stirs** (`CROWN_LINGERS`, off the clock), and Fox keeps still; he drops off again, and the crown is held up in the light. If the time runs out, he rolls over and it slides off by itself, so nobody leaves without it. `?castle=foxhall&minigame=paw&round=3&seed=3` tries it by itself. In the heist it is the last thing of all.

`wire.ts` bends the hook, `paw.ts` is the run, `place.ts` finds the wall, and `test/helpers/paws.ts` plays it by a script. In a heist it is Fox's (`src/heist/games/paw.ts`).
