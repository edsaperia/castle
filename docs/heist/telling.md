# The telling

Part of [the heist](../HEIST.md).

Ed, 2026-12-29, on [#94](https://github.com/edsaperia/castle/issues/94) and [#614](https://github.com/edsaperia/castle/issues/614): "Definitely fox should explain what happens in the next scene on the map before it happens." "I think the biggest change will be players knowing what's coming up before they play it; make sure this is right." So Fox tells each scene before it is played. It is `src/heist/telling/`, plain data with no drawing.

| File | What it is |
|---|---|
| `telling.ts` | A **telling**: a few short phrases, each with what is shown on the plan as it is said (a pawn, a line along a beat's way, a page of a floor, a token, a ring). `tellingOf` works one out from the plan, the room names and the graph |
| `games.ts` | Each minigame's own words: what is in the way, and what they do about it |
| `words.ts` | The words that recur: who, up and down, to where, what for |
| `live.ts` | It as a heist is played: what has been told, and what is told as they walk |
| `every.ts` | Every piece that can be said, for the recordings |

- **In this order,** as far as a scene has them: who, and to where; what is in the way; what they do about it; and what it is for, above all where it lets somebody else do something later. *"Then on down to the kitchen. She shoots out the lantern. She takes the tiny gold teapot. She pulls the lever by the spit, and goes up with the guard’s dinner, so that I can slip by behind him."*
- **How it is said:** of what is to come, with *will* as somebody sets off and in the present after that. *I* for Fox, *our mouse* and *the dog* by turns, then *she* and *he*. A puzzle is told as what they do, never as what the thumbs do. No names, no numbers, and nothing about time.
- **A room is called without its floor:** that the way goes up or down is said, and the page shows which floor. A room with no name of its own is told of by its floor.
- **All of it comes true.** It is worked out as it is told, from the plan as it stands (an offer taken, somebody caught, a piece taken by the way). What one was to make so for another is told of only if it is so: where the pot was left as it stood, the guard is a guard like any other.
- **How long:** 28 words of a scene are about nine seconds. With more, what has a shorter way is told by that (`short`): where a thing lies goes first, then two sentences become one. What is met is never left out. Where a walk in two parts still has more than 36, what is met in its second part is told as they come to that (`later`).
- **One scene that opens the next before our eyes** (`opensTheNext`): a window, as Bat comes in at it, and the vault of Foxhall, whose door takes all four. Nothing is told between, it is a straight cut, and the telling before covers both.
- **When:** over the plan at every change to another of the crew, phrase by phrase, each as long as it takes to say or to read, and the plan stays until the last. A press goes on to the next phrase. Where the same one goes on it comes over the plan too, if there is more to tell than where to and what for (`wantsThePlan`), and else as they walk. So is Fox's first scene, as he stands at the window with the clock waiting.
- **What is shown** has a place in the castle, and a token one `id` for as long as it lies there, *set up* in one telling and *used* in another. The plan does not draw it yet.

**To read whole heists,** as a player hears them: `OUT=<folder> CASTLE=foxhall npx vitest run --config tools/telling/vitest.config.ts`.

**Tests:** `test/telling.test.ts` has the rules, and asks every minigame in the list for words of its own: a new one gets a line in `games.ts`. `test/helpers/toldTrue.ts` holds every phrase against the plan, and looks for each thing that is met among the words, in the 22 heists of `test/plannedHeists1.test.ts` and `2`, as they go well and with everything that was to be made so left undone. `node test/browser/telling.ts <folder> <castle> <seed>` plays the changes and takes a picture of each phrase.
