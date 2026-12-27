# The narrator's voice

A heist's lines are said aloud, for the directions are easier to follow by ear than to read on the run (Ed, 2026-12-27: "Actual spoken instructions would be easier than text"). The words are the same ones the page shows ([HEIST.md](HEIST.md), [TAVERN.md](TAVERN.md)).

*Narrator*, in the cog, has three choices, kept on the device: **voice and words** (at first; the words are smaller), **voice only**, and **words only**. With *voice only* the words are still shown for as long as nothing can be heard. An iPhone lets no sound out before the first tap, and none with its silent switch on.

## When it speaks

`src/narrator/turns.ts`, fed each picture by what `src/heist/spoken.ts` says the line is about:

- **Once for each step.** A step is a room of the way, or a floor passed on a stair. The words on the page follow the player ("ahead on your left", then "just here"); the voice does not say them again.
- **Again** when the player has stood still for 5 seconds, and once more at 14, as the line is by then, with the help it has grown. And at once when they press the words.
- **A wrong turn cuts in** on whatever is being said. Any other new step waits for the end of the phrase, and the rest of the old line is dropped.
- **Over a cut** to another of the crew, only the cut's own line.
- At the table, each line of the briefing as it is shown; a press goes on, and stops it.

The music goes down by 9 decibels under the voice, and the world's sounds by 3.

## How a line is made

Each line is cut at its stops into **phrases** (`phrases.ts`): *just here on your left,* / *the spiral stair,* / *up one floor,* / *to the second floor.* Each phrase is one recording, made once with the voice falling as at a sentence's end or held up as before more, and a line is its phrases with a breath between, longer after a full stop than a comma. A phrase too rare to have a recording of its own is made of others: *the door by the green shield* + *on your left* (`keysFor` in `pack.ts`).

All the recordings are in one file, `src/narrator/recordings.pack` (a list, then the recordings one after another), fetched when a heist begins and kept for playing offline with the rest of the site. Each phrase is opened when it is first said.

Until the file has come (a line waits 3 seconds for it), and for a line with a phrase it does not have, the device's own voice speaks, British if it has one.
