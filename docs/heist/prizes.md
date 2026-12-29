# What there is to take

Part of [the heist](../HEIST.md).

**Taking a thing** (`src/heist/inReach.ts`): it is taken by *Take*, beside it ([DEEDS.md](../DEEDS.md)), from any side of what it stands on: within 1.4 m, as the plan has whoever comes for it stand, or up to 1.9 m with no wall between. And it is seen to be taken: they step up, reach for it, and put it away. That is played as a beat ends; and in the kitchen, where Mouse has still to go up with the dinner in the same beat, as she takes it. From then on the dumb waiter, once it is down, waits for her.

**The golden glow** (`src/castle/lootGlow.ts`; Ed, 2026-12-28: "In the game, the loot should have a golden glow around it"). Everything that a heist still has to take has a soft golden halo that breathes, its light on what it stands on, and a glint now and then. **It is outwards from the thing, and never over it** (Ed, the same day: "Keep the glow but have it be outwards from the object so it's not obscured"): it begins at the thing's own outline, as wide and as high as that is from where one stands, is brightest there, and thins out away from it, and towards its foot, where its light on the table is. It is drawn after the room and before the things, and those are solid, so not one pixel of a thing is another with it than without. From across a room it is stronger, and is what one sees first; far off it keeps a least size on the screen; near by it never goes further out than a set share of how far off one is. Every thing gives a little of its own colour (`lootMaterial`), or it would be a black shape before that light. The great prizes' are the largest. Foxhall's crown hangs before a sleeping cousin (`isHung`): near by, its halo is a fifth as strong, or his pale brush behind it would be brighter than the crown is. It is not seen through a wall, nor for a room that is not drawn. As paws lift it, the glow goes with it, and swells and goes out as they put it away. Nothing else has one, and nothing on a table there can be taken for the thing (FURNITURE.md, *No doubles*). It is light only to the player: it is no lamp, and the guards see by none of it. All of them are one draw. `node test/browser/lootGlow.ts` draws the candlestick, the bracelet, the bell and the crown with it and without, near, across a room and from above, and compares each thing's own pixels; CI does not run it.

**What there is to take** (`src/heist/loot.ts`). Ed, 2026-12-28 ([#410](https://github.com/edsaperia/castle/issues/410)): "I think all castles should have different loots. So just one crown in the game. And the loot gets bigger as the game goes on. Ideally all fancy objects, not just coins. Crown is maybe the last, biggest one." So each castle has a few things of its own, and a **great prize** that its heist is about, on the stand in its top room. The weights nothing uses yet.

| Castle | Its things, the least first | Its great prize |
|---|---|---|
| Mousehold | silver thimble, jewelled bracelet, tiny gold teapot | the golden cheese (1 kg) |
| Belfry Crag | moonstone earrings, silver hand bell, reliquary | the jewelled bell (3 kg) |
| Houndsmoor | silver hunting horn, golden salt cellar, collar of rubies | the golden hunting cup (5 kg) |
| Goosemere | swan-necked jug, silver frog, jewelled book, fan of pearl; its set, peacock-blue scent bottles | the golden egg (7 kg) |
| Bearbridge | carved chess king, silver trout, little golden beehive, tollkeeper’s golden scales; its set, amber necklaces | the golden honey pot (20 kg) |
| Owlscar | emerald spectacles, jet owl, hourglass of diamond dust, astrolabe; its set, silver star globes | the orrery (30 kg) |
| Foxhall | portrait of a fox cub, ruby goblet, golden hen, jewel casket; its set, gold candlesticks | the crown (12 kg) |

- **No thing has a number**, seen or unseen (Ed, 2026-12-28: "I don't think the number value of loot should be in the game. It just gives you stars."). Which is the greater, for what is shown or dropped first, is its place in its castle's list (`byGreatness`).
- **Whose loot a castle has** is its recipe's `hoard`: a castle's id, or `mixed`, the usual one, for a castle of free play. That has things from all of them, and by its seed a great prize that is never the crown. The castle itself is the same whichever it is.
- **How it is dealt** (`dealLoot`): the ask is written with a sort of thing for each room, as it always was, and then each becomes one of the castle's own: greater in each round than anything in the round before, and in its round where it is most at home (`rooms`). Where a heist has more rooms with a thing than its castle has things, the rounds with most go without; none is left with nothing. A stop keeps the `sort` its room was asked for, for that is what the castle's furniture answers.
- **The fox cub's portrait** is nothing to anybody else (`isKeepsake`), and is put only in the last round, beside something that is.
- **The great prize goes by its name** wherever it is spoken of: *"We have the golden egg."*, *"The golden hunting cup. That one is for last."* Its room is the *treasure room*, and only Foxhall's the *crown room*. The crown is worn as it is carried off, and the others are not. In the code a great prize is known by `isGreatPrize`, and the castle's by `prizeOf`.
- **Made** in `src/props/lootThings.ts`, each unlike any furniture on the tables where it is most at home (`test/doubles.test.ts`). The orrery's planets go round, each at its own pace.

Each stands at a bare, flat place on top of a piece of furniture, `SPOTS` in the same file: found by letting rays fall on the piece as it is made, as `test/loot.test.ts` does again for every size. The plan's last steps go straight to where the thing is in reach, on whichever side of its table, or round the table if they must (`bends`). Where one can't be reached, the beat is a walk.

## Sets: one prize in several pieces

Ed, 2026-12-28 (#408): *"Okay, [castle], this is the big one. Six solid gold candlesticks spread throughout the sixth floor."* (`src/heist/sets.ts`)
- **Empty scenes first**: a scene with nothing in it (a walk with no thing, friend, link or way in of its own, `isEmptyScene`) gets a piece in its room first, of whatever round, and the floor chosen is the one where those count most.
- **Whose:** each castle's own loot says what its set is of (`setKindOf` in `loot.ts`): Goosemere's scent bottles, Bearbridge's amber necklaces, Owlscar's star globes and Foxhall's gold candlesticks. The first three have none (too small), and a castle that is nobody's has the candlesticks once it is large enough. A piece can stand in any room, so it is of a kind that looks like nothing on any table (`test/doubles.test.ts`). A set's kind is not dealt out as a single thing as well.
- **Where:** in the last round of a castle of size 22 or more (`SET.fromSize`). The rooms are those that the round's ways go through, in the order they are first come to. The floor with most such rooms is taken, and the floor beside it as well if that one has fewer than three. A piece goes in each room, up to six, on a bare place on its furniture (`standingPlaces` in `places.ts`, the same places a thing to take stands on), 0.6 or more from any thing a beat takes. With fewer than three, there is no set.
- **What:** the gold candlestick, *Gold candlestick* among the things (`carry.ts`, `loot.ts`, drawn by `thingShape`): taller than an iron one, with rubies round its knop.
- **In play:** nothing new to learn. Whoever passes within reach of a piece, in any scene, can take it, as any thing is taken, and it is said for a moment how many of how many are had: "Two of five.", "That's all five." (`setTakenWords`).
- **As one is taken** it is read, not said: *One of six amber necklaces*, with six small marks beside it of which one is filled (`setTakenWords`, `.heist-pieces`), and on the offer *We keep the carved chess king and one of six amber necklaces* (`piecesOf` in `rounds.ts`). The words alone, *One of six.*, told nobody anything.
- **What a whole one is for** Fox says once, as the first piece is taken: *One is a gold candlestick. All three is a fortune. Eyes open.* (`setSays`). Without it nobody knows why there are several.
- **At the offer and the end** the pieces are counted among what is still to be had in their round (`furtherIn`, `nextRoundThings`) and among what is had, and a list counts several of a kind: "the jewelled book and three gold candlesticks". What is left is what is still to be had less what is held, a piece for a piece (`notHeld`).
- **As data:** `set` on the plan: its kind, round, and each piece's place, turn, room and floor. `HeistPlay.things` gives every thing to take and whether it has been.
- **For the briefing** (the taverns' builder): `setWords` counts it and says where: "Six gold candlesticks, all over the sixth floor."

## The bell that does not ring

Belfry Crag's last scene (`src/heist/bellHook.ts`, `src/castle/bellHook.ts`). To walk up to it and have it was a flat end after the keys and the clock (#553), so it hangs in the middle of the top room, from a crooked hook on an arm from the bar that a bat of the house sleeps on, his face to whoever comes. It is lifted by [the steady paw](../minigames/paw.md), as Foxhall's crown is, by the paw of whoever has that beat: each clink is a small *ting*, he stirs as it comes free, and it never rings. The keys can be Fox's earlier in the same heist, so that the one teaches the other.

- He is one more of the house besides those in the bedchambers, and the only one in the light: the top room has a dozen windows, and no curtains (`isInLight`, `inTheDark`).
- The hook is one round easier than the crown's (`HOOK_ROUNDS`, `src/castle/crown.ts`).
- By itself: `?castle=belfry-crag&minigame=paw`.

## Out with it

Having it is not the end: whoever has the bell walks out with it, and it must not ring (`src/heist/jingle.ts`, `carryOut.ts`). There is no minigame in it and no meter. The stick and *Crouch* are enough, and what one hears tells one.

- **What it does:** nothing at a creep; at a walk it tinkles now and then, the first time within a second, which is how one learns of it; at a run, at a sharp turn and at a landing it rings. Only what the player does counts: not a turn that the walk makes of itself round an open door, and not running on the spot against a chair.
- **Who hears it:** anybody of the house who sleeps near, by the light sleepers' own rule. It is a noise like any other (`heist-noise`), a tinkle heard from 2.5 m and a ring from 9 m; he stirs, and then he wakes, which costs what it costs elsewhere. Not through a wall or a floor, any more than footsteps. As he stirs there is a moment, a little over a second, in which nothing more counts, to stop in, while whoever runs on wakes him before they are at the door. The bat over the bell wakes in a light room, and sees right across it (`SLEEPER.seesInLight`), so that running out costs what it should. Once he has decided that it was a dream he is off again in two seconds (`settles`).
- **The countdown** is never less for it than it was as they had the thing (`isGoingOn`, `beginScene`).
- **For whoever has the sound off,** a thin gold ring spreads over the floor from each, about as far as it is heard.
- **The way:** along the way out that the castle has for them, 16 m at least, and on by the next one asleep if there is one within 34 m. It is a beat of the kind `out`, put on the plan once the bell is theirs; where a castle has no such way, the heist ends as it did. It is done at the end of the way, well in the room and not in its doorway, and Fox says then whether it rang (`outWords`). The bell is in their paws until the last picture.
- **Foxhall's crown is the same,** on Fox's head, from behind his cousin. He slept through anything while it hung there, and sleeps lightly once it is gone (`Gaoler.lightens`). Any great prize that hangs over somebody asleep can have it (`doesJingle`).
