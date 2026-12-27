# Dog's push

Ed, 2026-12-27: "I think the dog is about pushing and pulling; we can have sokoban style puzzles." It is a minigame
([MINIGAMES.md](MINIGAMES.md)) that the dachshund plays, whoever the player is: `?minigame=push&round=1&seed=1`, or
*The push* in `minigames.html`.

## How it plays

- **The floor** is squares of about a metre, laid over a real room's floor: a store room's, a cellar's, a crypt's or a
  hall's. A square under a wall, a pillar or furniture is stone. Each square played on is a large flagstone of the
  castle's own carved stone, a little raised, with a joint round it and its own tone, and a lamp hangs over the middle of
  the floor so that crates, stone and plates are told apart at a glance, by night too. `?pushFloor=joints` shows instead
  only dark joints on the castle's own floor, to compare.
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
- **The room's lid comes off**, as off a doll's house (below), and **the camera** looks down on the whole floor from high
  above, straight on to it. It rises there from behind the dog's shoulder in the first second, and comes down again to
  behind the dog at the end.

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

The floors are wide and shallow because a phone is held sideways. Where a castle has no room for the round's size, the next smaller is taken, and the puzzle
asks for a little less (at least the round before's least). Every number is in `measures.ts`. None has been ruled on by Ed.

## Where (`place.ts`)

- Rooms are looked at in an order that is the seed's alone, the kinds it suits best first: store rooms and cellars below
  ground, store rooms above, crypts, gate halls, great halls, destination rooms, chambers. Round 1 takes the first with a
  floor of its size; round 3 the first that is not round 1's room; round 5 the first that is neither, wherever the castle
  has such rooms; rounds 2 and 4 look as the round before them does. Each room is tried with its own numbers from the
  seed, so that whether it has a floor never hangs on the rooms tried before it.
- A square is floor if the ground under its middle and four of its corners is within 6 cm of the room's floor, and nothing
  stands within it up to 1.3 m.
- **The camera** looks straight along the rows, 55° to 60° down, and sees four times narrower than the walk's own view
  (`View.zoom`), from as far off: the far rows are then nearly as deep as the near ones. Of those pitches it takes the one
  whose shallowest square is deepest, and comes as near as it can with every corner of every square, and the dog and the
  crates on the far row, in the picture: below the words at its top, above its foot, and out of its two lower corners,
  where on a phone 844 by 390 the stick reaches 143 px in and the small buttons start 712 px in and 215 px down. On such a
  phone every square is at least 44 px deep in both castles the checks look at (45 px in round 5, 58 px and more in round 1).
- What is in sight is worked out from inside the room, all round (`View.sightFrom`), and not from the camera, which is far
  outside it.

## The lid (`src/castle/lid.ts`)

Each of the castle's materials is given, when the castle is shown, a test that leaves out, while a lid is off and only
higher than a knee over the floor (0.45 m):

- whatever stands between the camera and the board: what the line from the camera through it would go on to meet the
  floor within the board, or a little round it (a pillar, a chandelier and its flames, the vault);
- the front of the room, in its plan, from its near wall to the board, as a doll's house's front comes away;
- whatever is higher than the room's walls are kept (2.2 m), in its plan or nearer the camera: the vault, the floors and
  roofs above.

So the far walls, what stands against them, the stumps of pillars, and the lamps' light stay: it is still that room. The
test is in every shader from the start, so taking the lid off makes no new shaders. Shaders of their own (the flames,
the glass) are given it where they put a corner on the picture, whatever they call that place; a shader it cannot find
its way into is left as it is. The lid comes off from 8 m over the floor down to those heights over the first 60% of the
camera's way up, and goes on again over the last 60% of its way down, so that the room is never across the picture. Dark
ground a little under the floor fills what the rooms round it, not drawn from inside, would leave as sky.

## Dog's bearing

Dog's own movements, made by the guards' designer (#190), asked for by name in `doing.play`: `push` while a crate moves
ahead of it, `pull` while it backs away with one, `lean on it` while the stick holds it into one that won't go (for 0.7 s
after each try), and `proud` at the end, with *straining* or *delighted* on its face. An animal without one of them goes
on as if it were not asked. The whole figure also leans into a push and back from a pull, as the glide leans the bat;
once the movements are in, that lean may be too much, and is one line to take out (`LEAN` in `onPage.ts`).

## What is heard (`sounds.ts`)

Sounds there are already: a step on stone for each square walked; a scrape (*paws scrabble*) and a thud (*sack lands*)
for each crate moved; a clunk (*stone lands*) and a note for each plate held, each a step higher; a soft knock when it
won't go; and a high note at the end.

## The files

| File | |
|---|---|
| `src/minigames/push/measures.ts` | Every number |
| `puzzle.ts` | The rules, the best solution, and puzzles made backwards from it, as plain numbers |
| `place.ts` | A floor in any castle, its camera high over it, and where that rises from |
| `run.ts` | The push played, tick by tick |
| `onPage.ts`, `view.ts`, `words.ts`, `sounds.ts`, `src/props/pushThings.ts` | The body, the camera and the words; the drawing (six draws); what is said and heard; the shapes |

`Playing.actions` and `Playing.act` (`src/minigames/minigame.ts`) are new and optional: a minigame's own small buttons,
each with a key. The push's are *Again* and *Undo*; the others have none.

## What it costs

Finding a floor takes 0.05 to 0.5 s on a computer, round 5 the longest, since it looks past the rooms rounds 1 and 3 took;
making the puzzle under 0.6 s; both once, at the start.

## Checks

- `test/push.test.ts`: the rules by hand; the best solution of small boards drawn by hand, and one that has none; 348
  puzzles over every round on three kinds of floor, each solved in exactly the moves it says, within its band, and played
  to the end by the dog's own steps; the same seed, the same puzzle; and the run: the stick snapped, taking hold and
  pulling to the end, taking hold of what the stick points at without pushing it, undo, begin again, and help.
- `test/pushCastle.test.ts`: on two real castles, one of them small, a floor for every round, indoors, level and clear;
  the camera straight on, 55° to 60° down, every corner in the picture clear of the words and the thumbs, every square at
  least 44 px deep on a phone; what is in sight worked out from inside the room; the camera's low place in the open air;
  three rooms for rounds 1, 3 and 5; and a puzzle on it solved in as few moves as it says.
- `test/lid.test.ts`: the lid's test given to the castle's own shaders, to the flames' shader of its own, and once only,
  after what a material did before; not to the minigame's own stage, raw shaders, or one it cannot find its way into; off
  until it is taken off.
- `node test/browser/minigames.ts`: by thumb, a step, *Begin again*, the words and buttons clear of each other, and a push
  played out to every plate held, with its card and its sounds.

## Not done

- **The other goals:** a way cleared through the room, a step built below a ledge, a statue that can only be pushed, and
  the dungeon's loose wall to lean on (#167). The data for what the push leaves behind, for the next of the crew, is
  proposed on #94.
- The crates are the push's own: the store room's own crates and barrels stay where they are, as stone.
