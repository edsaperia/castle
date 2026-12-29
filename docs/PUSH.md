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
- **A crate beside the dog has arrows** on it ([DEEDS.md](DEEDS.md)): **out**, for a push, and **in**, for a pull, which
  backs the dog away with the crate after it. Each is there only where the crate would go, so what can be done from here is
  seen, and never where it should go. A press moves one crate one square; held, it goes on, 0.3 s after each. A press made
  while a step is under way is kept until the step ends, so none is lost, and the arrows that there will be are there
  already. With only one of them, a press anywhere on the right half is one on it. On a computer Space pushes and E pulls
  what is before the dog.
- **The stick** snaps to whichever of a row or a column is nearer, and the dog goes a square at a time for as long as it
  is held. No precise walking.
- **Again** and **Undo** are small round buttons by the right thumb, on a phone; at the foot of the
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

**That needs thinking** (`greedy.ts`). Three players out of three found the first puzzles easy: with pulling, almost any
move can be undone, and the answer is plain. So the 40 likeliest starts are each played by a **greedy player**, who does
not plan ahead: each time it makes the move of a crate that leaves the crates nearest their plates, each crate to a plate
of its own, and of those the one it walks least for; it remembers its last eight places and goes back to none of them if
it can help it, and begins again when it can't. The start is the one where
- going greedily goes **the long way** most often: a greedy move that leaves the best solution no shorter is a
  **detour**; and
- the greedy player, with three times the par, **does not finish**.

And **barrels**, too heavy for Dog to shift, are laid on the floor in three ways each round, and the puzzle of the three
that most needs thinking is kept: they make ways one square wide, where a pull needs room behind the dog, and an order
the crates must go in. None in round 1, six in round 5. Pulling stays: "pushing and pulling" are Ed's own words.

**How hard:** the number of moves of crates in the best solution, and how often going greedily goes the long way.

| Round | Floor | Crates | Barrels | Best solution | Par | Detours | Greedy player fails |
|---|---|---|---|---|---|---|---|
| 1 | 6×4 | 2 | 0 | 5–7 moves | 25 s | about 3 | a quarter |
| 2 | 7×4 | 2 | 1 | 8–11 | 35 s | about 7 | half |
| 3 | 7×5 | 3 | 2 | 11–15 | 50 s | about 12 | a third |
| 4 | 8×5 | 3 | 4 | 14–19 | 65 s | about 13 | more than half |
| 5 | 9×5 | 3 | 6 | 18–24 | 85 s | about 13 | two thirds |

The last two columns were measured on 21 puzzles a round, on three plain floors (`test/pushThinking.test.ts`); chosen
the old way they were about 1.5, 1.2, 0.5, 1.4 and 1.1 detours, and a greedy player failed none of rounds 2 to 5.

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
  phone every square is at least 44 px deep in both castles the checks look at (46 px and more in round 5, 64 px in round 1).
- What is in sight is worked out from inside the room, all round (`View.sightFrom`), and not from the camera, which is far
  outside it.

## The grille

The plates lift a **grille**, the castle's own portcullis, in a doorway of the room: the one the heist asks for
(`Minigame.begin`'s `ask`, `{ kind: 'plate', grille: { floor, between } }`, agreed on #94), or else the one nearest the
floor, not in the front of the room, that is open and that a camera over the dog's shoulder can see whole from some
square of the floor, past every pillar. A room with none such has no grille, and the push is as before. The task says
so: *Crates on the two plates lift the grille.* As the last crate lands the camera comes down from over the room, in a
second, to over Dog's shoulder where it stands (or the best place on the floor, if the grille can't be seen from
there), to one side of it; half a second on the grille goes up over 1.4 s, as far as a portcullis drawn up, its chain creaking as it
starts and its iron clinking at the top: *The grille goes up. Good dog.*

When it is over, `Playing.leaves` says where the crates stand, which plates are held, and `fact: 'grille up'`, for the
heist to keep and to draw the room as Dog left it.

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
on as if it were not asked. (Before they were made the whole figure leaned, as the glide leans the bat; that is gone.)

## What is heard (`sounds.ts`)

With a grille: a chain creaks as it starts up (*rope creaks*), and iron clinks as it stops (*armour clinks*).


Sounds there are already: a step on stone for each square walked; a scrape (*paws scrabble*) and a thud (*sack lands*)
for each crate moved; a clunk (*stone lands*) and a note for each plate held, each a step higher; a soft knock when it
won't go; and a high note at the end.

## On the castle's own cells (#94)

Ed's ruling on #94: Dog moves things on the castle's own cells, where the crew's ways meet, each push done for somebody;
crates only pushed, sacks only pulled; always doable, and never spoiling the heist; Undo as far back as one likes, *Again*,
and paw prints once it can no longer be done; 5 to 12 moves of things.

- **The board** (`cells.ts`): the cells within a few arches of where Dog's way and a later way of Mouse's (or Bat's) meet,
  at most 20. The dog walks through any way; a thing goes only through one at least 1.2 units (2.3 m) wide. A crate is
  pushed straight on; a sack is dragged into the cell the dog leaves, round a corner too. It is done when every plate holds
  a crate, the other's passage holds nothing, and the dog can still walk on its way. Every position's distance from done is
  found once, searching backwards from all the done ones, so every start can be done and a position that can't is known.
- **Where** (`src/heist/dogsWork.ts`): nothing stands at first on the way of anyone before Dog, nothing is left on the way
  of anyone after, and the one it is for has a longer way round, which they would take without it. The plate lifts a grille
  in a doorway of their way, next to the board.
- **The castles it is in** (#227, #312): a heist that asks for crossings, as Bearbridge and Owlscar do
  (`crossings: 1` in `castles.ts`; any castle by `&crossings=1`). Where Dog
  comes to a crossing first and Mouse or Bat later, the board is laid on the crossing's floor, on its squares with nothing
  on them (`clear`), with the plate on one off every way (`aside`), and the whole board searched; where the crossing gives
  none, by the plain rules round where their ways first meet, still never on a crossing's furnished square. A castle's own
  machine comes before its crossing: one that would lose it is planned without crossings (`planFor`, `createCastle.ts`). Goosemere asks for none: its
  crossing is the cloister, where Mouse stops the fountain and another comes after her ([heist/guards.md](heist/guards.md), *The fountain stopped*), and none of its seeds 1 to 20 has the push.
  In Bearbridge the crossing is mostly its hall over the river, where two of the crew stop one after the other.
  Where they meet is near Dog's way, and anywhere in their crossing, which may be wider: Dog may end at one end of it and
  the other go through the far one. Of all such places, the one that the other comes to soonest in their scene is taken;
  then a crossing's, then Mouse's, then the one that takes most thought. On the page's own plan, with its links (#350): in
  24 seeds of Bearbridge Dog's push is in 9, 5 of them on the crossing, a mean of 88 m into the other's scene; in 20 of
  Owlscar, in 12, 8 on the crossing, 9 m in. Bearbridge 12 has it 219 m in: there the crossing is the only place their ways
  meet, for Dog's earlier beat is the mill's. (Before crossings, a table of
  seeds found by script had doorways made arches for it; it went once crossings were on.)
- **It is a link** (`src/heist/dogsPlace.ts`, #273): *"The dog shifts the sacks, so that our mouse can come through."* It is said at the
  table after her scene, is the goal of it (but where she has come for the crown, or for a friend), and is drawn on the plan. And
  Mouse, come to the board: *"The dog has been here."*, with the way after it, as where the ram has been ([RAM.md](RAM.md)). It is put
  on where the board is laid, and only where the other comes to where the sacks stood within 80 m of where their scene begins (`SHIFT`): a promise is
  kept soon, or not made. Never on a scene of hers that has a game already, such as the ram.
- **In the heist** (`src/heist/dogsPlace.ts`): Dog's beat gets the push as its minigame (`game.work`), and the beat it is
  for needs `way clear` (and `grille up`), slower by the way round. The things stand in the castle from the heist's start,
  solid and drawn, with the grille down, as Dog's other games stand (`src/minigames/standing.ts`): Dog's beat lays the
  board as its place (`LaidCells`), the push stands it (`standCells`) and begins on it (`beginLaid`), and the `minigames`
  feature draws it while it is not played. Once Dog is done the things stay where Dog left them.
- **Played** (`cellRun.ts`, `cellsOnPage.ts`, `createCellView` in `view.ts`): the stick points the dog at the next cell
  nearest its way on the picture, a cell for a short push. What stands beside it has an arrow: a crate only the one out, and a
  sack only the one in, so that the rule is seen and not told. A sack comes straight back a cell for a press, or as nearly
  straight as there is room; while its arrow is held it goes on, and the stick says which way it is pulled, round a corner too (`cellRun.ts` waits 0.22 s for the stick to say so). A wall, or a way too narrow for a thing, is said in words.
- **Seen**: the camera rises high over the board as the lid comes off, and comes as near as it can with the whole board
  under the words at the top of the picture, more than half its height (#466), and faces square to the grid or between, whichever has more of the board's links straight on the picture (`squareYaws`): in the first twenty boards of Bearbridge and Owlscar, 214 of their best ways' 306 steps were straight on it before, and all 306 after. What is in sight is worked out from inside every
  room the board reaches into (`View.alsoFrom`, read by `castleView.ts`), so all of them are drawn, floors and all, and the
  cells round them are darkened, those of the board's own rooms off the board too. Each cell's sides are outlined: gold where a thing goes through, orange where only the dog
  does; a wall is a low dark ridge, for a dark line read as a line on the floor; the plate's cell is ringed in gold, the other's way edged in blue, and the dog's own way on (the cell where it leaves the board, which must be left open) dashed in pale cream inside its cell, told from the blue by its dashes and its lightness by any eye; the task names all three. While something stands in that way, with every plate held, the cells of the dog's shortest way there are dashed too (`blockedWay` in `cells.ts`), so that what stands in it is seen. A sack walked into says that it is dragged, not pushed. With every plate held and still not done, it says what is left: something on the other's way, or on the dog's own way on.
  The grille only stirs while the plate is held. Once all is done, Undo, *Again*, the arrows and the stick are gone (`Playing.isDone`);
  half a second on, the picture cuts to the grille from in the room at a head's height, with the lid on again, and it goes
  up over 1.4 s as far as a portcullis drawn up, its spikes under the arch (`grilleRise` in `run.ts`): it went up the whole
  height, into the wall, and with the lid off into walls that the lid had cut, and nobody saw it. Then *Cleared, and quick*,
  *Cleared. Mouse can come through.* or *Cleared, though it took some shifting.*: never a sneer.

## The files

| File | |
|---|---|
| `src/minigames/push/measures.ts` | Every number |
| `puzzle.ts` | The rules, the best solution, and puzzles made backwards from it, as plain numbers |
| `greedy.ts` | The greedy player, and how often going greedily goes the long way |
| `arrows.ts` | The arrows, as buttons in the picture |
| `place.ts` | A floor in any castle, its camera high over it, where that rises from, and the grille |
| `run.ts` | The push played, tick by tick |
| `onPage.ts`, `view.ts`, `words.ts`, `sounds.ts`, `src/props/pushThings.ts` | The body, the camera and the words; the drawing (six draws); what is said and heard; the shapes |
| `cells.ts`, `cellRun.ts`, `cellsOnPage.ts` | On the castle's own cells: the rules and the search backwards; the run; the body, camera and words |

`Playing.actions` and `Playing.act` (`src/minigames/minigame.ts`) are new and optional: a minigame's own small buttons,
each with a key. The push's are *Again* and *Undo*; the others have none. `Minigame.begin`'s `ask` and `Playing.leaves`
(`MinigameAsk`, `MinigameLeaves`) are new and optional too, for the heist's links (#94).

## What it costs

Finding a floor takes 0.04 to 0.4 s on a computer, round 5 the longest, since it looks past the rooms rounds 1 and 3 took;
making the puzzle, played over by the greedy player, up to about 0.5 s in round 5 (a speed check holds it under 1.5 s);
both once, at the start.

## Checks

- `test/push.test.ts`: the rules by hand; the best solution of small boards drawn by hand, and one that has none; 348
  puzzles over every round on three kinds of floor, each solved in exactly the moves it says, within its band, and played
  to the end by the dog's own steps; the same seed, the same puzzle; and the run: the stick snapped, one square for a
  short push, the arrows that there are and what each does pressed and held, undo,
  begin again, help, what stopped it, Dog's own movements, and the grille: its words, how far up it is, its sounds and
  what is left.
- `test/pushCastle.test.ts`: on two real castles, one of them small, a floor for every round, indoors, level and clear;
  the camera straight on, 55° to 60° down, every corner in the picture clear of the words and the thumbs, every square at
  least 44 px deep on a phone; what is in sight worked out from inside the room; the camera's low place in the open air;
  three rooms for rounds 1, 3 and 5; a grille in an open doorway of the room on its floor, seen over the dog's shoulder
  past everything, or in the doorway asked for; and a puzzle on it solved in as few moves as it says.
- `test/pushThinking.test.ts`: the greedy player on a board by hand; detours that grow round by round; a greedy player
  who fails most of rounds 4 and 5 within three times the par; barrels never on the way in and every square still
  joined; what is said of a barrel; and a round 5 puzzle made in under 1.5 s [timed].
- `test/lid.test.ts`: the lid's test given to the castle's own shaders, to the flames' shader of its own, and once only,
  after what a material did before; not to the minigame's own stage, raw shaders, or one it cannot find its way into; off
  until it is taken off.
- `test/pushCells.test.ts`, `test/pushCellRun.test.ts`: the rules on cells on boards drawn by hand (pushed straight,
  dragged round a corner, never the other way, the dog's way on at the end); the run by the stick and the arrows, a position
  that can't be done and its prints, Undo as far back as one likes, and its own solution.
- `test/dogsCrossing.test.ts`: Bearbridge 5 with crossings: the board on the crossing, on its clear squares, the plate on
  one off every way, in 5 to 12 moves.
- `node test/browser/dogsWork.ts [folder] [push]` (`DOGS=owlscar:2` for another): Bearbridge at seed 5 on the heist's site, from the tavern's table to home, its other minigames left out, with the push played out on
  the cells and Mouse through after; with `push`, only as far as the push.
- `node test/browser/playtest.ts serve`, then `new?heist&castle=bearbridge&seed=7&dogs&out=…`: the heist played by script
  up to the push, which is then the playtester's.
- `node test/browser/minigames.ts`: by thumb, a step, *Begin again*, the words and buttons clear of each other, and a push
  played out to every plate held, with its card and its sounds.

## Not done

- **On cells:** the arch behind a chest; no sounds of its own yet; Bat's way gets it only where Mouse's does not.
- **The other goals:** a way cleared through the room (`ask` kind `clear`), a step built below a ledge (`step`), a statue
  that can only be pushed, and the dungeon's loose wall to lean on (#167).
- The heist does not yet pass `ask` or keep `leaves`: that is the heist builder's, as agreed on #94.
- The crates are the push's own: the store room's own crates and barrels stay where they are, as stone.
