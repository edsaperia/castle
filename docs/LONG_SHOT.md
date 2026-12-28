# The long shot

Ed, 2026-12-27, on #276: "Yes. All of those ideas are great." A great crossbow with a spyglass, too big to carry past anybody, goes into a castle as five innocent things, each carried by one of the crew in their own way, and is put together on a roof at the height of the heist. Fox shoots one bolt with it, at a bell, a rope's mark or a bowl of soup, never at anybody.

## The five pieces

`src/props/longShot.ts`. Each thing is one shape with its colours at its corners, drawn at once like the other carried things (`playThings.ts`). The crossbow is made of those very shapes, moved, so that it reads at a glance as them.

| Looks like | Carried by | Is |
|---|---|---|
| a pair of skis, red with two cream bands, as on the lodge's wall, with their poles | Dog | the bow, laid across the front, the tips curling forward; the two poles are its two front legs |
| a lute | Fox | the stock: its belly at the front carries the bow, its neck runs back to the shoulder, and its pegs at the back are the winder (Dog winds the pegs) |
| a bottle of wine | Mouse | the spyglass, strapped beside the neck, its foot forward |
| a coil of washing line with three pegs still on it | Bat | the string, tied short of each ski's tip and drawn back to the nut, a peg still on near each end |
| a furled umbrella | whoever is left | the bolt, along the neck, its iron ferrule past the bow |

`longShotShape(drawn, stage)`: `drawn` is how far the string is wound back, from 0 to 1. `stage` is how many pieces are on the lute, in the order Mouse puts them on (`LONG_SHOT_STAGES`): skis (with the poles), line and bottle; then Fox puts in the umbrella. Behind, it stands only on Fox's shoulder, or, while it is put together, on the parapet.

## In the taverns

`src/tavern/smuggled.ts` stands the five about a tavern beforehand, in its own light, where a sharp player may see them and nobody says a word. They are first in the harbour, which is told before Goosemere: skis in a harbour tavern are the joke and the clue. Each tavern that has them has its own places for them, clear of what its picture shows there (`SMUGGLED`). The inn, the lodge and the hotel are to have them too, never in the same places, and in the lodge the skis are among other skis.

## Putting it together

Mouse puts it together on the lock's own rules (`src/minigames/fit/fit.ts`, [MINIGAMES.md](MINIGAMES.md), *The lock*): *pick up, turn, put in*, with nothing of the lock's rules changed. `src/minigames/fit/crossbow/` has the rest:

| File | |
|---|---|
| `puzzle.ts` | One hand-made puzzle. The lute lies on its back, neck towards Fox; its straps hold three places, chalked round: the **skis** across the belly (nine squares, slanted at the tips), the **coil of line** by the pegs (a diamond), and the **bottle** beside the neck (a square and a half). Each fits only its own place, but the bottle laid sideways fits in the skis' row, and spoils it, as a lock's piece may. They lie on the tray as they were carried: the skis upright (one tap), the bottle with its neck away (two), the coil any way. It is played as the lock's round 2 whatever the heist's round, so the pieces turn and its par is 36 s. |
| `view.ts` | Seen from straight above: Dog's tarpaulin, the lute, the chalk and the three props as they are. When all three are home the crossbow is whole (`longShotShape(0, 3)`) and **Fox puts the umbrella in** along the neck, as the lock's bolt goes back. One square is 0.19 m on the roof. |
| `onPage.ts` | The eye from behind Mouse's shoulder to straight over the lute, which stays there until the umbrella is in; Fox, who comes in from beside Mouse to behind the neck; and the words. |

`?minigame=fit&crossbow` plays it by itself, on clear floor in a room (1.8 m round its middle, or 1.2 m, or 0.8 m in a castle of small rooms), until a heist asks for it on a roof.

## Still to come

The roof at Bearbridge, with the shot and the ride, with Fox's builder. Dog winds it with a turn of the pegs (*wind up, let go*). The bolt is an umbrella: at Bearbridge it opens when it is across, and that is what holds the rope; at Goosemere it carries the draught, and drips. The inn, the lodge and the hotel have the five too, in other places.
