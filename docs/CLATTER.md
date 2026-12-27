# Things that can fall

Ed, 2026-12-27: "I thought walking could be about navigating as well as trying to not knock over vases/armour etc (avoid running into them)".

Beside the ways of a heist stand things that can be knocked over: **vases** on pedestals, **suits of armour**, **tall candlesticks**, and in a kitchen or a store **stacks of pans**. They are there only in a heist, and are worked out from its plan as it begins.

| What the player does | What the thing does |
|---|---|
| Passes clear of it, or pushes at it crouched, for however long | Nothing |
| Brushes it at a walk | Rocks, with a clink; whoever did it pricks up their ears |
| Goes on leaning on it, for 0.9 s | Goes over |
| Runs into it | Goes over at once, to the open side, where the camera sees it. The runner is thrown back a step, and flinches for half a second |

One that goes over comes apart, each piece in its own time (the armour's helmet is last, and rolls on down the corridor, past whoever did it), and the pieces lie there until the heist begins again. They are in nobody's way then. A crash costs `HEIST.hush` on the clock, the same as any other noise in a heist, and a wince. It never ends a heist by itself. Home at the tavern says who knocked over what.

## Where they stand

`src/clatter/place.ts` goes along each beat's way and looks for places, by the round (`PLACING` in `measures.ts`):

| Round | Room left | One for every, where there is a place | In pairs | From a doorway one comes in by | From what is to be taken |
|---|---|---|---|---|---|
| 1 | 25 cm | 18 m | 35% | 1.5 m | 1.5 m |
| 2 | 18 cm | 14 m | 50% | 1.2 m | 1.1 m |
| 3 and later | 13 cm | 11 m | 70% | 1.1 m | 1 m |

*Hard* takes each round's from the next row, and *Easy* from the one before. Over twelve castles that is 17 of them in an easy heist, 19 in a usual one and 20 in a hard one: what bounds them is how many places will do, so they come nearer more than they grow in number.

- **Room left** is between the thing and the body of somebody who walks the middle of **any** way through the castle, not only the heist's. So whoever keeps to the middle never touches one.
- They stand on the inside of bends, where somebody who cuts the corner would go. **A pair** is one on either side of the way, with a gap to go through.
- Each is **in plain sight** on the way up to it, from 2.6, 2 and 1.4 m, for somebody on the way and for somebody who cuts its corners, both from the player's eye and from the camera behind either shoulder. Every way that passes near it is asked, whichever beat it is. That is what lets them stand nearer to doors and prizes as the heist goes on, and never where nobody could have seen them in time.
- None stands within 1 m of any other doorway, or 2.6 m of where a beat begins; nor on a stair, a wall-walk or under the sky.
- **The suits of armour that the castle has anyway** fall too, in a castle built for a heist: `features/furnishings.ts` marks them `isLoose`, which leaves them out of the furnishings' drawing and of the stone, and they stand here instead, off every way as they always were. Where one stood in a side room too small to go by it, it is left out. The heist's words don't tell a room or a door by one, for it may be in pieces by then.
- **The castle's floor candelabra don't fall.** They are its lamps: the light in their room is theirs, and would have to go out. They are part of the stone, thinner and of iron; the ones that fall are of brass, and give no light to the room.

## How it is built

- **They are not in the `Level`.** The player's movement knows nothing of them. Each tick of walking is taken first, and `walk.settle` puts it right afterwards. So what `movement.ts` does to help the body round a corner (*Going round*) can neither steer anybody round one of these, nor into one, and until the touch a run is exactly the run it would have been.
- `kinds.ts` has each kind's size and pieces; `clatter.ts` the rules; `pieces.ts` the falls; `play.ts` joins them to the page, `live.ts` to the drawing. All are plain data. `src/props/clatter.ts` has the shapes, and `src/castle/features/clatter.ts` draws all pieces of one shape in one draw, only of the things in sight, lit as the stone near them is. With 50 of them in castle 5 that is 9 draws and 5,000 triangles more in a picture, on average along its ways, and 0.003 ms for a tick on a computer.
- **A crash is told** to whoever asks: `clatter.onCrash(({ at, room, by, kind, carries }) => …)`, with the place in the drawing's coordinates and how far it is heard. The page's clock listens, and the page says it again on the window as `heist-noise`, `{ at, carries }`, for guards. `clatter.keepOff(places)` clears those that stand where something else needs room, such as a way past guards.
- **A new kind** needs a line in `FallKind`, its entry in `FALLS`, a shape for each new piece, its rooms in `place.ts`, its name in `words.ts` and its sounds in `sounds.ts`.

**What fresh players said** (three, 2026-12-27, seeds 3, 9 and 12, with pictures and words only): all of them saw every vase and suit of armour in good time, none knocked one over, and two asked for them to be more in the way. One brushed a candlestick just inside a door, which the fox's own head had hidden. Since then none stands near a door that somebody comes in by, the camera's own sight is asked, they come nearer to the way, and some stand in pairs.

## Checks

`node test/browser/clatter.ts` plays it in the built page: crept at, run into, heard, paid for, told of and put back.

`test/clatter.test.ts` has the rules, and `test/clatterCastle3.test.ts` and `test/clatterCastle9.test.ts` what holds in a castle. `npm run clatter` asserts the same of forty castles, seeds 1 to 40, in about five minutes; run it after a change to `place.ts` or to the rooms or furniture near the ways. The walkers in `test/helpers/heistWalkers.ts` stand for players: one careful, one hasty, one who runs and looks, one who runs and doesn't, one who creeps.
