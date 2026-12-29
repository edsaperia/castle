# The telling

Part of [the heist](../HEIST.md).

Ed, 2026-12-29, on [#94](https://github.com/edsaperia/castle/issues/94) and [#614](https://github.com/edsaperia/castle/issues/614): "Definitely fox should explain what happens in the next scene on the map before it happens." "I think the biggest change will be players knowing what's coming up before they play it; make sure this is right." So Fox tells each scene before it is played. It is `src/heist/telling/`, plain data with no drawing.

| File | What it is |
|---|---|
| `telling.ts` | A **telling**: a few short phrases, each with what is shown on the plan as it is said (a pawn, a line along a beat's way, a page of a floor, a token, a ring). `tellingOf` works one out from the plan, the room names and the graph |
| `games.ts` | Each minigame's own words: what is in the way, and what they do about it |
| `words.ts` | The words that recur: who, up and down, to where, what for |
| `strokes.ts` | A way as a hand draws it: level strokes and dotted stairs from the side, and a few strokes with no knot on a page |
| `board.ts` | What lies on the plan, and for each phrase its strokes, its page, its tokens and its ring |
| `live.ts` | It as a heist is played: what has been told, and what is told as they walk |
| `every.ts` | Every piece that can be said, for the recordings |

- **In this order,** as far as a scene has them: who, and to where; what is in the way; what they do about it; and what it is for, above all where it lets somebody else do something later. *"Then on down to the kitchen. She shoots out the lantern. She takes the tiny gold teapot. She pulls the lever by the spit, and goes up with the guard’s dinner, so that I can slip by behind him."*
- **How it is said:** of what is to come, with *will* as somebody sets off and in the present after that. *I* for Fox, *our mouse* and *the dog* by turns, then *she* and *he*. A puzzle is told as what they do, never as what the thumbs do. No names, no numbers, and nothing about time.
- **By which rooms** (Ed, 2026-12-29: "It's nice to hear what rooms you're going through before you get to them 'through the kitchen' 'past a bedroom' etc"): after where to, the two of the way that one will know most surely, in their order, by the names that the directions use. The castle's only library comes before one of four guard rooms; a stair, a corridor, and a room with no name are none. With much to tell, it is one, and a lantern that is only shot out goes before it does; none, where even that is too much. No room without a name is told of, but the page has what will be seen in it first, *a room with a couch*.
- **The crossbow is Fox's,** whoever's scene it is, and he says so: *"I turn up with my crossbow, and shoot out the lantern."* A stranger who had been told that Mouse shoots was suddenly the fox.
- **A key that is brought on** is told of there and back: *"I take a key in there. And back up with it, to our mouse, for a locked door."* The hints of the way go by its room first too (`keyFirst` in `play/said.ts`).
- **No words twice in a heist** for how a thing comes off a sleeper's hook (`QUIETLY`); and the great prize is led up to in one of three ways, by the seed (`LAST_OF_ALL`).
- **A room is called without its floor:** that the way goes up or down is said, and the page shows which floor. A room with no name of its own is told of by its floor.
- **All of it comes true.** It is worked out as it is told, from the plan as it stands (an offer taken, somebody caught, a piece taken by the way). What one was to make so for another is told of only if it is so: where the pot was left as it stood, the guard is a guard like any other.
- **How long:** 28 words of a scene are about nine seconds. With more, what has a shorter way is told by that (`short`): where a thing lies goes first, then two sentences become one. What is met is never left out. Where a walk in two parts still has more than 36, what is met in its second part is told as they come to that (`later`).
- **One scene that opens the next before our eyes** (`opensTheNext`): a window, as Bat comes in at it, and the vault of Foxhall, whose door takes all four. Nothing is told between, it is a straight cut, and the telling before covers both.
- **When:** over the plan at every change to another of the crew, phrase by phrase, each as long as it takes to say or to read, and the plan stays until the last. A press goes on to the next phrase. Where the same one goes on it comes over the plan too, if there is more to tell than where to and what for (`wantsThePlan`), and else as they walk. So does the first scene of all, as Fox comes in at the window, with the clock waiting; where the address leaves the tavern out, he hears it as he walks.
- **What is shown** has a place in the castle, and a token one `id` for as long as it lies there, *set up* in one telling and *used* in another.

## How it is drawn

On today's table, in place of the plan as it was (`scenes/planView.ts`, laid out in `scenes/paper.ts`, the tokens in `scenes/tokens.ts`; the castle's part of it is `src/castle/pages.ts`).

- **The side view** is the castle's own outline from its front, a line for each floor, up to three times as steep as it is, so that a floor has room for a pawn. The pawns stand where they are, and whoever is behind bars is seen there; what there is to take is a coin, the great prize a larger one with a crown. The scenes done in this round are there faintly, each with its tick. It has all of the sheet where there is no page.
- **The page** is slid in as a floor is told of: its walls, the room they are going to lit, with what is large in it and the shield by its door in its own colour, and the floor and the room by name over it. It shows no less than 48 m of the castle, so that the room is known by what is about it. Of what comes in by the air the first page is the castle from over its roofs.
- **The line** is drawn as he speaks: from the side with where to, a dotted line for a stair, and on the page as the rooms are named, each written where it is. Two on another floor are written on the side view.
- **Who it is** is written by their pawn on the page as they are first spoken of, for *I* is nobody yet to whoever sees it for the first time.
- **The tokens** are put down with their phrase, on both: red for whoever is in the way, dark for the rest. One that was set up in an earlier scene lies there from then on, and shines when it is used. They keep clear of the pawns and of each other.
- **Setting out,** the plan is there too, though Fox goes first: as he is in at the window that we saw him climb to, before the clock runs.
- **Where one comes down into the castle** is by that page: its lines are then the real castle's walls.
- **It costs a phone** no more than the plan before it did: the same three pictures and one canvas.

**For somebody who has never seen it** to be told a scene and then play it: `test/browser/strangers.ts` with `&scene=3` begins as the plan's third is told.

**To read whole heists,** as a player hears them: `OUT=<folder> CASTLE=foxhall npx vitest run --config tools/telling/vitest.config.ts`.

**Tests:** `test/telling.test.ts` has the rules, and asks every minigame in the list for words of its own: a new one gets a line in `games.ts`. `test/helpers/toldTrue.ts` holds every phrase against the plan, and looks for each thing that is met among the words, in the 22 heists of `test/plannedHeists1.test.ts` and `2`, as they go well and with everything that was to be made so left undone. `test/helpers/boardTrue.ts` holds what is drawn against the plan and the castle in the same heists (no knots, few strokes, nothing used that never lay there, nothing off its page), and `test/tellingBoard.test.ts` has its rules. `node test/browser/telling.ts <folder> <castle> <seed>` plays the changes and takes a picture of each phrase.
