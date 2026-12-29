# Fox's voice

The narrator is Fox, telling his own plan (Ed, 2026-12-27: "Actual spoken instructions would be easier than text", and "Northern friend is the voice of the fox"). One voice carries all the directions, whoever of the crew is played, and the lines of the plan at the table and between scenes. The words are the ones the page shows ([HEIST.md](HEIST.md), [TAVERN.md](TAVERN.md)).

Two switches in the cog, kept on the device and both on at first: *Old fox's voice, in a heist* and *His words, too*. Under a voice the words are smaller. Switched off, they are still shown whenever a line cannot be heard, so the way is never lost with them. An iPhone lets no sound out before the first tap; after it, he is heard in silent mode too.

**He tells the plan, and gives no orders** (Ed, 2026-12-27: "it was in the plan all along"). *We* and *ours*, and each of the crew spoken of and never spoken to: *"This is our floor."*, *"There's a lock. That's what our mouse is for."* The words that teach the hands (the glide's, the drop's) are on the page and not said. New lines are written so too.

**The crew have no names** (Ed, 2026-12-28: "Narrator shouldn't say "mouse", "dog" etc; those aren't their names. Instead "the dog will open the way for us" "our mouse will pick the lock" "our bat friend will leave a rope for old fox""), on the screen as well as aloud. `src/heist/crewNames.ts` is the one place that says how they are spoken of:

- **A line has them marked**, `{dachshund} breaks through a wall, so that {mouse} can come through.`, and `spokenOf(line, turn)` makes of it *"The dog …, so that our mouse …"*, the next turn *"Our dog …, so that the mouse …"*, and one turn in twelve *"Our dog friend …"*. The turn is the plan's seed and the beat, so that no two scenes on end speak of them alike. `everyForm(line)` has every way it can come out, for the recordings.
- **Fox** is *I* and *me* (`doer`, `doneTo`), and now and then *old fox*. After one of them in the same line, *she* or *he*.
- **With *will*:** what is still to come, which is what each does first in what is told of a scene (*"Next, our mouse will nip up to the library."*, [heist/telling.md](heist/telling.md)) and the briefing (`willDo`, `beforehand`). What is going on is told as it goes: *"Meanwhile, the bat…"*, *"The dog has been here."*
- **A label** is *The mouse* or *Old fox* (`labelOf`). A caption is *says the mouse*.
- `test/crewSpokenOf.test.ts` reads every text in `src/` and finds any of those names in it.

**By himself he is *I*** (Ed, 2026-12-29, [#161](https://github.com/edsaperia/castle/issues/161): "it's only fox, so he is just talking to himself. This is ok but check the dialogue makes sense"). While he is the only one in a heist, as at Mousehold till the mouse is out, all that he says and all that is shown is turned as it comes: *"I have the keys."*, *"This is my floor."*, *"…and that’s why I didn’t try that."* It goes by who is in it so far, not by the castle, and it is one place, `src/heist/alone.ts` (`byHimself`; on the page `HeistPlay.tells`). So a line is still written once, as *we*. What he says at the table by himself is written for that ([TAVERN.md](TAVERN.md)), and he does not tell anybody to take their mugs off the plan. `ALONE` in `tools/narrator/always.ts` has it all for the recordings.

## When he speaks

`src/narrator/turns.ts`, fed each picture by what `src/heist/spoken.ts` says the line is about:

- **Once for each step.** A step is a room of the way, or a floor passed on a stair. The words on the page follow the player ("ahead on the left", then "just here"); the voice does not say them again.
- **Briefly to one who walks** (`forTheEar`). A room is crossed in about two seconds and a whole line takes four, so a way out close by is only which and where: *"The door on the left."* One in four or so is joined to the one before, *"And, the door on the left."*, always the same ones (`joined`)
- **The whole line** when the player has stood still for 5 seconds, and once more at 14, as it is by then, with the help it has grown. And at once when they press the words.
- **A new line cuts off the old one**, but for a phrase that ends within half a second; a wrong turn cuts off even that. A direction that comes a second late is dropped, for late or wrong is worse than silent; a line of the table or the plan is given four.
- **A line with a phrase he has not recorded is not said**, and stops the one before. It is shown. No other voice stands in for his. Of a line between scenes he says the whole sentences before that phrase, and the rest is only shown, with time to read it: a direction with a hole in it misleads, and a story does not.
- **The countdown:** *"Thirty seconds."* and *"Ten seconds. We're quick about it."*, as they pass. A direction that a warning cuts off is said again after it, briefly.
- **Sums are for the eye** (`aloud`): the offer is *"We leave now, or we go deeper, for the jewelled book, and the telescope."*, without the seconds.
- **In a minigame** he says one line as it begins (its own first words, or `told` where the page has to teach the hands; past the guards, *"There's a guard in there. And past him, without a sound."*, or no more than the first of it within 8 s of a crash, or where their room is dark, *"It's dark in there. He'll hardly see past his nose."*; the climb over the wall was told of in the air, *"First, I'll scale the wall."*) and then leaves the hands their quiet (a scene with no first words, such as a lever thrown or a key handed over, begins with none), but for the countdown's warnings. Where a guard has led one of them off, that is the task of whoever comes: *"He's got our mouse. So the dog comes up behind him, and bonk."*, once the captive's own cry is over.
- **Over a cut** to another of the crew, only the cut's own line. A line of the plan (`heist-says`) is said at once, and the directions wait until an event with no words.

The music goes down by 9 decibels under the voice, and the world's sounds by 3.

## The crew's own voices

`src/narrator/crew.ts`: each of the crew has a few short lines of their own, whole recordings in their own voice (Ed, 2026-12-27: "Mouse voice is good", "Bat d"; and of Dog's, which was squeaky at first, 2026-12-28: "Gruff, and hardly Irish"). They speak as they sit down at the table, one of them each time; as each is first played in a heist; when they have the thing; when something goes over with a crash; when a guard leads them off, and when they are freed (not when they wriggle loose by themselves); and home again, once Fox has said how it went. Lines that come often have two or three ways, in turn. They are at least 6 seconds apart and give way to a scene's line; the way waits for their end, but for a wrong turn.

A line of the heist that quotes one of them (*"“Psst! In here!” whispers the mouse."*) is theirs to say, and never Fox's.

## How a line is made

Each line is cut at its stops into **phrases** (`phrases.ts`): *the spiral stair on the left,* / *up one floor.* Each phrase is one recording, with the voice held up as before more or falling as at a sentence's end, and a line is its phrases with a breath between, longer after a full stop than a comma. A phrase too rare to have its own recording is made of others: *the door by the green shield* + *on the left* (`keysFor` in `pack.ts`). So is who does something, wherever the crew are spoken of in all three ways, with what they do: *then our mouse* + *will take a key,* (`inTwo` in `tools/narrator/choose.ts`).

They are in four files, each a list and then MP3s one after another: `src/narrator/recordings.pack`, what every heist may need in its first minutes, with the crew’s own lines (some 660 phrases and 44 lines); `later.pack`, what is said in only some castles, or later on (some 740); `seldom.pack` (some 710); and `rare.pack`, what is said least of all, such as things and rooms that few castles have together (some 880). The first is fetched when the castle can be walked in, never before, and each of the others as soon as the one before has come; all are kept for playing offline with the rest of the site. Each is to stay under 6 MB. Which phrase goes where is worked out from the lines of the gathered castles (`filesOf` in `tools/narrator/choose.ts`): the first has what any heist may say at once or many castles say, and the other three share the rest evenly, the likeliest first. Each phrase is opened when it is first said, and the last 60 are kept open.

## Making the recordings

The voice is made by [Qwen3-TTS](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign), whose code and models are under the [Apache 2.0 licence](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base): what it makes may be used in a public game. It was asked for by a written description, so it is nobody's:

> A man of about forty-five with a deep, warm, steady voice. British English with a gentle Yorkshire accent. Plain-spoken, dry humour, reassuring, like a friend in your ear on a dangerous night. Calm, clear and quite close to the microphone.

`tools/narrator/voices/fox.flac` is what came of that, and every phrase is made in the same voice from it. The crew's are made in the same way: `voices.json` has what was asked for each, and what their first recording says. The models (some 9 GB) are never kept here. After a change to the heist's words:

1. `npx vitest run lines --config tools/narrator/vitest.config.ts` writes the lines of the campaign's seven castles, on three seeds each, planned as their page plans them, and of 12 where nothing is asked for (`LINES_COUNT`), told from many places in each room: about 30 s a castle, and `CASTLE=foxhall` does that one alone, so that several can go side by side. The campaign rolls a new castle at every try, so the pieces that any direction is made of are always recorded too (`DIRECTIONS` in `tools/narrator/choose.ts`), and `test:recorded` asks for all that is said in each of the seven on a seed that was not gathered.
2. `npx vitest run choose --config tools/narrator/vitest.config.ts` chooses the phrases, `tools/narrator/phrases.json`, and says how many lines of castles it did not look at would go unsaid. What is said in every castle is in `always.ts`; each minigame's opening line is found in its own files (`intros.ts`), and the last words of each game and of the heist’s own scenes are asked of their own functions (`everyEnding` there, and `endings.ts`).
3. `python tools/narrator/make.py <models> <folder>` records those not in the folder yet, some 8 s each on four cores. It needs `qwen-tts` and `transformers`. Each is listened to by a speech recogniser and made again until its words are right; look in its output for `LOOK`. What is said beside somebody asleep (`whispered.json`) is made into a whisper from his own recording (`hush.py`): the voice's maker, asked for one, gives a low voice instead.
4. `CLIPS=<folder> npx vitest run pack --config tools/narrator/vitest.config.ts` packs them. It needs `ffmpeg`.

`WALK_SEED=12 npx vitest run walk --config tools/narrator/vitest.config.ts` writes what he says over each beat of a castle's heist, and when.

## Checks

- `test/narratorTurns.test.ts`: when he speaks, and the brief lines. `test/narratorVoice.test.ts`: the file, phrases made of others, what cuts off what, the switches.
- `test/narratorRecordings.test.ts`: every phrase chosen for him is there and is a sound. Its tests named `[to be recorded]` are not among `npm test`: `npm run test:recorded` runs them, and on a pull request a check of their own, *to be recorded*, which holds nothing back, for new words come before their recordings. He has recorded all that two castles' heists ask of him, and any way to anything a room can be known by.
- `node test/browser/narrator.ts [folder]`: him in the real castle.
