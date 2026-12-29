# Minigames

Pieces of play that a heist places on somebody's way ([heist/games.md](heist/games.md)). Each is one of the crew's, but past the guards, which is anybody's. **Rough** ones are being tried: plain shapes, and sounds borrowed from the others. Nobody has ruled on any of their numbers, which are in each one's `measures.ts`.

`minigames.html` plays one by itself: which, at which round, in which castle and at what hour. It opens the castle's page with `?minigame=climb&round=2&seed=6&time=night`; the card at the end has *Again*, the rounds either side and *Another wall*. With nothing asked for in the address, the castle is just as it was. The prototypes' switch is not needed.

**[What they share](minigames/shared.md)**: the round, the one button, the cameras, the grades, and how one is tried.

- **Fox's:** [the climb](minigames/climb.md) and the open window that it ends at, [the shot](minigames/shot.md), [the bank shot](minigames/bank.md), [the steady paw](minigames/paw.md), [the sweep](minigames/sweep.md), [the beam and the ledge](minigames/balance.md), and [the long shot](LONG_SHOT.md).
- **Mouse's:** [the lock](minigames/lock.md), [the trap floor](minigames/trap.md), [the puzzle box](minigames/box.md), [the clockwork](minigames/cogs.md), [the pipes](minigames/pipes.md), [the recipe](minigames/brew.md), and [inside the walls](WALLS.md).
- **Bat's:** [the glide](minigames/glide.md), [the drop](minigames/drop.md), [one swoop](minigames/swoop.md), [the swing](minigames/swing.md), [the echo](minigames/echo.md), [the snatch](minigames/snatch.md), and [over the roofs](minigames/roofs.md).
- **Dog's:** [the push](PUSH.md), [the sluice](minigames/sluice.md), and the ones with a document of their own: [the barge](BARGE.md), [the topple](TOPPLE.md), [the tug](TUG.md), [the ram](RAM.md) and [the tray](TRAY.md). The great wheel (`src/minigames/wheel/`), the wheel that stopped (`src/minigames/stopped/`) and the guard who goes up with the hoist (`src/minigames/hoist/`) are in [MACHINES.md](MACHINES.md).
- **Anybody's:** [past the guards](minigames/evade.md), and [the bonk](minigames/bonk.md), by which whoever is caught is freed.

**The vault** (`src/minigames/haul/`). Dog hauls the great door of Foxhall's vault open ([STRONGROOM.md](STRONGROOM.md)), by a chain on the wheel of it. **It is the sluice's haul** (`src/minigames/sluice/hauling.ts`), and so the tug's rules, with a door in place of a river: the bar over the picture and the door itself show how far she has it. As it goes over she lets go, and it swings wide by itself. It needs the floor before that door, which every one of them has, and somewhere to see her and the wheel from (`haulsAt`). `?castle=foxhall&minigame=haul&seed=4`.
