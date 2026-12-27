# The heist: the plan and its clock

System 1 of the heist (issue #94): a plan told as one line at a time, each beat with a target time, and one running total of how far ahead or behind it the player is. Ed, 2026-12-27: "each beat has a target time, and you need to complete the whole heist without getting cumulatively too far behind"; "The very simplest minigame is just 'walk to [location]' and maybe 'pick up the [item]'; we can prototype with just that."

It is **off by default**: the cog's **Heist** switch, beside *Prototypes*, or `?heist` in the address turns it on, and the device keeps the switch as it was left. While it is on, the guards keep away, so that only walking and finding are tested.

## What the player sees

- On the road: *"Walk up to the castle. The clock starts at the gate."* for five seconds, and then the words fade, leaving the walk up to the castle (Ed's favourite part). The walk up is not timed.
- At the gate (the first step into any of the castle's rooms) the clock starts, and the first line shows, with *"Beat 1 of 6: to the great hall · on time"* under it: where the beat is going, and how the plan stands.
- The way is told **as a friend in your ear would tell it**, who can see where you are (Ed's first play, 2026-12-27: "I don't know even when I'm on the right track"; the brief is on #94). One line for the room the player is in, saying which way out and into what, as they face: *"The door on your left, into a corridor with tapestries."* When other ways out of the same kind are on the same side, it is told apart by the room beyond, then by something to see beside it (*"the door by a suit of armour"*), then by how near (*"the farther arch straight ahead"*, *"the second door on your left"*); ways out of other kinds are never counted. *"Turn round: the door behind you"*; one right beside the player is *"Just here on your left: the door"*. Round a corner, or past bars that can be seen through, the line follows the way there rather than pointing as the crow flies: *"Go right to the end, then left: the door, into a study."* The turn is held, once told, until it is reached. Not far off straight ahead, a side is *"ahead on your left"*; two alike side by side are *"the left-hand stair"* and *"the right-hand stair"*; a nearer opening of another kind is passed: *"the door straight ahead, past the arch"*. Left and right are as the player came in, or, once they stand still or turn about, as they face now. Every room gets a line.
- **Right:** each step done is ticked above the next line for a moment, struck through in green, saying where the player went (*"✓ Into a corridor with paintings."*); a beat's place reached is said bigger: *"✓ The kitchen"*.
- **Wrong**, at once and plainly, in red: *"Not that way. Back through the door you came in by, into the guard room."* Off the way, the way is found again from where the player is; if that is not back the way they came, the new way is simply told.
- **Stairs:** before one, how far it goes: *"The spiral stair on your right: up two floors, to the third floor."* On it, the line stays until the player stands at the landing of the right floor, by height: *"Up a spiral stair: two floors, to the third floor."*, *"Keep going: one more, to the third floor."*, *"Nearly there: off at the next landing, on the third floor."*, then *"Off here, on the third floor. The door on your left, into a corridor."* Gone past it: *"Too far: back down one floor, to the third floor."*; the other way: *"Wrong way: up this stair, not down."*
- **Hesitating:** standing still for four seconds, or in a room come back to, the line says what to look for beyond the way out (*"Look for the altar."*); for ten, the room after that as well.
- Still never an arrow, a marker, a distance or a map (Ed dislikes minimaps and waypoints). Left and right were once kept out too: that was our reading of his dislike, not his ruling.
- **Sounds** (for #103): `heist-cue` on the window, its detail `right` (a step done), `wrong` (a wrong turn or too far on a stair) or `arrived` (a beat's place reached).
- The crown room is kept for the last beat: no way before it leads through it, and a room that could only be got to the long way round it is left for another. Once taken, the crown is gone from its stand.
- Rooms are called what can be seen in them; corridors too, where they have something to tell them by: *a corridor with tapestries*, *a corridor of portraits*, *a corridor with shields*, *a corridor with the long rug*, *a corridor with paintings*. Floors are counted as in Britain: the ground floor, then the first floor.
- A walk beat is done on stepping into its room. A pick-up beat is done by walking up to the thing, within 1.2 m on its floor; it then shows as *"Carrying: candlestick"*.
- Too far behind in all (30 s), and *"The plan is blown: 30 s behind."*, with each beat's time and *Start again*.
- After the last beat (taking the crown): *"Done, 12 s ahead."*, each beat's time against its target, and *Start again*.

The music follows it: [MUSIC.md](MUSIC.md), *In the castle*.

## The plan, as data (`src/heist/`)

| File | What it is |
|---|---|
| `plan.ts` | A **plan**: its seed, its crew (the fox) and its beats. A **beat**: who, where (a room and its floor), the hour, its kind, the thing to pick up if any, the way there on the guards' graph, a target time, the facts it needs and leaves, a slower way for each fact it needs, and its words |
| `beats.ts`, `beats/` | The kinds of beat, each a file and a line in the list: what rooms it fits, its words there, and when it is done. `walk` and `pick up` only |
| `places.ts` | What each room is called, by what can be seen in it, from the castle's own furniture: a kitchen by its big hearth, a chapel by its altar, a library by its tall bookcases, and so on. A name used twice gets its floor; still twice, it is "a" one |
| `route.ts`, `words.ts` | The way from one place to the next on the guards' navigation graph (`src/guards/navigation.ts`), and the whole of it in one sentence, for the timeline page: at most two things named on the way, climbs first, then rooms the castle has only one of |
| `guide.ts` | The line for where the player is, as they go: the way in rooms (each with the floor it is entered and left on and the door it is left by), each room's ways out, which way out and on which side as the player faces, stairs, going wrong, hesitating; and the lines a player who follows them is given along a whole way, for the timeline page and the checks. `stages.ts` has only the rooms a way goes through |
| `makePlan.ts` | A plan for any castle: about six of its rooms, the crown last, each next one of the three nearest to where the last ended, chosen by the seed, so that a heist keeps to part of the castle. A thing to pick up is asked for only where it can be walked up to with nothing in the way |
| `checkPlan.ts` | What is wrong with a plan: a room that does not exist, a way that is broken, a thing not where it says, words that name something not on the way, a fact needed before it is left without a slower way |
| `clock.ts` | The clock: it waits for the gate, and keeps one running total. Beats done count in full; the one being played counts once it is over its target |
| `measures.ts` | Every number: the walking pace targets are worked out at (1.4 m/s), each kind's allowance (12 s to walk, 18 s to pick up), how far behind is blown (30 s), the reach, and how many beats |
| `play.ts`, `hud.ts`, `live.ts`, `heist.css` | On the page: the switch, the plan made once the castle can be walked in (its graph cleared of furniture a few milliseconds a picture, as the guards' is), the clock, things taken by walking up to them, the one line at a time |
| `src/castle/features/heist.ts` | Draws the things to pick up where the plan says, and takes them away once taken. The crown is the castle's own |

**Target times** come from the castle: the length of the way on the graph at the walking pace, plus the beat's allowance. A player who runs has time in hand.

**Facts** are in the data and checked for order, but no beat leaves or needs one yet: that waits for "a castle that remembers" (#94, system 2).

## The timeline page

`heist.html` shows a castle's plan as a timeline, for any seed (`heist.html?seed=12`, and the castle page's recipe in the address): each beat as a bar as long as its target, then each beat's whole sentence, its lines as a player who follows them is given them room by room, and how often a walker who knows only those words would have to guess, its kind, place, hour, target, the length of its way, and anything the check finds wrong. *Play it* opens the castle with the heist on.

## Checks

- `test/heist.test.ts`: floors as a Briton counts them, written out by hand; the stages, in the way's order, short, the last the place; going on a stage, and a new way from a room off it; an instrument that counts how often a walker who knows only the words has to guess (over six castles: 45 guesses in 33 beats and 402 rooms passed, between 4.5 ways on average, against 204 with only the last line), asserting only that the stages make it guess less; the clock by hand-worked numbers; over six castles of different shapes, every plan passes the check, names only what is on its way and never a turn or a distance, is the same for the same seed, and can be carried out within its targets by a walker who moves as the player does and never runs; and the check finds what is wrong with a broken plan.
- `node test/browser/heist.ts [folder]`: in the built page at the size of a phone held sideways, the plan, the clock from the gate, each line in turn, the result, *Start again*, a blown plan, and the timeline page. `node test/browser/iphone.ts [folder] heist`: the switch, and the words clear of the cog, the stick and the buttons. CI runs neither.

## Playtests

Ed found the first directions impossible to follow, so they were tried by fresh eyes: agents who were given only what a player has, the picture on a phone's screen held sideways and the words on it, and played by turning and walking a command at a time (`node test/browser/playtest.ts`, which holds the castle still between commands so that thinking costs no time on the clock). Each had 160 commands, from just inside the gate, in the demo's castles of seeds 1 to 10, before and after this change. The results are on PR #110.

