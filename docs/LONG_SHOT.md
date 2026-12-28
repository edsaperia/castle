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

## Still to come

Putting it together is Mouse's game of *pick up, turn, put in*. The ride down the line, for a getaway, is Fox's builder's, after the shot. The bolt is an umbrella: at Bearbridge it opens when it is across, and that is what holds the rope; at Goosemere it carries the draught, and drips.

## The shot (`src/minigames/longshot/`)

**Rough**: `?minigame=longshot`. From the battlements of any castle to a post with a lantern, 42 to 78 m off on the open ground beyond it, with a line behind the bolt. No heist places it yet.

- **The stick points it. Hold,** and the eye goes to the spyglass (the bottle: its green rim is round the picture) and the breath is held. **Let go, and it is loosed:** one bolt, and no other.
- **The wind** takes the bolt aside, swells and falls, and comes from the other side by turns. Red ribbons by the bow and by the post tell it. Wait for them to hang, or aim off to the other side. In the first three rounds the dots go as far as can be seen through the glass, and bend with the wind.
- **Out of breath,** the eye comes away by itself and nothing is loosed.
- **The picture rides with it,** at half its pace. Across, the umbrella opens. Near the board's edge, it is by a whisker: time slows, and a second comes off the clock.
- **A miss** is seen to its end, and the crew go the other way. Nobody shot at all in five times its par: likewise.

| Round | The board | The wind | It swells and falls in | The breath |
|---|---|---|---|---|
| 1 | 1.5 m across | 50% | 7 s | 5 s |
| 2 | 1.36 m | 65% | 6.4 s | 4.5 s |
| 3 | 1.24 m | 80% | 5.8 s | 4 s |
| 4 | 1.12 m | 90% | 5.2 s | 3.6 s |
| 5 | 1 m | 100% | 4.7 s | 3.2 s |

A full wind takes the bolt 1.7 m aside in its first second, and four times that in two. The bolt's fall is allowed for as it is laid, and is not the player's to think of.

`place.ts` finds the wall-walk and the post (9 of castles 1 to 10), `longshot.ts` is the run, and `test/helpers/longShooters.ts` plays it by a script. What it uses again: the shot's breath, and the bank shot's ride and dots.
