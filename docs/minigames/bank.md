# The bank shot (`src/minigames/bank/`)

One of [the minigames](../MINIGAMES.md).

Fox's, from billiards ([issue #222](https://github.com/edsaperia/castle/issues/222)). **Rough**: sounds borrowed from the others. Ropes with sacks on them hang round a corner or behind a pillar, where no straight shot goes, and shields hang on the walls, on iron brackets that turn them. Each rope is shown for a moment, and after that it is seen through the stone as a gold line.

**What it is played with was there already** ([#263](https://github.com/edsaperia/castle/issues/263)). The shields are the castle's own round ones, with its house's arms on them, drawn as those of its furnishings are ([ARMS.md](../ARMS.md)). None hangs over a window, a painting, a tapestry, a shelf or a torch (`takenIn`, `hung.ts`). In a heist they and the sacks hang there from when the plan is made (`stand`), for anybody who walks by, and stay as they were left: a sack that was cut lies on the floor. If it is passed without being played, all of them are down. **The castle's shields that hang flat on its walls, and its armour, are not used:** they face straight out, and hardly any leads on to a rope out of sight.

**The skill:** point at a shield, and a dotted line shows the way in and only some of the way out, through the stone as well. Hold the button and the bow turns finely while it is on a shield; let go and the bolt flies. It leaves a shield as a ball leaves a cushion, with no fall. The picture rides behind it, off the shield and on to the rope. Let go with no shield before it, nothing is shot.

- **In somebody else's scene** (`brought.ts`): the crossbow is Fox's. The picture cuts to him, who is there and takes it up, with whoever's scene it is by him; it is aimed over his shoulder; and at its end it cuts back to them (#553).
- **How far off it is** (#436): the dots can cross the rope on the screen and go by well before it or behind it. As far as the dots go, a bar joins the line to the rope where they are nearest to each other (`wideOf`, `path.ts`). It is red, turns gold as it closes, and is gone when the rope would be cut: then the rope and the dots are green. After a miss the bar of that bolt stays, fainter, and the words say how wide it was.
- **By a whisker:** a bolt that passes a bell by less than 13 cm slows time for a blink, and takes a second off the clock. A bolt for the middle of the rope clears the bell by more, so it has to be meant. A bell that is struck is heard.
- **A shield that turns** (from round 3) sends the line to and fro: let go as it crosses the rope.
- **Two shields** (from round 4): the dotted line goes by way of both, and it is the way after the second that is only partly shown.
- **Kinder after misses:** from the second miss at a rope the line after the bounce is longer each time, and the rope easier to cut. It is over at four times its par, cut or not.

| Round | Ropes | Shields that turn | Ropes by two shields | Bells | Line after the last bounce | A rope is cut from |
|---|---|---|---|---|---|---|
| 1 | 2 | 0 | 0 | 0 | 9 m, mostly all the way | 24 cm |
| 2 | 2 | 0 | 0 | 1 | 3.6 m | 20 cm |
| 3 | 3 | 1 | 0 | 1 | 2.6 m | 18 cm |
| 4 | 3 | 1 | 1 | 2 | 2 m | 16 cm |
| 5 | 3 | 2 | 2 | 2 | 1.5 m | 14 cm |

**What it needs of a castle:** a room with 3.5 m to a wall, and a ceiling 2.7 m up or more within about 15 m that is out of sight from there. Where there is nowhere for three ropes, there are two. What can be reckoned is reckoned before a line is looked along, and a room has so many looks and no more.

| File | |
|---|---|
| `path.ts` | The way a bolt takes from shield to shield, until a rope, a bell or the stone ends it: the dotted line, the flight and the search all use it |
| `place.ts` | Finds where Fox stands, and hangs the shields so that each rope can be cut. `findBank` stops every few milliseconds |
| `bank.ts` | The run, tick by tick, and the camera that rides with the bolt |
| `view.ts`, `words.ts`, `onPage.ts`, `measures.ts` | The drawing, all that is said, the page's side, and every number |

`test/helpers/bankers.ts` plays it by a script, from *master* to *poor*. In a heist it is Fox's (`src/heist/games/bank.ts`).
