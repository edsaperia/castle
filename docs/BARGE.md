# Dog's barge

A minigame (`src/minigames/barge/`, `?minigame=barge&round=1..5`), from the classic of sliding on ice ([issue #222](https://github.com/edsaperia/castle/issues/222)). **Rough:** made to be tried by thumb; nothing about it has been ruled on by Ed, and being tried in heists.

**The thumb: wind up and go.** The stick points Dog, the button held winds her up, and let go she goes. Nothing turns her then, and nothing stops her but what she hits. All of Dog's barging games are to have this thumb.

## The rules (`rules.ts`)

- She slides straight on over a polished floor until something stops her: straw bales round its edge, stone, or a stack of barrels.
- Winding up gives her a **force** of 1 to 4, shown as spots over her head as she winds up. Each **jar** she breaks takes one. With none left she stops where the last jar stood, which is how she gets to the middle of the floor. With nothing in the way, a gentle charge goes as far as a hard one.
- A **crate** takes all the force she has left, and flies on with it, breaking jars in its turn, or striking another crate.
- The **barricade** over the way out has 2 or 3 **bars**, shown as red spots, and bursts for a force of as many: hers, or a crate's. Held to less, it holds.
- Before she goes, in rounds 1 and 2, chevrons show how far she would get, a frame is round each thing that would break, a gold paw print lies where she would stop, and the barricade's spots light up. From round 3 only her way to the first thing she would hit is shown.
- *Undo* takes back a charge, as many as there are; *Again* begins afresh. After twice the par, the next charge is told.

## What stands on the floor (`lay.ts`)

Things are laid at random and solved by a search over every charge (`solve`), so what is kept can always be done, in as many charges as the round asks. Of 14 that will do, the one kept brings down most, the last charge above all, and can't be done as quickly by winding right up each time.

| Round | Floor | Jars | Crates | Barrels | Bars | Charges | Par |
|---|---|---|---|---|---|---|---|
| 1 | 7 × 4 | 6 | 0 | 1 | 2 | 2–3 | 20 s |
| 2 | 8 × 4 | 8 | 0 | 2 | 2 | 3–4 | 28 s |
| 3 | 8 × 5 | 11 | 1 | 2 | 2 | 4–5 | 40 s |
| 4 | 9 × 5 | 13 | 2 | 3 | 3 | 5–7 | 55 s |
| 5 | 10 × 5 | 16 | 3 | 4 | 2 | 6–8 | 75 s |

On a smaller floor there are fewer things. **What it leaves:** the way is clear (`leaves.fact: 'way clear'`).

## Where it can be (`place.ts`)

Indoors, in a room of three cells or more, with 5 by 4 to 10 by 5 clear squares of a metre before a doorway. The floor is laid square to that doorway, at whatever angle it stands, and the barricade is in it, so that she bursts out into the next room. She begins at the square nearest the way she came in by. The lid taken off the room, the camera and the squares are the push's ([PUSH.md](PUSH.md)). It stops every few milliseconds as it looks.

## In a heist (`src/heist/games/barge.ts`)

Rough, and Dog's: in a room that one of her beats goes through, with the barricade in the doorway that her way goes on by, never in the room where the way ends. `?heist&try=barge&seed=1` begins just before one.

## Not yet

- Armour, shelves and weak walls to bring down, besides jars.
- The crash is not yet heard by any guard.
