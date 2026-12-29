# The bonk (`src/minigames/bonk/`)

One of [the minigames](../MINIGAMES.md).

Ed, 2026-12-27: "If someone is caught by a guard, another character can knock the guard out or spring them from the dungeon?" This is the first of the two, played as whoever comes. A guard leads a friend off by the scruff, 8 m ahead. The player comes up behind him, out of his light, and presses **Bonk**, a button that comes up beside his helmet once he is in reach ([DEEDS.md](../DEEDS.md)): a cartoon bonk, stars round his head, and he is asleep on the floor and snoring. Nobody is hurt, and nothing is shot at anybody.

- **It opens with a look at the two of them** from the side, 2.6 s, which a push of the stick ends. The player walks as always, with *Crouch*, and there is nothing to press until he is in reach.
- **He goes slowly** (0.45 to 0.5 m/s) along a level stretch of a real way. Every 6 to 8 s he stops, and 0.7 s later turns round and looks back for about 2 s, as far as his light falls. That stop is what to watch for.
- **Close in while he walks.** He can be bonked from within 1.2 m and from behind (up to 1.44 m once the button is there), and not while he is turned round. Coming too near too loudly is what goes wrong; there is no swing at nothing. A run is heard 7 m off and a walk 1.9 m, so the last steps are on tiptoe. A noise has him round in no time, looking for 2 s.
- **The movements** are `held by the scruff` and `bonk` ([CREW.md](../CREW.md)), made for each house's guards. What they swing is whatever came to hand, a loaf or a candlestick, by the seed.
- **It is over** when he is bonked, when he is sure of whoever follows him, or when he has reached the end of the stretch.
- **It is only where it can be done** (`place.ts`): on a stretch of 16 m or more with no stairs, on which he is in view for most of the first 7 m, with room for the camera behind whoever begins, and where a patient script (`patience.ts`) does it unheard, in the castle's own stone and furniture.

In a heist it is played only once somebody is caught ([heist/guards.md](../heist/guards.md), *Caught*). `?minigame=bonk&round=1` opens it by itself, with a guard who goes from one place in the castle to another. Its numbers are in `measures.ts`.
