# Past the guards (`src/minigames/evade/`)

One of [the minigames](../MINIGAMES.md).

A walk whose way goes through a room that one or two guards walk their rounds in: a corridor, a hall, a court or a chamber. They are to be got past unseen. The player walks as always, by the stick or the keys, with *Crouch* and without *Jump*, and the camera is behind the shoulder.

**It opens with a look at the way out and at a guard with his light,** 2.6 s of it, in one picture where there is a place for that; or else first at him (*There he is.*) and then round to the way out. A push of the stick ends it, and the task then says where the doorway is from the way they face. They begin facing the guards. It is over once they are through the doorway.

***Peek*** ([PEEK.md](../PEEK.md)): standing where no guard is in sight, an eye held leans the camera round the corner to him. Nobody sees whoever peeks, and nobody walks meanwhile. Where the door of his room is found shut ([heist/latched.md](../heist/latched.md)), the scene waits for it to be opened, and a bang has him looking that way as it begins.

**What can be seen:** a guard's round is the same every time (`round.ts`): up and down a line, standing at each end for some seconds and looking to both sides. **He sees as far as his lantern's light falls on the floor, and no further,** and what stops the light stops his sight. Crouched they are seen less far, and the light draws in as they crouch, so that it is always true. It begins to go yellow at his first glimpse, and grows brighter as he notices. **It ends in a bright rim just where his sight does,** and is dark a hand's width past it, for all to see where it ends; its sides are clear too, and where stone stops it short there is no rim, only the light at the stone's foot. Drawn by `lanternLight.ts` from `src/guards/sightShape.ts`, which says where a guard's sight reaches as plain numbers; the bonk's look back is drawn the same way. The faint pool round his feet, grey and with no rim, is as near as he hears a walk; a run is heard 7 m off. At a yellow **?** he turns to look, his light goes yellow, and all the rounds wait for him, so that they stay as they were learnt. A second or more later comes the red **!**. **In a dark part of the room that light, and what he sees, is much smaller** ([GUARDS.md](../GUARDS.md), *In the dark*): so putting out the lamps of a room is worth doing before somebody has to cross it. A scene is looked for by the light there is while everything burns, so there is always something to get past. In a room that is dark on the whole it is said once: *It’s dark in there. He’ll hardly see past his nose.* What he goes by is told after that. Where he has only heard something, it is said so: *He’s heard something. Don’t be there when he looks!* Where he all but notices somebody and it passes, his light has yellowed for that moment, he holds up his lantern and says a “hm?”, and then it is told: *By a whisker.* **Behind them he is only heard:** out of the picture, his boots and his voice are 1.7 times as loud, and as loud from 4 m as from close by (`EVADE.behind`), for one past him to know what he does. The near thing is told as well where his light has been on nose or tail for 0.4 s, and a pillar has kept it from their middle, by which he sees them. It is told once in 12 s at the most.

**Being caught** never ends anything: they are held up by the scarf for two seconds, lose 6 s more, and are put back at the last hiding place they were in. The picture cuts to where both of them can be seen (`shotOf`, as in *The bonk*; `test/caughtSeen.test.ts`). In a heist, where another of the crew can come for them, they are led off instead ([bonk.md](bonk.md)). Whoever leaves by some other way has gone round, and the scene is over without a word of blame.

**It is always possible** (`place.ts`). Rounds are tried at random in the room. For each, every place a metre apart is asked, for every third of a second of the round, whether it is seen. Then a way is looked for from every place at every moment, waiting where that helps, that stays unseen **by somebody so much early or late at any step of it** (the margin: 1.5 s in the first round, 0.6 s in the last). A room is taken only if

- there is such a way from its start whenever one sets out, with no more than 22 s of waiting;
- the start is never seen, and a guard can be seen from it for half of the round at least, so that it can be learnt from there;
- whoever walks straight through is noticed, from a third of the round's moments at least, and always when they set off as it opens: the rounds begin at such a moment, so there is always something to wait for;
- there is somewhere to look at the way out from as it opens, with no guard before it. A place that shows a guard too is preferred, at any moment of the round that will do.

| Round | Guards | See | Margin |
| --- | --- | --- | --- |
| 1 | 1 | 6 m | 1.5 s |
| 2 | 1 | 7 m | 1.2 s |
| 3 | 2 | 7 m | 1 s |
| 4 | 2 | 8 m | 0.8 s |
| 5 | 2 | 9 m | 0.6 s |

None of these has been ruled on by Ed. All of them are in `measures.ts`. The heist's first round asks for round 1, its second for 2 and its third for 3, and for others where the rooms have none.

**Words:** the task says which way out and what lies beyond. A line may tell a habit (*He always stops by the lectern.*), if there is only one such thing in the room, never a moment. A noise turns the head of every guard who hears it: `heist-noise` on the window, `detail: { at: { x, y, z }, carries }` in the drawing's coordinates and grid units, which is sent by whatever makes one. `?minigame=evade&round=1` opens it by itself.

**By something to be taken:** the scene can end at a thing in the room and not at a doorway (`prize`): it is over once that is within reach, the opening look is at it, and the task names it (*Past the guard, unseen, to the jewelled book*). The guard stands there still as it is taken. Goosemere's guard at the fountain has it so ([heist/guards.md](../heist/guards.md), *The fountain stopped*).

**Under the castle's clock** ([MACHINES.md](../MACHINES.md), *The clock*): where the castle has one, it strikes a quarter 14 s after the first such scene begins, and for the 5½ s of that nobody hears them, though they run. They are seen as ever. It is said 4 s before, and while it strikes; and at the table, before they set out: *There is a clock in the tower. When it strikes, nobody hears a thing.* It is a quarter and no longer, so that it does not cover a wrong turn as well, and the way out is told by its shield where it has one, and as *ahead on your right* where it is so. In a heist the clock strikes only if Mouse has mended it in the first round ([cogs.md](cogs.md)).

`test/evade.test.ts` tries it in one castle, and `test/watches1.test.ts` and `watches2.test.ts` walk every scene of 12 castles' heists by a script, on time and early and late by the whole margin. **`npm run watches`** does the same for 48 castles, which takes some minutes: run it by hand after a change to `place.ts`, `round.ts`, `measures.ts` or `evade.ts`. `node test/browser/pastTheGuards.ts` plays it in the real page.
