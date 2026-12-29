# The trap floor (`src/minigames/trap/`)

One of [the minigames](../MINIGAMES.md).

Mouse's second, and rough (#222): *Minesweeper* on a room's own floor. Ed, 2026-12-27: "if the puzzle has a grid, can that be the floor of the castle itself" (#263). Some rooms are laid with large square flagstones, 67 cm across, as the castle is dressed (`src/castle/slabs.ts`; [CASTLE.md](../CASTLE.md)), and the game is played on those very stones: they are there before it, in *Only walk* too, and stay after it. Some of them are **false**, and the room's own lever, on the wall at the far side, locks those (`src/castle/floorLevers.ts`). While it is played, stones that nobody has listened at are in shade; that, the numbers and the pegs are all it adds.

**The skill:** a number says how many of the eight stones round it are false. **Tap** a stone, and Mouse runs there over those that are known, treads on it and listens; where nothing is heard, the stones round it open by themselves. **Hold** a stone to put a **peg** in it, carry one there from the **pouch**, or tap the pouch to have pegs in hand. Tap a number whose false stones are all pegged, and Mouse runs over the rest beside it. Taps wait their turn. With keys: the arrows and Space, and R pegs.

A false stone tips: Mouse hangs from its edge for 3.2 s and is heard, and the stone is known from then on. After one and a half times the par, a stone that must be sound starts to shine. At the lever the false stones lock, one after another, and the floor is safe for whoever comes next.

| Round | Stones | Of them, false | What has to be worked out | How often | Par |
|---|---|---|---|---|---|
| 1 | 9 by 6 | 14% | one number at a time | 5 to 10 times | 30 s |
| 2 | 10 by 6 | 17% | one number at a time | 6 to 14 | 45 s |
| 3 | 11 by 7 | 19% | two numbers together | 12 to 22 | 60 s |
| 4 | 12 by 7 | 20.5% | two numbers together | 16 to 30 | 75 s |
| 5 | 13 by 7 | 22% | two numbers together | 20 to 42 | 90 s |

**It never needs a guess:** `floor.ts` lays floors until one can be crossed by thought alone (`crossByThought`), with as much of it as the round asks, or as near to that as it finds. `place.ts` finds the board: a room with those flagstones where at least seven in ten of the board's stones are whole, level, clear and joined to where Mouse begins. Where the round's own size does not fit it takes an easier round's. The board lies by the lever: with its wall at the right end, or along the far side with the lever over the right end of that. The stones from which it can be reached are gold, and the lever is in the picture from above too where the stones are not made too small by it. Mouse begins, where one can, on a row from which the lever is seen.
