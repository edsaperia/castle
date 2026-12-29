# The lock (`src/minigames/fit/`)

One of [the minigames](../MINIGAMES.md).

Mouse, close up at a lock on a real door of the castle. "Mouse is about lockpicking and generally manipulating small objects. We can do 'fitting puzzle pieces together / into shapes'" (Ed, 2026-12-27). In its plate is a **hollow** of some shape, and beside it, on Mouse's leather, the pieces that fill it. When it is full the works run round, the bolt goes back and the door swings open.

**The skill:** seeing which piece goes where. Drag a piece with a finger; it is held a little over the finger, so that it is never hidden (but in a puzzle whose pieces are drawn larger than a finger, the long shot's, which holds each where it was taken, and takes it anywhere it is drawn: [LONG_SHOT.md](../LONG_SHOT.md)); near a place with room for it, it is drawn in and clicks home. **A tap turns it a quarter**, from round 2 on; so does a tap anywhere with the other thumb while one is held. In round 1 a piece goes home from as far as a square and a half, for what glows is a promise. A piece that has no room slides back to where it lay, and one that is in can be taken out again. What is said of it is said until another is taken: *Nearly. A little higher.* where it would go near by, *Turn it first.* where it would go there another way round (`turned wrong`, from round 2), and *It doesn't fit there.* where it would go nowhere near (#382). Two thumbs can hold a piece each. **Any way of filling the hollow counts.** With the mouse: drag, click, and the right button turns. With keys: W A S D move the paws, Space takes and lets go, R turns.

**From 1.3 squares off the place that it would drop into is lit** in the hollow, in every round (`lands`, `LANDS`), and let go it goes there; from 0.8 on it is drawn in as well. It floats over the thumb, and without this is let go too low (#541). In the long shot's puzzle, whose pieces are held where they were taken, there is none of this. A piece that will stay where it is, let go there, has a bright rim. One let go near a place is told which way it was: *Nearly. A little lower.* With a piece where it leaves no way to fill the rest, that is said after 5 s of nothing done.

Nothing is lost but time. After one and a quarter times the par a piece finds its own place, and another after each further quarter of the par, until it is full; what is in the way is put out.

| Round | Pieces | They turn | Squares cut across | Pairs easily mixed up | Par |
|---|---|---|---|---|---|
| 1 | 4 | no, and the hollow glows where a piece goes | up to 2 | 0 or 1 | 22 s |
| 2 | 5 | yes | up to 3 | up to 2 | 36 s |
| 3 | 6 | yes | up to 4 | 1 or more | 50 s |
| 4 | 7 | yes | up to 5 | 2 or more | 66 s |
| 5 | 8 | yes | up to 6 | 3 or more | 84 s |

Every number is in `measures.ts`.

- **It can always be filled**, for the pieces are cut from the hollow itself: squares join their neighbours until there are few enough parts, and then half a square here and there goes over to the part beside it, which gives the slanting sides. A cut is only taken if no two pieces are the same and there are one or two ways to fill the hollow, every way counted.
- **The door** is one of the castle's own that stands open between two rooms. It is drawn shut, and swings to exactly where the castle has it, so what Mouse opens stays open with nothing to remember. `lockedDoors(dressed, level)` lists them, with the room each opens **into** and the one **before** it, where Mouse stands. Held (`play.hold`), it is drawn shut, nobody can walk through it, and it waits.
- **A dungeon's cells** come first where a castle has one: `lockedCells(dungeon, level)`. That door is the dungeon's own (`cell.door`), and Mouse's lock opens it. `?minigame=fit&cell` asks for one.
- **The long shot** is put together on the lock's rules, with its own puzzle and drawing (`src/minigames/fit/crossbow/`, [LONG_SHOT.md](../LONG_SHOT.md), *Putting it together*). `?minigame=fit&crossbow` asks for it.

| File | |
|---|---|
| `hollows.ts` | The shapes, drawn as they are |
| `cut.ts` | Cuts one by a seed, and finds every way to fill it |
| `fit.ts` | The rules, tick by tick: fingers, taps, going home, the help |
| `place.ts` | The door, shut and open, and where Mouse stands |
| `view.ts`, `src/props/lockWorks.ts`, `src/materials/polishedMetal.ts` | The drawing. The metal takes its light from a painted ball (a "matcap"), so it shines by night as by day |
| `onPage.ts`, `words.ts`, `sounds.ts` | The eye that comes in and goes back, what is said, and what is heard |

Mouse stands 0.39 m from the lock while it is being picked, playing `at a lock`, and goes back to `stand` as it is filled, playing `it gives`. Close up only the lock's own two paws are drawn.
