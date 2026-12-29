# The heist

A plan told a line at a time, played as four animals by turns against one countdown. `?heist` in the address, or the cog's **Heist** switch, turns it on where it is not on already, and the device keeps the switch. The code is `src/heist/`. The music follows it: [MUSIC.md](MUSIC.md), *In the castle*.

Each part has a document of its own:

- [heist/told.md](heist/told.md): what the player is told, and the signs that it goes by.
- [heist/telling.md](heist/telling.md): what Fox tells of each scene before it is played.
- [heist/scenes.md](heist/scenes.md): between the turns of the crew: the change on the plan, the cuts, getting away, and when it goes wrong.
- [heist/links.md](heist/links.md): what one of the crew makes so for another: doors, keys, dark rooms, windows, the lift; and pushing at something shut.
- [heist/latched.md](heist/latched.md): doors that are only shut, opened in passing, gently or with a shove.
- [heist/guards.md](heist/guards.md): the guards with a story (on the landing, at his dinner, with the draught in his cup, by the fountain), and being caught.
- [heist/jail.md](heist/jail.md): springing a friend.
- [heist/rounds.md](heist/rounds.md): the offer to leave or go deeper, blown, the countdown, and whoever has nodded off.
- [heist/prizes.md](heist/prizes.md): what there is to take in each castle, its golden glow, sets, and the prizes that jingle.
- [heist/games.md](heist/games.md): how minigames are placed, the opening climb and Bat's way in. The games themselves: [MINIGAMES.md](MINIGAMES.md).
- [heist/castle.md](heist/castle.md): the heist first, then a castle built round it.
- [heist/short-walks.md](heist/short-walks.md): little plain walking.
- [heist/at-home.md](heist/at-home.md): why a castle is mostly empty.
- The campaign of seven castles is [CAMPAIGN.md](CAMPAIGN.md).

## The plan, as data (`src/heist/`)

| File | What it is |
|---|---|
| `plan.ts` | A **plan**: its seed, its crew, its beats, where each of the crew starts and their ways out. A **beat**: who, in which round, where (a room and its floor), the hour, its kind, the thing to pick up if any, the way there on the guards' graph, a target time, the facts it needs and leaves, a slower way for each fact it needs, and its words |
| `beats.ts`, `beats/` | The kinds of beat, each a file and a line in the list: what rooms it fits, its words there, and when it is done. `walk`, `pick up`, and `out` for leaving |
| `places.ts` | What each room is called, by what can be seen in it, from the castle's own furniture: a kitchen by its big hearth, a chapel by its altar, a library by its tall bookcases, and so on. A name used twice gets its floor; still twice, it is "a" one |
| `route.ts`, `words.ts` | The way from one place to the next on the guards' navigation graph (`src/guards/navigation.ts`), and the whole of it in one sentence, for the timeline page: at most two things named on the way, climbs first, then rooms the castle has only one of |
| `goingOn.ts` | Going on from where they stand: the first beat after an offer, and the way by a minigame still to come |
| `freshWay.ts` | Another way than the shortest, for a scene that would go back through rooms that have been walked |
| `dozing.ts` | Where a guard has nodded off, by a long walk or in an old room |
| `emptyWalks.ts` | The stretches of a walk that a guard has nodded off by |
| `cutShort.ts` | Scenes that begin further on: not back the way another came |
| `offering.ts` | The switch: the offer answered by a press, or by walking |
| `lightSleeper.ts` | The gaoler who can be woken: what he hears, and whom he sees |
| `blown.ts` | The moment the plan is blown: the word, the bell and the scramble that ends by itself |
| `slips.ts` | What did not go by the plan, and the way that was walked in each scene |
| `rounds.ts` | The heist in rounds: where the offer is made, its words, the beats of leaving and the words at the end |
| `cuts.ts`, `cutView.ts` | Which transition a cut between the crew is, by the moment; and drawing it over the castle's picture, from a copy of the last one |
| `guide.ts` | The line for where the player is, as they go: the way in rooms (each with the floor it is entered and left on and the door it is left by), each room's ways out, which way out and on which side as the player faces, stairs, going wrong, hesitating; and the lines a player who follows them is given along a whole way, for the timeline page and the checks. `stages.ts` has only the rooms a way goes through |
| `signs.ts` | The signs at the forks: where each hangs, and its colour |
| `ask.ts`, `writeAsk.ts`, `fromAnswer.ts` | What a heist asks of a castle, and the plan told from what it gave: see [castle.md](heist/castle.md) |
| `beatMaker.ts` | One beat, by a way that is found for it: its end, its words and its target |
| `makePlan.ts` | A plan for a castle that was not built round one: about six of its rooms, the crown last, each next one of the three nearest to where the last ended, chosen by the seed, so that a heist keeps to part of the castle. A thing to pick up is asked for only where it can be walked up to with nothing in the way |
| `checkPlan.ts` | What is wrong with a plan: a room that does not exist, a way that is broken, a thing not where it says, words that name something not on the way, a fact needed before it is left without a slower way |
| `lockedUp.ts`, `jail.ts` | Whoever is caught and not freed: in which cell, who springs them, and the beat that is put in the plan for it / how a cell is opened, by whoever comes. **Whatever in a plan tells of a beat by its number** (links, their doors, keys and dark rooms, shared places) is moved on in `withBackup`, and what is kept of it as it is played in `lockUp` (`play/caught.ts`): whoever adds another such number adds it there |
| `capture.ts` | What becomes of whoever is caught: where they are led, who comes for them, and what the countdown is given for it |
| `clock.ts`, `countdown.ts` | The clock: it waits for the fox to set out, and keeps each beat's time, for the results. The countdown: the time in hand, each scene's time added as it starts, and the plan blown at zero |
| `measures.ts` | Every number: the walking pace targets are worked out at (1.4 m/s), each kind's allowance (12 s to walk, 18 s to pick up, 6 s to find the way out), the time in hand to begin with (30 s), the reach, how many beats, the rounds,  |
| `play.ts`, `play/`, `hud.ts`, `live.ts`, `heist.css` | On the page: `play.ts` keeps the order that things go in, in each picture; `play/` has a file for each part of it, which holds what it needs to and is given the rest (`play/now.ts` is what they all share); then the words on the screen, and what the castle draws |
| `spoken.ts` | What Fox says of it aloud: which step a line is about, and the brief line for one who walks ([NARRATOR.md](NARRATOR.md)) |
| `src/castle/features/heist.ts` | Draws the things to pick up where the plan says, and takes them away once taken. The crown is the castle's own |

**Target times** come from the castle: the length of the way on the graph at the walking pace, plus the beat's allowance. A player who runs has time in hand.

**Facts** are what the links leave and need ([links.md](heist/links.md)); their order is checked.

## The timeline page

`heist.html` shows a castle's plan as a timeline, for any seed (`heist.html?seed=12`, and the castle page's recipe and sky in the address: by night unless it says `time=noon`, for by day the guards see further, and the scenes past them are other ones), with the minigames that this device has seen the least of, as the castle page has them: each beat as a bar as long as its target, then each beat's whole sentence, its lines as a player who follows them is given them room by room, and how often a walker who knows only those words would have to guess, its kind, place, hour, target, the length of its way, and anything the check finds wrong. *Play it* opens the castle with the heist on.
