# Short walks

Part of [the heist](../HEIST.md).

With the recipe's `shortWalks` (`&shortwalks=1`; every castle of the campaign but Foxhall has it), a heist is to have little plain walking between the things that happen in it.

- **The story** (`writeAsk.ts`), with a great kitchen: no more stops than a round has to have, and always the same: the hall, the jail; the kitchen, and through the hall again, where a guard is waiting for his dinner by then, to the crown.
- **The castle** (`shortWalks.ts`): the best of so many seeds as `shortWalks` says (12 in Mousehold, and 1, its own, in the larger ones, where one takes up to 1.5 s to plan), by its longest walk, what is walked twice, and whether it has a way out from under the jail. `onFoot.ts` works that out from the floor plan alone.
- **Something in the middle** (`between.ts`): each scene has a minigame, as near the middle of its way as there is a place for one, and not one in each round wherever it falls. A game has a place in a room by chance of where it looks, so a walk of 50 m or more that has got none has its rooms looked over up to five times more. A walk of 36 m or more is two beats where a room about in its middle can be told by something in it.
- **What the castle is for comes first** (`isItsOwn`, `games/game.ts`): Goosemere's fountain, Houndsmoor's wheel and Bearbridge's long shot, and then the scenes past the guards, before anything is put in the middle of a walk.
- **Whoever is let out does first what only they can** (`placeFirstOfFreed`, `between.ts`), in a castle with guards to creep past: one of their own minigames, on the first of their scenes that has a place for one, before those guards or anything else is placed. Where the castle had no room for the scene that was to be theirs, the first that it did have is (`isLeftOut`, `fromAnswer.ts`).
- **Whoever is next begins on their feet,** though the one before them crept.
- **A round has as many of the minigames on trial as it has scenes,** and not one, as elsewhere; but none twice in a heist, unless a link has Dog break a way as well as her own.
- **A scene that came to nothing is left out** (`withoutEmpty`, `leftOut.ts`): a walk to a room with nothing to take, no link and, once they are all placed, no minigame. Whoever's it was goes straight on to their next. The first half of a walk in two is one walk again with the second. Only while nobody has set out, and never the first scene of a round. It stays where whoever is next would go on by a shorter way without it, and miss their own minigame.
- **Halfway is no stop** (`Beat.isHalfway`): the first part of a walk in two is told as what the whole of it is for, nothing is said on coming there, and the two are one line of how it went (`stopsOf`, `plan.ts`).
- **No link makes a scene a longer walk than 150 m** (`links.ts`).
- **They keep together** (`fromAnswer.ts`): whoever is next goes on from where the last one is, where that is nearer than where they were themselves; but not if their own way goes by a ledge, inside the walls, or to or through a place that the castle was asked for, such as the lift, a crossing or the fountain: whoever began there would have no way in to it.
- **The way out** after a round, once somebody has been sprung, can be the secret passage, for everybody: *under the wall*.

**The walks are not cut shorter, nor measured for dullness** (Ed, 2026-12-29: "This is where real players differ from virtual Ones; walking is fun. You are told what to do and you execute it and it's not so easy because there's time pressure and it's a lot to take in in a location you've never been to before."). A way that has gone by nothing that can fall for 40 m has something put by it all the same ([CLATTER.md](../CLATTER.md), *Where they stand*).

**What can't be had by the castle alone:** two storeys and the width of a castle this small are some 60 m, by whatever stairs. More doors or stairs take little off that.

**No scene of nothing** (`fuller.ts`, #425): a walk is done as one steps into its room, so a short one to a room with nothing for them in it is over in seconds. So once the links and the lift are in, a walk of under 45 m with no thing, friend, minigame or way in of its own takes what its room has on its table, if no other scene takes one of that kind: *“we take the swan-necked jug from the work table.”* Its links stay as they are, and whoever comes to stand elsewhere in the room goes on from there. Never the great prize, which the heist ends with. **And a scene still as short as that has a minigame of its own** (`isShortScene`, `placeRough` in `games.ts`), whatever its round has had, if one of the rough ones fits it that the heist does not have yet; not with the great prize.
