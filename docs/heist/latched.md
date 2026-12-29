# Doors that are only shut

Part of [the heist](../HEIST.md).

Ed, 2026-12-29 ([#612](https://github.com/edsaperia/castle/issues/612)): "We can also have doors that you need to open as you're walking, with an "open" action, that perhaps you need to do gently to stop it making noise."

A **latched door** is one on the crew's way that is neither barred nor locked. Whoever is played opens it in passing, by *Open* at its handle ([DEEDS.md](../DEEDS.md)).

| What the thumb does | What the door does | What is heard |
|---|---|---|
| Draws it slowly | follows the thumb | nothing |
| Draws it quickly, more than 62% of its way in a second, for more than a slip | follows the thumb | it creaks, as far as 6 m |
| Lets go before one can go through | stays ajar; one looks through the gap | nothing |
| Taps | is shoved open, and out of the way at once | it bangs, as far as 12 m, as a vase does |

- **What a noise costs:** what a crash does (`HEIST.hush`, 3 s), but **only if somebody hears it**: whoever sleeps near by on that floor, or a guard whose scene is still to come. With nobody there, a shove costs nothing and is the right thing. The noise is a `heist-noise` like any other, so sleepers stir and wake by it.
- **How a player can tell:** Fox says so, before the way's own line, which names the door and what is beyond it. *"It’s shut, and nobody’s near to hear. We shove it open."*, *"It’s shut, and somebody’s asleep near it. We draw it open slowly."*, *"It’s shut, with a guard near. We draw it open slowly."* And where somebody would hear, the button's rim is how much quiet is left in the door: it runs out as it is drawn too fast, and it creaks as it is empty.
- **From 55% open** one can go through, and it swings on by itself without a sound.
- **By a key** (E): held, it opens gently; a short press shoves it.
- **Walked at,** it says *"It’s only shut. We open it by the handle."*, as other shut things say what they want ([links.md](links.md), *Pushing at something shut*).
- **The camera** leans over the shoulder at one, as it does before a vase, so that the gap is not behind one's own back.

## Which doors

Two to five in a heist, one to a walk at the most, chosen as the walk's beat comes (`latchedFor`, `src/heist/latched.ts`). In three seeds of each of the seven castles there were 2 to 5, mostly 3.

- **First, one that somebody would hear:** into the room of the guard whom this walk goes past, or else near a guard or somebody asleep.
- **Else, now and then,** one with something to see beyond it (a hall, a chapel, the treasure room), never on two walks running. While there are fewer than two in the heist it need only be a room and no corridor.
- **Always** the castle's own leaves, which open away from whoever comes; where nobody has been before; none of the links' doors, nor a guard's way out of his scene; at least 5 m from where the walk begins and 2 m from where it ends; and nothing stands where the leaf swings.
- None shuts within 4 m of whoever is there as the beat comes.

**The plan knows nothing of them:** ways, times and signs are as they were, so no walk is longer or shorter for one.

## Nobody is shut in or out

- Where the handle is out of the picture for one who faces the door, as behind a pier, *Open* is under the right thumb.
- It opens from both sides, by whoever is played, for as long as it is shut.
- **In a scene** (a minigame, a change, a cut) none is solid, and one swings open by itself before a guard, or whoever is led or carried about, within 1.6 m.
- **Whatever is looked for in the castle** while the heist goes on (minigames placed, vases, who comes to the rescue) is looked for with all of them open (`asOpen`).
- **Blown,** all of them open.
- They stay as they were left until the heist begins again.

## Before a room with a guard

The scene past him waits until the door can be gone through (`isShutBefore`). Ajar, he is seen on his round through the gap before it begins. If he has heard the door within the last 6 s, he is looking that way as it does.

## How it is built

- `src/heist/latched.ts` is which doors, and how a leaf goes, as plain data; `src/heist/play/latched.ts` plays them; `src/heist/latchedWords.ts` is what is said; `src/castle/features/latched.ts` draws them, each leaf on its hinge, until they are wide open: then they are the castle's own again, drawn with the others of their kind.
- **Nothing behind a shut one is drawn** (`Sightlines.shut`, `src/castle/sight.ts`), nor thought of, until it begins to open.
- **Making a castle knows nothing of them.** Choosing one takes some milliseconds, once as a beat comes.
- **For the checks:** `castleChecks.heist.latched`, and `shutNow()`, which shuts this beat's door though they stand by it. `test/latched.test.ts` has the rules and what holds in each castle, and `node test/browser/latchedDoors.ts` plays them with real touches (`- guard`: before a guard’s room).
