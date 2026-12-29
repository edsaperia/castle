# The snatch (`src/minigames/snatch/`)

One of [the minigames](../MINIGAMES.md).

Bat's way with a cell: the keys off their hook on the wing, and then the lock. The drop needs a tall hall; this is the same kind of game for a jail one storey high. He goes round and round under the vault by himself, "languid and acrobatic; effortless movement, tricks and showing off" (Ed, 2026-12-27).

**The skill:** one button, at the moment: ***Swoop***, on the keys and then on the lock ([DEEDS.md](../DEEDS.md)), there from 1.1 s before it is time, with a ring that closes till then, and gone soon after. A press anywhere on the right half is one on it. A light hangs on his way where what he wants lies straight ahead. It turns from white to yellow as he comes to it, and green: a press then sends him down, he has the keys in passing, and comes back up with a roll. The second time round it is the lock, and the door swings open as he lands. Pressed too soon or too late, he only goes round again, and is told which it was: time, never a bump or a noise.

| Round | Pace | The light is green for |
|---|---|---|
| 1 | 2.7 m/s | 0.52 s |
| 2 | 3.2 m/s | 0.4 s |
| 3 | 3.8 m/s | 0.3 s |
| 4 | 4.4 m/s | 0.23 s |
| 5 | 5 m/s | 0.18 s |

After two misses it is green 1.7 times as long, and after four he goes by himself as it turns. Every number is in `measures.ts`.

- **Where** (`lay.ts`): a ring in the air of the gaoler's own room, 0.85 to 1.3 m from its middle and as high as there is air, from which both the keys and a cell's door lie open; and a seat that sees the whole of it, with nothing that matters under a thumb. Most jails of Houndsmoor have one, for the keys hang where Bat can have them and a door from one ring (`cellDoors` in `src/castle/chambers.ts`): on a wall in sight of the door with the most air before it and no door of the jail’s own standing open there, or on the bars beside that. In the others he has the keys as Fox does. It is played in other castles too, by Bat, for one of the crew whom a guard has locked up ([heist/guards.md](../heist/guards.md), *Caught*).
- **By itself:** `?minigame=snatch&round=1`, in a castle with a dungeon.
- **It opens the dungeon's own door,** and takes its own ring of keys; broken off, the door is shut again.
