# The heist: the plan and its clock

System 1 of the heist (issue #94): a plan told as one line at a time, each beat with a target time, and one running total of how far ahead or behind it the player is. Ed, 2026-12-27: "each beat has a target time, and you need to complete the whole heist without getting cumulatively too far behind"; "The very simplest minigame is just 'walk to [location]' and maybe 'pick up the [item]'; we can prototype with just that."

It is **off by default**: the cog's **Heist** switch, beside *Prototypes*, or `?heist` in the address turns it on, and the device keeps the switch as it was left. While it is on, the guards keep away, so that only walking and finding are tested.

## What the player sees

- On the road: *"Walk up to the castle. The clock starts at the gate."* for five seconds, and then the words fade, leaving the walk up to the castle (Ed's favourite part). The walk up is not timed.
- At the gate (the first step into any of the castle's rooms) the clock starts, and the first line shows, with *"Beat 1 of 6 · on time"* under it.
- The way is told **in short stages as the player goes**, never a turn, an arrow, a marker, a distance or a map (Ed dislikes minimaps and waypoints): *"Through a corridor with tapestries."* Then, on reaching it, *"Up a stair."* Then *"The chapel: take the candlestick from the altar."* A stage is given where the way forks, and names what tells the player which way to take there: the next room, or the named room a corridor leads to. Where there is only one way on, nothing is said. The target time stays one for the beat.
- **Off the way**, the stages start again from wherever the player is, to the same place, with no word of blame.
- Climbs of several stairs one after another are one stage: *"Up the stairs to the third floor."*
- The crown room is kept for the last beat: no way before it leads through it, and a room that could only be got to the long way round it is left for another. Once taken, the crown is gone from its stand.
- Rooms are called what can be seen in them; corridors too, where they have something to tell them by: *a corridor with tapestries*, *a corridor of portraits*, *a corridor with shields*, *a corridor with the long rug*, *a corridor with paintings*. Floors are counted as in Britain: the ground floor, then the first floor.
- A walk beat is done on stepping into its room. A pick-up beat is done by walking up to the thing, within 1.2 m on its floor; it then shows as *"Carrying: candlestick"*.
- Too far behind in all (30 s), and *"The plan is blown: 30 s behind."*, with each beat's time and *Start again*.
- After the last beat (taking the crown): *"Done, 12 s ahead."*, each beat's time against its target, and *Start again*.

## The plan, as data (`src/heist/`)

| File | What it is |
|---|---|
| `plan.ts` | A **plan**: its seed, its crew (the fox) and its beats. A **beat**: who, where (a room and its floor), the hour, its kind, the thing to pick up if any, the way there on the guards' graph, a target time, the facts it needs and leaves, a slower way for each fact it needs, and its words |
| `beats.ts`, `beats/` | The kinds of beat, each a file and a line in the list: what rooms it fits, its words there, and when it is done. `walk` and `pick up` only |
| `places.ts` | What each room is called, by what can be seen in it, from the castle's own furniture: a kitchen by its big hearth, a chapel by its altar, a library by its tall bookcases, and so on. A name used twice gets its floor; still twice, it is "a" one |
| `route.ts`, `words.ts` | The way from one place to the next on the guards' navigation graph (`src/guards/navigation.ts`), and the whole of it in one sentence, for the timeline page: at most two things named on the way, climbs first, then rooms the castle has only one of |
| `stages.ts`, `following.ts` | Which rooms open onto which; the way in stages, one at each fork; a walker that knows only the stages and what it can see at each junction, and how often it has to guess; and, as the player goes, which stage they are on, or a new way from where they are |
| `makePlan.ts` | A plan for any castle: about six of its rooms, the crown last, each next one of the three nearest to where the last ended, chosen by the seed, so that a heist keeps to part of the castle. A thing to pick up is asked for only where it can be walked up to with nothing in the way |
| `checkPlan.ts` | What is wrong with a plan: a room that does not exist, a way that is broken, a thing not where it says, words that name something not on the way, a fact needed before it is left without a slower way |
| `clock.ts` | The clock: it waits for the gate, and keeps one running total. Beats done count in full; the one being played counts once it is over its target |
| `measures.ts` | Every number: the walking pace targets are worked out at (1.4 m/s), each kind's allowance (12 s to walk, 18 s to pick up), how far behind is blown (30 s), the reach, and how many beats |
| `play.ts`, `hud.ts`, `live.ts`, `heist.css` | On the page: the switch, the plan made once the castle can be walked in (its graph cleared of furniture a few milliseconds a picture, as the guards' is), the clock, things taken by walking up to them, the one line at a time |
| `src/castle/features/heist.ts` | Draws the things to pick up where the plan says, and takes them away once taken. The crown is the castle's own |

**Target times** come from the castle: the length of the way on the graph at the walking pace, plus the beat's allowance. A player who runs has time in hand.

**Facts** are in the data and checked for order, but no beat leaves or needs one yet: that waits for "a castle that remembers" (#94, system 2).

## The timeline page

`heist.html` shows a castle's plan as a timeline, for any seed (`heist.html?seed=12`, and the castle page's recipe in the address): each beat as a bar as long as its target, then each beat's whole sentence, its stages as they are told and how often the walker who knows only those words guesses, its kind, place, hour, target, the length of its way, and anything the check finds wrong. *Play it* opens the castle with the heist on.

## Checks

- `test/heist.test.ts`: floors as a Briton counts them, written out by hand; the stages, in the way's order, short, the last the place; going on a stage, and a new way from a room off it; an instrument that counts how often a walker who knows only the words has to guess (over six castles: 45 guesses in 33 beats and 402 rooms passed, between 4.5 ways on average, against 204 with only the last line), asserting only that the stages make it guess less; the clock by hand-worked numbers; over six castles of different shapes, every plan passes the check, names only what is on its way and never a turn or a distance, is the same for the same seed, and can be carried out within its targets by a walker who moves as the player does and never runs; and the check finds what is wrong with a broken plan. For a written ask: the gate hall and the crown room as musts, ways only between the same one of the crew's stops, a true and a false sign at each; the plan told from the stand-in's answer, a beat in each room given, passing the check, the crown last; in the castle of seed 7, where the shortest way from the gate hall to the portrait gallery passes the crown room, a way round it (seen red with either avoidance taken out); a way given kept to, or said not to be (seen red with the way ignored); a stop that cannot be given dropped and named; and a crew of two each followed from where they start.
- `node test/browser/heist.ts [folder]`: in the built page at the size of a phone held sideways, the plan, the clock from the gate, each line in turn, the result, *Start again*, a blown plan, and the timeline page. `node test/browser/iphone.ts [folder] heist`: the switch, and the words clear of the cog, the stick and the buttons. CI runs neither.

## What a heist asks (issue #94, part A; in design)

Ed, 2026-12-27: "The heist decides the critical route(s), the generator fills in the rest." The plan is to be written first, from the seed, and the castle built round the part of it called the **critical route**. Its data is in `src/heist/ask.ts`, agreed with the coordinator on #105:

- A **stop** is a place the plan goes to, in order: which of the crew goes there (`who`), what it is for (kitchen, chapel, library, a bare way through…), roughly where (the ground floor, low, high, the top; near the gate or the crown), whether the words must be able to name it alone (`isOnly`), the thing to pick up there if any, and its rank. Each of the crew after the first has a **start** stop, where they wait.
- A **way** joins one of the crew's stops to their next: level, up or down, passing at most so many things (rooms, stretches of corridor and stairs alike): 8 on one floor and 13 for each floor climbed, as the floor plan can give them (#106); and for some beats a slower second way.
- A **sign** is asked at each fork of a way, of the dressing: a tapestry, shields, banners, a statue or a painting, with what it shows; a true one, and a false one of the same kind showing something else, for the branches the plan does not take. Signs are things that belong in the room, never markers.
- The crew are at most as many as the castle has paths to its top room: 4 in the demo.
- Every ask is a **must** or a **would like**, and the musts are few: the gate hall and the crown room. The castle answers each (`HeistAnswer`) in two parts: the floor plan for the stops and ways (`PlanAnswer`: the rooms that give each and which floor each height came to, or why it could not), and once the rooms are furnished, for the things and the signs (`FurnishedAnswer`). What it cannot give is dropped, lowest first, and the plan's words change with it.

`src/heist/fromAsk.ts` tries this before the builder that will build a castle round an ask exists:

- `writeAsk(seed, crew)`: an ask from a seed: the gate hall, five rooms of different purposes climbing towards the crown, a thing to pick up in at most two, the crown room, a way between each of the crew's stops and a true and a false sign at each way.
- `answerFromCastle(ask, castle, graph)`: a **stand-in** for that builder: what one of today's castles already gives of an ask. A stop is given a room of its purpose that the words can name alone, on the floor asked for or the nearest; a way, if it is short enough and climbs as asked; a thing, if the room has one of its kind to take; no sign, as the dressing places none yet. The signs will be hung by a castle feature of their own, from the forks the floor plan lists. Today's castles give little of a random ask (for seed 3 with a crew of two, four stops of eight: the gate hall, the court, a library and the crown room), which is the point of building round it.
- `planFromAnswer(ask, answer, castle, graph, level)`: the plan told from the answer alone, without searching the castle for rooms: a beat in each room given, a pick-up only where the thing was given, by the way given, kept strictly to its rooms, and otherwise by the shortest way round the crown room. It gives back the plan, the stops `dropped`, and what else it could not keep (`unkept`: a way given that cannot be walked, a thing that cannot be reached). `checkPlan` follows each of the crew from where they start.

The game still plays `makePlan`'s plan; nothing on the page uses these yet.
