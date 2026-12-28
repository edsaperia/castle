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

`src/tavern/smuggled.ts` stands the five about a tavern beforehand, in its own light, where a sharp player may see them and nobody says a word. They are first in the harbour, which is told before Goosemere: skis in a harbour tavern are the joke and the clue. Each tavern that has them has its own places for them, clear of what its picture shows there (`SMUGGLED`).

Where they are, never twice in the same place, and all five to be found on a phone held either way (`tavern.html?at=lodge`):

| | skis | lute | bottle | washing line | umbrella |
|---|---|---|---|---|---|
| harbour | by the door | by the crate | by Fox's paw | by the life ring | beside the lute |
| inn | by the hearth, among the pans | in the dark corner | among the innkeeper's own, on the mantel | by the window | drying before the fire |
| lodge | beside the lodge's own crossed pair, where nobody would look twice | before the logs | under Mouse's chin | by the lamp | in the corner |
| hotel | against the white panels | under the palm | in the ice bucket | on the wallpaper | against the panels |

## Putting it together

This is the moment in which the player sees what the skis were for. Mouse puts it together on the lock's own rules (`src/minigames/fit/fit.ts`, [MINIGAMES.md](MINIGAMES.md), *The lock*): *pick up, turn, put in*, with nothing of the lock's rules changed. Then Dog winds it (*wind up*), and Fox puts the umbrella in. `src/minigames/fit/crossbow/` has the rest:

| File | |
|---|---|
| `puzzle.ts` | One hand-made puzzle of four pieces: **the left ski** and **the right ski**, each under its own strap across the front of the belly; **the coil of line** on the hook at the pegs; and **the bottle** in the cradle on the neck. Its places are not drawn: the lute's own straps, buckles, hook and cradle show them (`luteFittings` in `src/props/longShot.ts`). Each piece fits only its own place, and one anywhere else spoils it, as a lock's piece may. They lie on the tray as they were carried: each ski upright (one tap), the bottle with its neck away (two), the coil any way. The skis and the coil are drawn larger than their places (`DRAWN`: a ski is 1.74 m, its strap five squares of 0.12 m), so the lock's rules are told how large each is drawn: it is **taken anywhere it is drawn**, one's own shape before another's drawn size, and lies on the tray with room for all of it; and a finger **holds a piece where it took it**, as the mouse does, where the lock lifts its small pieces clear above the finger (#382: a fresh player on a phone touched the skis' ends, and nothing, and saw a piece leap from under the finger). Where the roof is clear only so far to a side (`clearBeside` in `roof.ts`, kept with the roof as `clear`), the pieces lie no further out than that, more of them on the roomier side (#382: on Bearbridge 6's roof in its heist a ski and the coil lay in a wall, and the coil was never found); and a place with under 0.6 m clear beside it, both sides together (`LEAST_BESIDE`), is passed over for the next near by, if there is one. A push already held as it begins, as a thumb still on the walk's stick, is not taken for keys until it is let go; and its words are at the foot of the picture (`saysLow`), for the lute is where they would be. A piece let go on its place but the wrong way round is told *Turn it first.*, and its place shows faintly for a moment, as after a slip. It is played as the lock's round 2 whatever the heist's round, so its par is 36 s. A square is 0.12 m on the roof. |
| `view.ts` | The lute on its back on a cloth whose far corner lifts in the wind, by a lantern's warm light. A ski that goes in **springs out to its own side**; with both skis in and the line on its hook, the line runs **from tip to tip** as a string; as Dog winds, the skis **bend into a bow** and the string comes back to the nut; and the umbrella slides in along the neck. Nothing changes by magic: the crossbow is the very pieces, where they went. |
| `onPage.ts` | The eye **over Mouse's right shoulder** as she crouches at the foot of the cloth, straight over her, tipped some 51 degrees down: the crew are as tall as people in the castle, and so only the top of her hood and an ear are at the foot of the picture, wherever she goes along it (#382: from a step behind her, her head covered the foot of the cloth). A finger on that picture is taken down to the cloth (`underFinger`) and given to the lock's rules as where it would be on their own picture. Mouse goes along the foot of the cloth to whatever she holds. When the four are in: **one looks through the bottle** for a second, a step forward of the same eye, and in its dark ring there is nothing of the lute, only what lies beyond; **Dog winds** at the pegs while it is held (the button, a finger or Space), 1.4 s held, or by herself after 6 s, with a gauge of how far it is wound (*Wound*, at the top) and the task no longer the pieces but the winding and the bolt; **Fox puts the umbrella in**; and the eye goes back. Dog and Fox come in beside the lute, and wait behind the eye till then. |
| `roof.ts` | Where it is done at Bearbridge: an edge from which a rope can be pulled tight (`ropeAcross`) over the river that runs through the castle, level or down from us, to dry ground or a roof beyond, never into the water; from the highest edges first, and only from an edge with a drop of 3 m just ahead of it; the first rope long enough that has a level place near it with room for the cloth and Mouse is the one, the place on the same roof if it has room, the roomiest first, facing the way the rope goes where it can. Fox shoots from that edge. A castle with no river through it has none. |

`?minigame=fit&crossbow` plays it on that roof where the castle has a river through it (as Bearbridge, or `&site=river`), and else on clear floor in a room (1.8 m round its middle, or 1.2 m, or 0.8 m in a castle of small rooms).

## One scene (`src/minigames/longshot/scene.ts`)

`?minigame=longshot&site=river` plays all of it where the castle has a river through it, as Bearbridge: **put together, shot, and the rope across**, with no plan between them. Mouse puts it together on the roof `roof.ts` found; when it is whole and wound, the picture cuts to Fox at that roof's edge, the crossbow at his shoulder, and he shoots (below) at the board of a lantern post on the far side. The glass he looks through is the bottle on the lute, and all round it the picture is dark.

- **The rope** is found first: from a roof's edge by `ropeAcross` with the long shot's own reach, **35 m to 70 m**, over the river and on beyond it, **down from us all the way**, for it is ridden; clear under it for whoever hangs from it; and checked to where it is really tied, 1.9 m up the post, at the board's middle. All of Bearbridges 1 to 20 have one, of 35 m to 47 m. Where a castle has none so long, it takes the longest it has, and the shot blows harder across and has a smaller board by the same share (`harderFor`): 35 m over its length.
- **A hit:** the umbrella opens on the post and holds, and that very rope is **left as one of the castle's** (`castle.ropes`, [ROPES.md](ROPES.md)). Nobody walks it: longer than 16 m, a rope is for riding down. The shot is the first use of it.
- **Then down it,** one after another (`downTheRope.ts`, on the rope's own sliding, [ROPES.md](ROPES.md), *Sliding down*): Fox first, who shot it, and the picture rides behind him as it rode behind the bolt; then, from beside the post under the open umbrella, it looks up the rope at Mouse and Dog coming down after him. Each steps aside from the foot once down, out of the way of the next, and the words are the ride's own (*And down the rope, one after another.*). The line that went with the bolt is not drawn once it is taut: from then on it is the castle's rope, and drawn as that. Nothing is asked of the hands, and it costs nothing on the clock, which stopped with the shot. They end on the far bank.
- **A miss** leaves none: the umbrella goes on past the post, and nobody rides anywhere.
- How it went is both parts' results as one: their seconds and par added, and how well as the mean of the two.
- Elsewhere, `?minigame=longshot` is the shot alone, from the battlements at a post beyond the castle, as before.
- The search takes 0.03 s to 1.4 s on a computer, before it begins (it took 1.7 s to 4.7 s while it looked from every place on every roof and chose among the longest).

## In a heist (`src/heist/games/longShot.ts`, `src/minigames/longshot/laid.ts`)

Coordinator, 2026-12-28, on #276: "Two beats, not one that hands over … The roof is a shared stop of the three, found from the castle as it stands, laid beforehand … Bearbridge only, and once a heist."

- **Mouse's beat:** her last beat before Fox's last, in a round before his (a heist has one settled minigame a round), in the room it ends in. From there the picture cuts to the roof, where she puts it together and Dog winds it beside her, and Fox puts the umbrella in; and back to where she came to, for her way goes on from there.
- **Fox's beat:** his last before the way out, in the room it ends in, on the same roof, which Mouse's beat found and laid: it is looked for once a castle. He shoots; a hit leaves the rope in the castle, and a miss leaves the heist as it was, with the way out it had. Then back to where he came to.
- **Bearbridge only:** a castle of Bear's house over its river. 15 of Bearbridges 1 to 20 have both; in the other five, Fox's last beat is in the same round as every beat of Mouse's before it, or she has none before it. What it costs to plan: at Bearbridge the settled minigames take 0.05 s to 0.7 s to place on a computer, the roof's search with them; the planning goes on a little at a time, as it did.
- **The way out after a hit** (`src/heist/zipLine.ts`; coordinator, 2026-12-28: "after a hit the way out is *down the rope, one after another*; after a miss, the one there was before"):
  - *Leaving after a round:* each of Fox, Mouse and Dog walks to the room under the rope's top, the nearest place of the castle's ways under the roof, for the roof is not walked to. From there the picture cuts up to the rope, and down it they go, the picture behind them; those down already stand aside at its foot. Their beat out is done once the ride is over, out on the far bank. Bat leaves by his own way, and a plan blown leaves as it would have.
  - *At the end of the heist:* each one's escape is the last 4.5 s of the slide and the landing in their own place, seen from beside the post under the umbrella, from the first place there an eye's height over the ground with air about it and a clear sight of the rider all the way down, with words of its own (*I go down our own rope.*, *Mouse goes down it after me.*, *And Dog, last, under the umbrella.*).
- **Seen in the browser** (Bearbridge, seeds 3 and 14, on the dev server, every beat played by putting the player where it ends): Mouse puts it together, Fox's hit leaves the rope, and the heist goes on with Fox back where his beat came to; at seed 3 it ends with Fox, Mouse and Dog down the rope in their escapes, and at seed 14, *Leave* taken after round 2, each walks to the room under the roof and rides down, and then their escapes. It found two faults, mended: the places at the foot were off the bank, and the escapes looked at a hillside from inside it.
- **Not yet:** Bat's line coming to Mouse by the drop, which is the heist's.

## Still to come

At Goosemere the umbrella carries the draught, and drips.

## The shot (`src/minigames/longshot/`)

**Rough**: `?minigame=longshot`. From the battlements of any castle to a post with a lantern, 42 to 78 m off on the open ground beyond it, with a line behind the bolt. A heist places it only at Bearbridge, on its roof (above).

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
