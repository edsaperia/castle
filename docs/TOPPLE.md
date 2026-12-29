# Dog's topple

A minigame (`src/minigames/topple/`, `?minigame=topple&round=1..5`), from the classic of dominoes ([issue #222](https://github.com/edsaperia/castle/issues/222)). **Rough:** being tried in heists; nothing about it has been ruled on by Ed.

**The thumb** is the barge's ([BARGE.md](BARGE.md)): wind up and go. The stick walks Dog a square at a time. What is before her, or else beside her, has two arrows at its foot ([DEEDS.md](DEEDS.md)), so that the marks on its top stay in sight: **the bent one** turns it a quarter for each press, to the right as seen from above; **the straight one**, held, winds her up, its rim filling, and let go she rams the first thing along her way, however far off. From there it runs by itself. The straight one is faint where what it would strike faces her. On a computer E turns and Space rams.

## The rules (`rules.ts`)

- **Suits of armour**, **bookcases** and **columns** stand about. Each falls the way its arrow points, whichever way it is struck, and reaches 1, 2 or 3 squares, as many as its arrow has marks. It strikes the first that stands within its reach, and that one falls in its turn: a **run**.
- One struck in the face, against its arrow, only rocks, and the run ends there. So it does at stone, at a bust on its plinth, and where nothing is in reach.
- The **barricade** over the way out is too much for Dog. It takes a run of so many (its **weight**, shown as red spots, which fill as they come down), the last of them falling on it.
- To start one takes a force of 2. Wound up less, she only rocks it. Winding up at one that faces her turns its arrow red. A ram that brings nothing down is not counted.
- *Undo* stands them all up again as they were before the last ram; *Again* begins afresh. After twice the par, the next one to turn is framed, with paw prints the way it should fall, and then the one to ram.
- In rounds 1 and 2, all that would come down is marked as she winds up; from round 3 only the one she would ram.

## How it is laid (`lay.ts`)

Backwards, from the one that falls on the barricade to the one she rams, so that it can always be done; then some of the run are turned the wrong way, and others stood about that are not needed. Of 12 layings, the one kept has most corners and kinds in its run, needs most turning, and has least coming down as it stands. `solve` finds the run that needs the fewest turns, for the help and for the tests.

| Round | Weight | Others | Busts | Turned wrong | Par |
|---|---|---|---|---|---|
| 1 | 3 | 1 | 0 | 1 | 25 s |
| 2 | 4 | 2 | 1 | 2 | 35 s |
| 3 | 5 | 2 | 1 | 3 | 50 s |
| 4 | 6 | 3 | 2 | 4 | 65 s |
| 5 | 8 | 3 | 2 | 5 | 85 s |

**What it needs of a castle, where it is in a heist, and how it stands there before and after:** as the barge ([BARGE.md](BARGE.md)): on the castle's own chequered tiles, a tile a square, in a hall Dog goes through, with the barricade in the doorway her way goes on by. `?heist&try=topple&seed=9` begins just before one. What comes down lies there for good, and is climbed over. In a smaller hall the run is shorter. **What it leaves:** the way is clear.

What it is drawn on (barricade, busts, dust, bits and spots) is `src/minigames/barge/set.ts`, shared with the barge.
