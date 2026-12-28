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

**In a heist** (`src/heist/games/ram.ts`): in a room that Dog's way goes through, at the doorway it goes on by, and never where somebody goes that way in a beat before. In a castle that has a wall for her to break ([WAYS.md](WAYS.md), *The weak wall*), it is there, before any other.

## Dog has been here (`src/heist/dogBreaks.ts`)

**In a heist she can be sent to open a way for another of the crew:** to a doorway that they go through in their next scene and that nobody has gone through before, on the side they come from, through it, and on. It is a scene of her own, just before theirs. *"The dog breaks through a wall, so that our mouse can come through."* And as they come to it: *"The dog has been here."*, with the way they are to go after it. All along her own way there, under its line: *"To break a way open for Mouse"*.

- **How far:** up to 90 m from where she is. In a round after the first, up to 180 m, with her scene beginning on the way, somewhere that has been walked before, no further than 40 m from its end.
- **They come to it soon,** within 40 m of where their own scene begins, once every link is in the plan: where a later link sends them elsewhere first, she is sent to another doorway, up to five of them (`BREAK.tries`), and then somebody else opens a door in place of her.
- **Nobody stands in anybody.** Whoever stood where she is to run waits a step aside meanwhile, and watches (so for every game in a heist). And whoever stops in the next one's way steps beside it.
- **Who opens a door** is chosen in one place (`openerOf` in `src/heist/links.ts`), of all who could: Dog so, Mouse by her own door in it, or somebody who goes through one from its barred side anyway. Whoever has had least to do in that heist does it. Where the heist has a crossing that Dog comes to first, she has sacks to shift there for another ([PUSH.md](PUSH.md)), and breaks a way open only where nobody else can open one. Of heists 1 to 20 Dog does in 6 and Mouse in 8. **Where the heist asks for ways of their own** (`ownWays`), as Goosemere's does, it is Dog's to do first: somebody comes through after her in 7 of the 10 castles of its seeds 1 to 16, within 31 m of where their scene begins.
- It is in the plan's `doors`, as anything else that is kept shut, with the lock `ram`; but it stands there, and is solid, by itself.

## Two fresh players of the two scenes

One on a phone held upright, two castles each, given only pictures (`test/browser/heistPlaytest.ts`). Both got through every time, and both knew at the table, from *"The dog breaks through a wall, so that our mouse can come through"*, that the one scene was for the other. The best of it for both was to stand as Mouse before the hole that they had made as Dog. What went wrong, and what was done:

| What they found | Now |
|---|---|
| The words lay over the spots that they were about | They are at the foot of the picture |
| *Wind up* did nothing while she saw stars: "pressing a dead button" | It says *Dizzy* (*Ouch* when her paws have slipped), and is faint |
| "It gives! Two more": two spots, both thought | *Two more blows* |
| "Only as many as it has" | *Only as many spots as it has* |
| Mouse, who waited there, stood inside Dog | She waits beside her and watches |
| "The dog has been here" stood where a direction should be | The direction follows it |
| A hole for Bat three floors on, never come to: "a broken promise" | They come to it within 40 m |
| Nothing said on the way whom she does it for | It does |

A third, in a heist, saw through it: "let go when the button turns gold". So the button does not light up here; the spots over the doorway and over her do.

## Not yet

- **Nobody before her** may have gone through that doorway, or they would find it shut (`isUsedBefore` in `src/heist/games.ts`): the room that each sets out from counts as well. It did not until a stranger’s Mouse was stopped by a wall in Owlscar 8 that Dog was to break a round later.
- Guards walk their rounds as if it were open, as they do for all that stands for a game; only a wall that was none of the castle’s doorways they never go through.
- In *Only walk* no doorway is shut for it: it would shut a way.
