# The sluice (`src/minigames/sluice/`)

One of [the minigames](../MINIGAMES.md).

Dog stops the mill of Bearbridge ([MACHINES.md](../MACHINES.md)). Its sluice hangs by a chain from a hand wheel beside the millstones, on a catch. **Rough.**

**The rules are the tug's own** ([TUG.md](../TUG.md)): `startTug`, with the river on the other end in place of a guard. Hold to dig in, let go to heave. The chain hangs slack, spots fill over the wheel as the river is about to pull, and it pulls. Hauled right in, the sluice is off its catch and the river has it with all its weight: then she lets go, and it drops. The picture cuts to the stones, which stand still 1.7 s after.

- **Where** (`place.ts`): at the hand wheel, on floor that the mill keeps clear for it, from wherever in the room the two of them are best seen; and a second place that the stones are seen from. It looks at the castle as it stands, a few milliseconds at a time.
- **What it leaves:** the fact `mill stopped`. The hand wheel is `shut`, so the wheel outside is still and can be climbed, the room is silent, and its rumble hides nothing any more. It stays so until the heist begins anew (`openAgain`).
- **How far it has come** is a bar at the top, *Sluice*, full as it comes off its catch; it starts at half, for the river can have it back. The words are at the foot, clear of the red spots.
- **What it is for:** the vault behind the mill's water. Dog is sent to it only in a heist with a beat in that vault (`goesBehindWater`, `src/heist/behindWater.ts`), for stopping the mill does nothing else for the crew; then the briefing says so (`VAULT_LINES`), the plan before her scene (`STOPS_THE_MILL`, `goals.ts`) and the task, and as the water runs off, that it is from before the vault. Bearbridge's all do: `placeMillStop` (`src/heist/millStop.ts`) puts it on her last stop at the mill before that, before anything else is asked of her there. It can be left; the mill is stopped all the same by the time somebody goes down.
- **In a heist** (`src/heist/games/sluice.ts`), where there is no room for the guard who goes up with the hoist (below), it is placed when Dog's way goes through the mill's room. In Bearbridge the mill is a stop of Dog's own (`millFor`, `writeAsk.ts`).
- **To play:** `?minigame=sluice&castle=bearbridge&seed=2&heist&tavern=no`.
- `src/props/strain.ts` (the spots and the chain) and `viewFrom` are shared with the tug.
