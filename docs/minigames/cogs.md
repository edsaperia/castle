# The clockwork (`src/minigames/cogs/`)

One of [the minigames](../MINIGAMES.md).

Mouse's fourth, and rough (#222): gear trains. A clock lies open on a bench: a blue wheel that drives, a gold one or two that are to turn as the arrow on them shows, pegs, and loose **cogs** of five sizes. **Drag a cog onto a peg:** if it touches one that turns, it turns at once, the other way about. The arrow is green when a wheel turns as shown, and red when it turns the wrong way: then it takes one cog more, or one less. Three in a ring jam. What is in the way of a cog is ringed in red.

**It lifts a grille** across the doorway into the next room on Mouse's way, where there is one that can be seen from the room (`src/minigames/gate.ts`): that is shown first, nobody gets through it meanwhile, and once every wheel is right the picture goes to it as it goes up. Without one the clock only strikes.

**In a castle with a clock** ([MACHINES.md](../MACHINES.md), *The clock*) it is that clock's own train, on the plate of its frame, or nowhere: there is no bench of cogs besides. It is seen whole or in pieces before she comes to it and after, it drives the castle's hands and bells, and *Mouse starts the clock: we’ll need it to strike* is so, for the strike is what hides whoever goes past the guards later.

| Round | Cogs needed, and to spare | Gold wheels | Pegs that lead there the wrong way | Par |
|---|---|---|---|---|
| 1 | 2 | 1 | no | 25 s |
| 2 | 3 | 1 | no | 40 s |
| 3 | 4 and 1 | 1 | yes | 55 s |
| 4 | 5 and 1 | 2 | yes | 75 s |
| 5 | 6 | 2 | yes | 90 s |

`works.ts` makes each from a train that works, checks that no fewer cogs would do, and turns every wheel so that its teeth are in the other's gaps. After one and a quarter times the par, one cog after another finds its own peg.
