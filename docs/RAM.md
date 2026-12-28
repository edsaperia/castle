# Dog's ram

A minigame (`src/minigames/ram/`, `?minigame=ram&round=1..5`), and the first stretch of Dog's own way through a castle ([issue #273](https://github.com/edsaperia/castle/issues/273): "dog makes paths with strength"). A doorway is shut to everybody: **walled up** with loose stones, or by a **door that has jammed**. Dog runs at it until it gives, and from then on it is a way for whoever comes after. **Rough:** being tried in heists; nothing about it has been ruled on by Ed.

**The thumb** is that of all Dog's barging games ([BARGE.md](BARGE.md)), with the button alone: held, she is wound up, just as fast as in the rest of them (`src/minigames/windUp.ts`); let go, she runs at it.

## The rules (`ram.ts`)

- It takes 2 to 5 **blows**. Red spots over it show how hard the next has to be, from two to four; gold ones over her show how hard hers is. They turn gold too when hers is just as hard, and red again once it is harder.
- **Just as many** spots, and it gives, with hardly a sound. **Fewer**, and it holds. **More**, and it gives too, but loudly, and she sits and sees stars for two and a half seconds: longer than a knock takes, so that going at it as hard as she can each time is the slow way.
- From round 3 the red spots are not to be seen until she has **knocked**: a tap, which costs nothing and tells how hard. Each blow has to be knocked for anew. In those rounds four spots are right for one blow at most, and never for the last.
- Wound right up, she can't hold it for ever: after about a second her paws slip.
- Each blow leaves its mark. The wall comes down from the top, so that the room beyond is seen over it; the door stands a good deal further ajar. The last blow takes her through.

| Round | Blows | Has to be knocked for | Par |
|---|---|---|---|
| 1 | 2 | no | 9 s |
| 2 | 3 | no | 13 s |
| 3 | 3 | yes | 20 s |
| 4 | 4 | yes | 25 s |
| 5 | 5 | yes | 31 s |

## Where it can be (`place.ts`)

Before a doorway or an arch of 0.95 to 2.8 m, with 3 m of clear floor in from it and a metre beyond. It is seen from behind her, a little to one side, wherever no pillar close by fills the picture. **The door that has jammed is the castle's own**, where it has one there that opens away from her, one leaf or a pair (`src/castle/ownLeaves.ts`): it is shut, and opens to where the castle has it. Where there is none, but room for one, it is a plain door or a wall, by the seed; anywhere else it is a wall. The search for the doorway is the tug's too (`src/minigames/doorway.ts`).

**It stands in the castle** ([BARGE.md](BARGE.md), *It stands in the hall*) from when the heist's plan is made, and stays as she left it, stones and all. The stones are the dungeon's loose wall (`src/castle/looseWall.ts`), and the door is the castle's own kind (`src/props/doors.ts`).

**In a heist** (`src/heist/games/ram.ts`): in a room that Dog's way goes through, at the doorway it goes on by, and never where somebody goes that way in a beat before.

## Not yet

- **Somebody who comes after** is not in the plan yet. `src/heist/dogBreaks.ts` finds the doorway for it: one that another of the crew goes through in a later scene and nobody before, near enough for Dog to be sent there first. Of heists 1 to 20, 7 have one (1, 6, 7, 10, 12, 14 and 20); in the rest she is more than 90 m from any. It has her scene's words too. `links.ts` is to choose between her and the others who can open a door.
- A wall with **no doorway** behind it: a passage of the kind `forced` ([WAYS.md](WAYS.md)). It needs a maker that finds two rooms side by side with a long way round, and a hole in the stone there. The stones, the game and the open way after it are then these.
- **Nobody before her** may have gone through that doorway, or they would find it shut (`isUsedBefore` in `src/heist/games.ts`): the room that each sets out from counts as well. It did not until a stranger’s Mouse was stopped by a wall in Owlscar 8 that Dog was to break a round later.
- The heist does not yet say to whoever comes after that this way is Dog's doing.
- Guards walk their rounds as if it were open, as they do for all that stands for a game.
- In *Only walk* no doorway is shut for it: it would shut a way.
