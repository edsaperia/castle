# Dog's barge

A minigame (`src/minigames/barge/`, `?minigame=barge&round=1..5`), from the classic of sliding on ice ([issue #222](https://github.com/edsaperia/castle/issues/222)). **Rough:** made to be tried by thumb; nothing about it has been ruled on by Ed, and being tried in heists.

**The thumb: wind up and go.** The stick points Dog, the button held winds her up, and let go she goes. Nothing turns her then, and nothing stops her but what she hits. All of Dog's barging games are to have this thumb.

## The rules (`rules.ts`)

- She slides straight on over a polished floor until something stops her: a wall, a pillar, the hall's own tables, armour and chests, or a marble bust on its plinth.
- Winding up gives her a **force** of 1 to 4, shown as spots over her head as she winds up. Each **jar** she breaks takes one. With none left she stops where the last jar stood, which is how she gets to the middle of the floor. With nothing in the way, a gentle charge goes as far as a hard one.
- A **crate** takes all the force she has left, and flies on with it, breaking jars in its turn, or striking another crate.
- The **barricade** over the way out has 2 or 3 **bars**, shown as red spots, and bursts for a force of as many: hers, or a crate's. Held to less, it holds.
- Before she goes, in rounds 1 and 2, chevrons show how far she would get, a frame is round each thing that would break, a gold paw print lies where she would stop, and the barricade's spots light up. From round 3 only her way to the first thing she would hit is shown.
- *Undo* takes back a charge, as many as there are; *Again* begins afresh. After twice the par, the next charge is told: which way to point her, and how hard.

## What stands on the floor (`lay.ts`)

Things are laid at random and solved by a search over every charge (`solve`), so what is kept can always be done, in as many charges as the round asks. Of 14 that will do, the one kept brings down most, the last charge above all, and can't be done as quickly by winding right up each time.

| Round | Things as thick as on | Jars | Crates | Busts | Bars | Charges | Par |
|---|---|---|---|---|---|---|---|
| 1 | 7 × 4 | 6 | 0 | 1 | 2 | 2–3 | 20 s |
| 2 | 8 × 4 | 8 | 0 | 2 | 2 | 3–4 | 28 s |
| 3 | 8 × 5 | 11 | 1 | 2 | 2 | 4–5 | 40 s |
| 4 | 9 × 5 | 13 | 2 | 3 | 3 | 5–7 | 55 s |
| 5 | 10 × 5 | 16 | 3 | 4 | 2 | 6–8 | 75 s |

A smaller hall has fewer things, and a larger one up to a third more. They never shut a way through the hall between its other doorways. **What it leaves:** the way is clear (`leaves.fact: 'way clear'`).

## Where it can be (`place.ts`)

**On the castle's own chequered tiles, a tile a square** (Ed, 2026-12-27: "if the puzzle has a grid, can that be the floor of the castle itself"; [#263](https://github.com/edsaperia/castle/issues/263)). The board is the whole of a hall: every tile that is clear and can be come to from the way out, 17 to 120 of them, no more than 17 across the picture and 11 into it. What is not clear is what the castle has there already. While it is played those tiles are in shadow, for a pillar can take four of them. The tiles lie to the castle's grid ([TEXTURES.md](TEXTURES.md)), so a row of them runs straight out by the doorway with the barricade in it. She begins at the tile nearest the way she came in by. The lid taken off the room and the camera are the push's ([PUSH.md](PUSH.md)), but that what stands on the floor is seen whole up to 1.35 m. It stops every few milliseconds as it looks.

## It stands in the hall (`hall.ts`, `src/minigames/standing.ts`)

Nothing arrives for the game, and nothing vanishes after it. The jars, crates and busts and the barricade stand in the hall from when the heist's plan is made, lit as its furniture is, and nobody walks through them; and they stay as they were left, shards, planks and all.

- **It is never in anybody's way.** It is not put where somebody goes through that doorway in a beat before (`isInTheWay`); once it is played, left, or everybody is leaving, the way is open; and things left where nobody could get by them hinder nobody.
- **With no heist on**, as in *Only walk*, one hall of the castle stands as for the barge and another as for the topple, with every way open (`atRest.ts`).
- **For another game:** give its `Minigame` a `stand(laid)`, which returns a `Standing`: where it is, what of it is solid now, how it is opened and how it is drawn. The heist and the `minigames` feature do the rest.

## In a heist (`src/heist/games/barge.ts`)

Rough, and Dog's: in a chequered hall that one of her beats goes through, with the barricade in the doorway that her way goes on by, never in the room where the way ends. Of heists 1 to 20, 18 have a place for it, and 17 for the topple; castles 1 and 13 have none for either, their halls being too large or too small. `?heist&try=barge&seed=9` begins just before one.

## Not yet

- The hall's own armour and tables stop her, and are not brought down.
- Guards walk through what stands in a hall, if their round goes there.
- The crash is not yet heard by any guard.
