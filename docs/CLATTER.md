# Things that can fall

Ed, 2026-12-27: "I thought walking could be about navigating as well as trying to not knock over vases/armour etc (avoid running into them)".

Beside the ways of a heist stand things that can be knocked over: **vases** on pedestals, **suits of armour**, **tall candlesticks**, and in a kitchen or a store **stacks of pans**; and under the sky, on wall-walks and in courts and cloisters, **pots of flowers** and small **statues** (Ed, 2026-12-28: "Battlements and courtyards can have flower pots, statues?"). In a house that can't afford those there are **milk churns**, which roll, and **stacks of pails** with a broom in them (`falls` in `src/castle/means.ts`), each with a sound of its own. They are there only in a heist, and are worked out from its plan as it begins.

| What the player does | What the thing does |
|---|---|
| Passes clear of it, or pushes at it crouched, for however long | Nothing |
| Brushes it at a walk | Rocks, with a clink; whoever did it pricks up their ears |
| Goes on leaning on it, for 0.9 s | Goes over |
| Runs into it | Goes over at once, to the open side, where the camera sees it. The runner is thrown back a step, and flinches for half a second |

One that goes over comes apart, each piece in its own time (the armour's helmet is last, and rolls on down the corridor, past whoever did it), and the pieces lie there until the heist begins again. They are in nobody's way then. A crash takes `HEIST.hush` (3 s) off the countdown, the same as any other noise in a heist, with "−3" beside it for a moment, and costs a wince. It never ends a heist by itself: the countdown always has a second left after one. Home at the tavern says who knocked over what.

**What is said** (`notice.ts`), in the middle of the picture for a moment:

- "It wobbles! Go round it, or creep by.": the first time that one rocks in a heist.
- "Crash! Everyone freezes: 3 seconds lost."
- At home: "The fox knocked over a vase and two suits of armour.", a line for each who did, or "Nobody knocked anything over."

**The camera** leans further over the shoulder, by 45 cm, and a little up, while one stands within 4 m straight before the player, so that their own back doesn't hide it (`FOLLOW.peek` in `src/player/followCamera.ts`). One that stands between the camera and the player is not drawn meanwhile ([FOX.md](FOX.md), *What can be knocked over goes too*).

## Where they stand

`src/clatter/place.ts` goes along each beat's way and looks for places, by the round (`PLACING` in `measures.ts`):

| Round | Room left | One for every, where there is a place | In pairs | From a doorway one comes in by | From what is to be taken |
|---|---|---|---|---|---|
| 1 | 25 cm | 13 m | 35% | 1.5 m | 1.5 m |
| 2 | 18 cm | 12 m | 50% | 1.2 m | 1.1 m |
| 3 and later | 13 cm | 10 m | 70% | 1.1 m | 1 m |

A castle has 40 of them indoors and 14 under the sky. **The last walks are not left empty** (`NONE_FOR`): the first walks of a long heist had taken all 40, and Bat's walk with the key at Foxhall went 140 m by nothing. So a way that has gone by none for 40 m has another past the 40, wherever one can stand.

*Hard* takes each round's from the next row, and *Easy* from the one before. They come nearer more than they grow in number, for what bounds them is how many places will do.

- **Room left** is between the thing and the body of somebody who walks the middle of **any** way through the castle, not only the heist's. So whoever keeps to the middle never touches one.
- They stand on the inside of bends, where somebody who cuts the corner would go. **A pair** is one on either side of the way, with a gap to go through.
- Each is **in plain sight** on the way up to it, from 2.6, 2 and 1.4 m, for somebody on the way and for somebody who cuts its corners, both from the player's eye and from the camera behind either shoulder. Every way that passes near it is asked, whichever beat it is. That is what lets them stand nearer to doors and prizes as the heist goes on, and never where nobody could have seen them in time.
- None stands within 1 m of any other doorway, or 2.6 m of where a beat begins; nor before one of the heist's signs, or on a stair.
- **Under the sky** (`OUTSIDE_ROOMS` in `place.ts`) the same rules hold, and two more. One may stand up to 1.2 m further back from the way, towards the parapet: doors come close together on a wall-walk, and little room is left between them. And none stands where somebody going round it could be squeezed over a drop: for 70 cm round it there is floor, or a wall first (`BY_A_DROP`).
- **The pots** hold what the castle grows on its walls (`plantOf`): roses, creeper, brambles, wisteria, honeysuckle, old ivy or vine, or red geraniums where it is nobody's; as the season has it, down to bare twigs in winter. One breaks, leaves its earth in a heap and strews petals. **The statues** are the garden's own figures (`figureInTwo`), one of the queen, the pilgrim and the angel for each castle, 85 cm high on a plinth; the head goes on by itself. In a house's castle they are its own animal instead (kind `beast`; [GARDENS.md](GARDENS.md), *A house's statues*), whose head, plume and all, rolls on by itself. The garden's large statues don't fall, as before.
- **The suits of armour that the castle has anyway** fall too, in a castle built for a heist: `features/furnishings.ts` marks them `isLoose`, which leaves them out of the furnishings' drawing and of the stone, and they stand here instead, off every way as they always were. Where one stood in a side room too small to go by it, it is left out. The heist's words don't tell a room or a door by one, for it may be in pieces by then.
- **The castle's floor candelabra don't fall.** They are its lamps: the light in their room is theirs, and would have to go out. They are part of the stone, thinner and of iron; the ones that fall are of brass, and give no light to the room.

## How it is built

- **They are not in the `Level`.** The player's movement knows nothing of them. Each tick of walking is taken first, and `walk.settle` puts it right afterwards. So what `movement.ts` does to help the body round a corner (*Going round*) can neither steer anybody round one of these, nor into one, and until the touch a run is exactly the run it would have been.
- `kinds.ts` has each kind's size and pieces; `clatter.ts` the rules; `pieces.ts` the falls; `play.ts` joins them to the page, `live.ts` to the drawing. All are plain data. `src/props/clatter.ts` has the shapes, and `src/castle/features/clatter.ts` draws all pieces of one shape in one draw, only of the things in sight, lit as the stone near them is. With 54 of them in castle 5, as many as any of the forty has, that is 11 draws and 9,000 triangles more in a picture on average along its ways, 21,000 at the most, and 0.004 ms for a tick on a computer.
- **Kept off some cells:** nothing is put down on any cell of a place the heist asked for, such as a crossing, nor on Dog's board (`keptCellsOf` in `play.ts`, `keepOffCells` in `place.ts`): players took candlesticks there for Dog's sacks. They are placed again, before the heist starts, once Dog's board is laid in the plan. The castle's own suits of armour stay where they stand, as its furniture does.
- **A crash is told** to whoever asks: `clatter.onCrash(({ at, room, by, kind, carries }) => …)`, with the place in the drawing's coordinates and how far it is heard, which under the sky is half as far again (`carriesOf`). The page's clock listens, and the page says it again on the window as `heist-noise`, `{ at, carries }`, for guards. `clatter.keepOff(places)` clears those that stand where something else needs room, such as a way past guards.
- **A door found shut** on the way ([heist/latched.md](heist/latched.md)) swings where none of them stands: those that do are taken away as it is chosen.
- **A new kind** needs a line in `FallKind`, its entry in `FALLS`, a shape for each new piece, its rooms in `place.ts`, its name in `words.ts` and its sounds in `sounds.ts`.

**What fresh players said** (six, 2026-12-27, with pictures and words only). The first three saw nearly everything in good time, knocked nothing over, and asked for more in the way; one brushed a candlestick by a door that the fox's own head had hidden. The next three rocked two and knocked two over, and found that the funniest part, "easily the best moment". All of them asked for the same two things, which they have since got: to see past the fox, and to be told what a clink meant and what a crash had cost.

## Globes

The globes in studies, libraries and games rooms **spin when they are brushed past**, whichever way one goes by, faster for a run, and slow down by themselves. They never fall, and nobody hears them but the player (the coordinator's ruling, 2026-12-27, after a player ran at one and was let down). They do it in every castle, with a heist or without. `src/clatter/globes.ts` has the rules, and `src/castle/features/globes.ts` draws a thin ball over the globe in the room's furniture, once it has been touched: until then there is nothing more to draw. `test/globes.test.ts` checks the rules.

## Checks

`node test/browser/clatter.ts` plays it in the built page: crept at, run into, heard, paid for, told of and put back.

`test/clatter.test.ts` has the rules, and `test/clatterCastle3.test.ts` and `test/clatterCastle9.test.ts` what holds in a castle. `npm run clatter` asserts the same of forty castles, seeds 1 to 40, in about five minutes; run it after a change to `place.ts` or to the rooms or furniture near the ways. The walkers in `test/helpers/heistWalkers.ts` stand for players: one careful, one hasty, one who runs and looks, one who runs and doesn't, one who creeps.
