# Dog's push

Ed, 2026-12-27: "I think the dog is about pushing and pulling; we can have sokoban style puzzles." It is a minigame
([MINIGAMES.md](MINIGAMES.md)) that the dachshund plays, whoever the player is: `?minigame=push&round=1&seed=1`, or
*The push* in `minigames.html`.

## How it plays

- **The floor** is squares of about a metre, laid over a real room's floor: a store room's, a cellar's, a crypt's or a
  hall's. A square under a wall, a pillar or furniture is stone. Each square played on is a large flagstone of the
  castle's own carved stone, a little raised, with a joint round it and its own tone, and a lamp hangs over the middle of
  the floor so that crates, stone and plates are told apart at a glance, by night too.
- **The goal:** every **plate** held down by a crate. A plate glows gold once it is held, and its rim shows beyond the
  crate. The crates are lower than they are wide, so that from the camera it is plain which square each stands on, and a
  soft gold square on the floor shows the dog's.
- **Walking into a crate pushes it** a square, if the square beyond is floor. Two crates in a row don't move.
- **Take hold** (a tap on the right half of the screen, or Space) grips a crate: the one the stick points at, or the one
  before the dog, or the only one beside it. The dog turns to face it, and nothing moves. **Backing straight away from it
  pulls it** after the dog, if there is room behind. A pull, like a push, moves one crate one square. Any other step lets
  go, and so does another tap. A tap with no crate beside the dog says *Nothing to hold here*. A gold frame on the floor round the crate shows that it is held. A tap made while a step
  is under way is kept until the step ends, so none is lost.
- **The stick** snaps to whichever of a row or a column is nearer, and the dog goes a square at a time for as long as it
  is held. No precise walking.
- **Again** and **Undo** are small round buttons above *Take hold*, by the right thumb, on a phone; at the foot of the
  picture on a computer (R and U). Undo takes back the last move of a crate, once, but the move still counts, so a run
  with undos is not *in the fewest pushes and pulls*. The clock runs throughout.
- **After twice the par**, paw prints by a crate show the next move of the best solution, all the way to the end. That
  is the slower way round, so that nobody is stuck for good; the result is then *badly* at best.
- **The camera** stands high over the near end of the floor, under the room's own ceiling, and sees every square.

## How a puzzle is made (`puzzle.ts`)

**Always solvable, by construction.** Plates are laid where the seed puts them. From every state with a crate on each
plate, the moves are played backwards, as far as the round's hardest; a push played backwards is a pull and a pull a
push, so the search is of the same two moves. Every state it reaches can be solved, and it knows in how few moves. A
start is chosen with the dog at its way in, whose best solution is in the round's band and which has the most **false
starts** (first moves that bring it no nearer), and no crate already on a plate if it can help it.

**How hard:** the number of moves of crates in the best solution, and the false starts.

| Round | Floor | Crates | Best solution | Par |
|---|---|---|---|---|
| 1 | 6×4 | 2 | 5–7 moves | 25 s |
| 2 | 7×4 | 2 | 8–11 | 35 s |
| 3 | 7×5 | 3 | 11–15 | 50 s |
| 4 | 8×5 | 3 | 14–19 | 65 s |
| 5 | 9×5 | 3 | 18–24 | 85 s |

The floors are wide and shallow because a camera inside a room one storey high, 4 m, sees no more than five rows well,
and a phone is held sideways. Where a castle has no room for the round's size, the next smaller is taken, and the puzzle
asks for a little less (at least the round before's least). Every number is in `measures.ts`. None has been ruled on by Ed.

## Where (`place.ts`)

- Rooms are tried in this order: store rooms and cellars below ground, store rooms above, crypts, gate halls, great halls,
  destination rooms, chambers. Of the first five that have a floor, the one with the clearest floor and the camera
  highest over it is taken.
- A square is floor if the ground under its middle and four of its corners is within 6 cm of the room's floor, and nothing
  stands within it up to 1.3 m.
- The camera is tried from as high as the ceiling lets it down to 2.6 m, and from 3.6 squares back to 0.6. Every corner of
  every square must be in a picture 60° high and 1.75 times as wide, under the words at its top and over the buttons at its
  foot, and every square must be in its sight at the height of a crate's middle and top. The picture's two lower corners,
  where the stick and the buttons are, are kept clear too, and the far row is kept in it as high as the dog stands. A
  chandelier counts as a ball 2 m across in the way of the sight. A square it cannot see is left
  out of the puzzle, as stone, and too many of those (8% of the floor) and that place will not do. Where nothing fits,
  half those margins will do.

## Dog's bearing

While a crate moves the dog plays `creep` with *straining* on its face, and the whole figure leans into a push and back
from a pull (as the glide leans the bat); while it holds one, *straining*, leaning back a little; at the end, `preen` and
*delighted*, and the camera stays on it. Clips that would suit it better, not made yet: `push` (shoulder to it, haunches down, paws
digging in), `pull` (teeth on a rope, leaning back) and `proud` (chest out, nose up).

## What is heard (`sounds.ts`)

Sounds there are already: a step on stone for each square walked; a scrape (*paws scrabble*) and a thud (*sack lands*)
for each crate moved; a clunk (*stone lands*) and a note for each plate held, each a step higher; a soft knock when it
won't go; and a high note at the end.

## The files

| File | |
|---|---|
| `src/minigames/push/measures.ts` | Every number |
| `puzzle.ts` | The rules, the best solution, and puzzles made backwards from it, as plain numbers |
| `place.ts` | A floor in any castle, and its camera |
| `run.ts` | The push played, tick by tick |
| `onPage.ts`, `view.ts`, `words.ts`, `sounds.ts`, `src/props/pushThings.ts` | The body, the camera and the words; the drawing (six draws); what is said and heard; the shapes |

`Playing.actions` and `Playing.act` (`src/minigames/minigame.ts`) are new and optional: a minigame's own small buttons,
each with a key. The push's are *Again* and *Undo*; the others have none.

## What it costs

Finding a floor takes 0.2 to 0.4 s on a computer, and making the puzzle under 0.6 s, at the start.

## Checks

- `test/push.test.ts`: the rules by hand; the best solution of small boards drawn by hand, and one that has none; 348
  puzzles over every round on three kinds of floor, each solved in exactly the moves it says, within its band, and played
  to the end by the dog's own steps; the same seed, the same puzzle; and the run: the stick snapped, taking hold and
  pulling to the end, taking hold of what the stick points at without pushing it, undo, begin again, and help.
- `test/pushCastle.test.ts`: on two real castles, one of them small, a floor for every round, indoors, level and clear,
  every square in the camera's sight, and a puzzle on it solved in as few moves as it says.
- `node test/browser/minigames.ts`: by thumb, a step, *Begin again*, the words and buttons clear of each other, and a push
  played out to every plate held, with its card and its sounds.

## Not done

- **The other goals:** a way cleared through the room, a step built below a ledge, a statue that can only be pushed, and
  the dungeon's loose wall to lean on (#167). The data for what the push leaves behind, for the next of the crew, is
  proposed on #94.
- The crates are the push's own: the store room's own crates and barrels stay where they are, as stone.
