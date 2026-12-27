# The heist: the plan and its clock

System 1 of the heist (issue #94): a plan told as one line at a time, each beat with a target time, and one running total of how far ahead or behind it the player is. Ed, 2026-12-27: "each beat has a target time, and you need to complete the whole heist without getting cumulatively too far behind"; "The very simplest minigame is just 'walk to [location]' and maybe 'pick up the [item]'; we can prototype with just that."

It is **off by default**: the cog's **Heist** switch, beside *Prototypes*, or `?heist` in the address turns it on, and the device keeps the switch as it was left. While it is on, the guards keep away, so that only walking and finding are tested.

## What the player sees

- It opens at the tavern's table, where how hard it is can be chosen, and begins high on the castle's outside wall, below the open window that the fox comes in by ([TAVERN.md](TAVERN.md)). `?tavern=no` in the address goes straight to the room behind that window, as follows.
- The player starts as the fox, in the room behind the open window, with the first line and *"8 beats · The clock starts as you set out"* under it. A step or two on, the clock starts, and the line under it says *"The fox · Beat 1 of 8: to the stables · on time"*.
- At each next beat the player is the next of the crew, where that one is.
- The way is told **as a friend in your ear would tell it**, who can see where you are (Ed's first play, 2026-12-27: "I don't know even when I'm on the right track"; the brief is on #94). One line for the room the player is in, saying which way out and into what, as they face: *"The door on your left, into a corridor with tapestries."* When other ways out of the same kind are on the same side, it is told apart by the room beyond, then by something to see beside it (*"the door by a suit of armour"*), then by how near (*"the farther arch straight ahead"*, *"the second door on your left"*); ways out of other kinds are never counted. *"Turn round: the door behind you"*; one right beside the player is *"Just here on your left: the door"*. Round a corner, or past bars that can be seen through, the line follows the way there rather than pointing as the crow flies: *"Turn right and go to the end, then left: the door, into a study."*, or, with a corner more before the door is in sight, *"then left and round the next corner: the door"* The turn is held, once told, until it is reached. Not far off straight ahead, a side is *"ahead on your left"*. Two alike side by side are *"the left-hand stair"* and *"the right-hand stair"*, only while both are in the picture, and by where the player stands, so that turning never swaps them; one that cannot be seen is not counted, and only of two not both in the picture is one the nearer. A room with no name of its own is told by something to see in it that is in sight from its door, and that the rooms beyond the other ways out have not, if there is one: *"into a room with a globe"*, *"into a corridor with a torch"*, *"into a dark corridor"*. Then a nearer opening of another kind is passed: *"the door straight ahead, past the arch"*. Left and right are as the player came in, or, once they stand still or turn about, as they face now. Every room gets a line.
- **Signs:** where the side and the room beyond can't plainly tell the way out from the rest (it would take a count, a "nearer" or a bend), a small shield of one plain colour hangs by it, and the line names it: *"The door by the green shield on your left, into a room."* The wrong ways out have shields too, where there is a clear place, in other colours, so that nothing about a shield says it is right. See *The signs*.
- **Right:** each step done is ticked above the next line for a moment, struck through in green, saying where the player went (*"✓ Into a corridor with paintings."*); a beat's place reached is said bigger: *"✓ The kitchen"*.
- **Wrong**, at once and plainly, in red: *"Not that way. Back through the door you came in by, into the guard room."* Off the way, the way is found again from where the player is; if that is not back the way they came, the new way is simply told.
- **Stairs:** before one, how far it goes: *"The spiral stair on your right: up two floors, to the third floor."* On it, the line stays until the player stands at the landing of the right floor, by height: *"Up a spiral stair: two floors, to the third floor. The steps begin on your right, and wind up to the left."*, on the steps *"Keep going up, round to the left: two floors, to the third floor."*, then *"Keep going: one more, to the third floor."*, *"Nearly there: off at the next landing, on the third floor, by the door on your right as you come to it."*, then *"Off here, on the third floor. The door on your left, into a corridor."* Gone past it: *"Too far: back down one floor, to the third floor."*; the other way: *"Wrong way: up this stair, not down."*
- **Hesitating:** standing still for four seconds, or in a room come back to, the line says what to look for beyond the way out (*"Look for the altar."*); for ten, the room after that as well.
- Still never an arrow, a marker, a distance or a map (Ed dislikes minimaps and waypoints). Left and right were once kept out too: that was our reading of his dislike, not his ruling.
- **Sounds**: `heist-cue` on the window, its detail `right` (a step done), `wrong` (a wrong turn or too far on a stair) or `arrived` (a beat's place reached). The castle page plays the music's *stage done* and *wrong way* for the first two ([MUSIC.md](MUSIC.md)); a beat's end the music hears for itself.
- The crown room is kept for the last beat: no way before it leads through it, and a room that could only be got to the long way round it is left for another. Once taken, the crown is gone from its stand.
- Rooms are called what can be seen in them; corridors too, where they have something to tell them by: *a corridor with tapestries*, *a corridor of portraits*, *a corridor with shields*, *a corridor with the long rug*, *a corridor with paintings*. Floors are counted as in Britain: the ground floor, then the first floor.
- A walk beat is done on stepping into its room. A pick-up beat is done by walking up to the thing, within 1.4 m on its floor; it then shows as *"Carrying: reliquary"*.
- **The countdown** (`countdown.ts`; Ed, 2026-12-27: "There should be a countdown clock during gameplay where the heist is blown if it reaches zero and extra time is added when each scene starts"). One clock counts down, always on the screen while it runs, at the top beside the cog, clear of the thumbs, the words and a minigame's own words. It warns at half a minute left (it pulses, amber) and at ten seconds (larger, red, beating each second), by look and by sound: the music's cues *half a minute* and *ten seconds*. It begins with the time in hand that *How hard* sets (60 s easy, 30 s usual, 20 s hard). Each **scene**, a stretch played as one of the crew in one round, adds its own as it starts, flying in beside the clock (*"+2:15"*) with the music's cue *time added*, and what is left over is kept. A scene's time is its beats' targets times 1.75. The targets are the walk at walking pace and an allowance for each kind of beat, and the playtests matched them only because the castle was held still while the testers thought. Ten of those playtests (#110), with each turn counted at 1.5 s, took 1.45 times their targets for the beats done, at the median, and 1.73 at 3 s a turn; with 1.75 none of their 31 walks would have been blown, and 9 of 10 got through their first round. Rounds give less, as their allowances do, and *How hard* scales it as it scales the targets. It runs only while the player plays: not in a cut, at the offer, in the briefing or on the road, and it does run in a minigame inside a scene, whose noises alone are taken off it afterwards. What the opening climb took over its par comes off it as the clock starts. At 0:00 the plan is blown, and the scramble out begins (*Rounds*, below); leaving already, the leaving becomes the scramble. It takes the place of seconds ahead and behind: in the words, the results (*"Done, with 1:12 to spare."*), home, the cuts (a straight cut with less than 20 s left) and the music, whose levels follow the time left (`left` on `HeistToHear`, as much as at the start being *On plan*). The music hears each addition as `heist-countdown` on the window, its detail `{ added, left }`.
- After the last beat (taking the crown): *"Done, with 1:12 to spare."*, each beat's time against its target, and *Start again*.

The music follows it: [MUSIC.md](MUSIC.md), *In the castle*.

## Scenes: from one of the crew to the next

Ed, 2026-12-27, on #94, after playing it: "Transitions between characters are too fast; they should be a bit more cinematic, and they give the player a chance to breathe and reorient." "If I'm controlling a player to pick up a [jewelled] book, I should see them pick it up as the scene ends." "The scene cuts could go via the blueprint, which is kind of a progress bar?" "The final scene with a shot of each character should be each of them escaping." A **scene** is a stretch played as one of the crew. When it is done and the next is somebody else's, there is a **change**, in `src/heist/scenes/`. No clock runs and the controls are let go; a press, or any key, skips to the end of it.

| Part | Seconds | What is seen |
|---|---|---|
| **closing shot** | 3.1, or 2.1 with nothing to take | The camera comes round from the shoulder to the face. They step up to the thing and take it by their own movement (`take`, then `put away`), or by both paws reached out to it where it stands too low or too high for that. The crown goes on the head. With nothing to take, they look about them and wave the next one on |
| the plan | 3.4 | The plan on the tavern's table by candlelight, aslant. The paw of whoever has just played draws their way in with a pencil of its own colour, its pawn sliding along behind, and what was taken is ringed and ticked; up the side is every scene there is, with a line between the rounds and the crown on top. Then the next one's paw taps by its pawn, which hops. The way still to go is never shown |
| down, and the castle | 1.6 | It tips to straight above, and goes down into the drawing, whose lines are then the real castle's |
| **opening shot** | 2.2 | A wide shot of the room with whoever is next in it (the mouse from high up, the bat from below), then in behind their shoulder, facing the way to go, to just where the page's own camera is |

- **How long** (`timeline.ts`): 10.3 s with a thing taken; each change after it is 5% shorter, for by the sixth they know how it goes, down to 7.4 s, which is also what one takes with less than 20 s left on the countdown. An offer and the end are never shortened. For a device set to less motion there is no way down, and the shots stand still.
- **The pawns and the paws** are cut from the crew's own model files and rendered beforehand (`art/tavern/pieces.py`): four carved busts (and a guard's, plain, under a steel helmet, a key and a coil of string), each with a ring in its colour and what it is known by painted in the same (the fox's coat, the mouse's hood, the bat's mask, the dachshund's cap), and four arms with a pencil. They are pictures laid on the table's camera (`table.ts`), which also turns the two pictures of the table under it, so that nothing slides on the sheet.
- **The lines are in pencil** (`sketch.ts`): each wall one stroke, with a little wobble, more and less pressure, and corners that overrun. All of it comes from where the line is, so it is the same in every picture and does not shimmer.
- **The words** (`words.ts`, `goals.ts`): one line for what is ours now, then the **goal** of the next scene, one short sentence made from its beat: a joining word, a name (*Mouse*, *Bat*, *Dog*) and what they do, *"Then Mouse pockets the astrolabe."* The one who tells it is Fox, who says *I*: *"Next, I lift the jewelled book."* *First* is only the climb's. *Meanwhile* is said only where the plan has two begin at the same hour, which none do yet, and *Last of all* only of the crown. In the air before the climb it is *"First, I scale the wall."* Each line is sent to the window as `heist-says`, its detail `{ words, to, hold(seconds) }`: a narrator who speaks it calls `hold` with how long it takes, and the plan stays that long; with `words` empty, what was said is gone from the picture. `everyGoal` and `everyLastLine` give every line there can be, for whoever records them.
- **Links: what one has made so for another** (`links.ts`). A beat says it as data, `links: { words, for, kind, beat, at }[]` (`plan.ts`), and the plan shows it at the first change after, for 1.7 s more, between the tick and the next one's paw. Its `words` are said in place of *"The book is ours."*
  - `key`: a brass key, pushed over by its owner's pencil to the pawn it is `for`. It lies there until `beat`, the scene that needs it, is done.
  - `rope`: a string let down from the window at `at`, out over the wall, with the last of its coil at the foot.
  - `door`: a leaf standing open, with the arc it has swung, along the wall it is in.
  - `dark`: the room shaded over in pencil.
  - A pawn that stands before what is told goes faint meanwhile, and a rope on the castle's left keeps clear of the column of scenes.
  - The last three stay on the plan for good. The heists do not write any links yet; until then this is only seen with a plan made up for it.
- **Who comes and goes.** After a beat with `friend: { who, cell, by }`, the friend's pawn is set down on the plan for the first time, and ringed by whoever sprung them: *"Mouse is with us."* Whoever is led off (`caught` in `progressOf`: who, from where, and to which cell) is fetched by a **guard's pawn**, and stands in the cell behind bars drawn in pencil, for 2.6 s more. Nothing in the game leads anybody off yet.
- **The offer** between rounds is made on the plan: the paw draws the way out whole, and only the beginning of the way further in, over 5.5 s (7 s after a link or a friend has been told, whose words come first), both in the one pencil and over the pawns, of which the others go faint. *Leave* and *Go deeper* are put where the sheet has room (`offerLabels.ts`): beside the castle if they can be, over no pawn, apart from each other, each with a short line to the end of its way. The time is said in minutes, to the half under five and in seconds under one, and never more than there is. The player still answers by walking. If the next round is somebody else's, the plan comes again without the closing shot, which has been seen.
- **The cameras** (`shots.ts`) are on a straight line from whoever is looked at, no further out than it is clear, so they never go through stone. Where a room is too tight to go round in, the closing shot is there at once.
- **A small light on the face** (`keyLight.ts`), in shots only.
- **What it costs a phone.** Three pictures, made beforehand ([TAVERN.md](TAVERN.md)), of 292 kB to fetch, and a canvas of lines, not the tavern's room again. By reckoning they are 20 MB unpacked, and the lines 5 MB on a phone 844 by 390 at two pixels to a point; the room is 65 MB. The cart and the hole in the ground are 1,000 triangles each at most, made the first time they are seen.

- **The bat's first scene** begins with its flight in ([MINIGAMES.md](MINIGAMES.md)), so the change stops over the castle, and a cut takes it from there into the sky.

### Getting away

At the end of a heist each of the crew is seen to get away, in their own way, with the best of what they carry (`escapes.ts`, found in the castle as it is while the heist is played, 2 ms in a picture):

- **The fox** down the outside wall it climbed in by, a drop, and off. In a castle with no wall for the opening climb it has no shot.
- **The mouse** up to its eyes in a chest on a cart, which goes down the road from the gate by itself.
- **The bat** from the highest roof with open air before it, over the camera and away, by `fly` and `glide`.
- **The dachshund** up the steps of the castle's own secret passage and out at its mouth, with what it has held before it; in a castle with none, or whose passage has fallen in, up out of the ground outside the walls (`out of the hole`), what it has thrown out before it.

After the crown, all four, whoever wears it last. Leaving early or blown, each as they have walked out, with a cut straight to the next who is still inside; then those who were at their way out already. Blown, all of it is quicker. Then the plan as far as they got, which stays until the tavern's table is under it. A press goes on to the next shot. Whoever has no shot in a castle is left out.

### The cuts themselves

Ed, 2026-12-27: "Make all three, we can have variety based on scene / character". They are now the ways into the plan and out of it, from one escape to the next, and from the wall, whose change to the first scene, where that is not the fox's, is by the plan as any other (*"That is the wall."*).

- **Which transition** (`cuts.ts`), by what the moment is: an **iris** the first time each of the crew is met, closing on the last face and opening on the next, with their name in the dark between; a **straight cut** with less than 20 s left on the countdown; otherwise a **wipe**, the next picture pushing the last one off from the side the next of the crew sets off to. When two fit, the leaning of whoever is cut to settles it (the mouse the iris, the bat the straight cut, the fox and the dachshund the wipe), and failing that the first meeting. The same moment always gives the same cut.
- **How long:** a wipe 0.8 s, an iris 1.4 s, a straight cut 0.3 s (the last picture held for a drum's beat), within the change's own time.
- **Never in the middle of anything:** only at the end of a beat, and only once the player stands (not in the air, on a rope or on a wall).
- **To compare them:** `?cut=wipe`, `?cut=iris` or `?cut=straight`, or the cog's *Cuts* (by the moment, or always one), and *Try a cut*, which plays one at once without changing who is played.
- **Sounds** (for #103): `heist-cut` on the window, its detail `{ kind, from, to, phase }`, the phase `start`, `switch` (the moment the picture changes: the drum's beat for a straight cut) or `end`.
- **On a phone** (`cutView.ts`): the last picture is copied to a canvas over the castle's, once, in the very picture it is drawn in (`CastleView.redrawNext` makes sure that one is drawn; a copy taken later can come back empty on an iPhone). The transition is that copy moved, or a round hole in the dark, in plain CSS: no second drawing of the castle. It sits beside the castle's canvas, so a page drawn sideways turns it too.

## The plan's parts, linked

Ed, 2026-12-27: "The plan feels a bit disjoint and unclear how each of their parts connect." Six links were put to him on #94, and he said "Yes!" to all six. Each link is something one of the crew makes so in their scene that another's later scene really needs. It is seen in the castle, and said in Ed's form: "Meanwhile, Dog unbars the cellar door, so that Mouse can get out." Links 1 to 3 are built: a door unbarred, a key, the lamps out. Link 4 (the rope) comes after #157, then 5 and 6. Bat's courier minigame, Mouse's lock (#174) and Dog's push (#166) will each take the place of a walk where they fit.

`withLinks` puts in links 1 and 2 as soon as the plan is told; link 3 (`withDarkLink`) comes once its shots are placed. Each link puts in beats only where the plan has none that does it already, and moves on whatever names a beat by its place.

**Link 1, a door unbarred** (`links.ts`, the `linkDoors` feature, and the castle's `shut` ways, `src/castle/shutWays.ts`):
- **The door.** A doorway on a later beat's way, shut and barred from the side that beat goes into. While shut it is in the castle's `shut` set, so its level stops everybody at it; it is taken out of the set the moment it is wholly open.
- **The opener.** One of the others opens it by walking up to it on its barred side, within 1.2 m. The bar is lifted off, the door swings open over 0.8 s, and it stays open. From the other side it cannot be opened, so the one who needs it really needs the opener.
- **Two ways to make it:**
  - Where one of the crew already goes through that door from its barred side before the other needs it, that beat opens it, and nothing is added.
  - Otherwise the nearest of the others gets a scene of their own, a beat of the new kind `unbar`, just before the beat that needs the door. They are sent from where their last beat left them, or where they came in, by a way that doesn't itself go through the door, and no further than 45 grid units (90 m). Their next beat, and their ways out, go on from the door. The beat's target is the walk and 10 s, less in later rounds, as for any beat.
- **Only a door nobody has gone through before** is used, so nobody is stopped by it before it is opened.
- **Getting out early,** blown or at an offer, the crew unbar any door still shut, so nobody is kept in.
- **As data:** on the opener's beat, `links: [{ words, for, kind: 'door', beat, at }]` (`PlanLink`, for the plan on the table), and `leaves` a fact that the needing beat `needs`, with 30 s slower without it. On the plan, `doors` gives where each door is and which beats open and need it. `HeistPlay.doors` gives each door and how far open it is.
- **Words:**
  - On the plan, and said after the opener's scene, as one of the crew says it (Fox is "I"): "I unbar a door, so that Dog can come through." or "Mouse unbars a door, so that I can come through."
  - The goal of an `unbar` scene says the same in the change's form.
  - Near the door, on the screen: "Unbar the door."
  - `everyLinkLine()` gives every line `links.ts` can say, for the narrator (#171).

In the four castles of the tests, there is a door to link in all four: one where two of the crew go through one door from its two sides, and three where somebody is sent.

**Link 2, the key** (`links.ts`, the `key` and `pass` beats, the `linkDoors` feature):
- **The door.** A doorway on a later beat's way, nobody through it before, which no other link uses: the door into the room that beat goes to, if it can. It is locked, and solid until it is opened. A beat that no other link is for is chosen first, so that each link has a scene of its own.
- **The key** hangs on a nail on a small dark board, at hand height (1.2 m), on the wall beside the door of a guard room or a kitchen, inside: on the first stretch to either side that nothing stands in front of (no furniture, nothing hung, no door's leaf laid back against the wall, and if it can be no low window: `clearOf` in `places.ts`), or else on the nearest bare wall of the room, no further than 4 grid units from the door. Whoever is sent for it walks to the place of the room nearest it. A doorway with nowhere clear is not used. It is bright brass, to be seen.
- **Who has it, in turn** (`LinkKey.hands`): the first takes it from its nail; each after gets it from the one before, as the two meet; the last opens the door with it. A thing can so pass through any number of the crew.
  - **The first:** a beat of another that already goes into a guard room or a kitchen takes it there, by the door it goes in by. Otherwise the nearest of the others is sent, no further than 45 grid units, by that door, in a beat of the new kind `key`.
  - **Through Bat,** wherever Bat is one of the crew and neither the first nor the last (Ed, 2026-12-27: "Bat drops things ... to deliver items between characters e.g. keys"). Bat's beat, of the new kind `pass`, walks to where the first was left, takes it from them, and walks on to where the last stands. The walk stands in for Bat's flight and drop until Bat's courier minigame.
  - **Without Bat,** whoever took it brings it, in the same beat if they were sent for it.
  - Whoever these beats leave somewhere new walks on from there, as after an unbar beat.
- **In play:** the key is taken within 1 grid unit of its nail, and handed on within 1 of the other's figure, in the scene it comes to them. Each beat it comes to somebody in is done only once it has (`Beat.hand`). The door opens for the last of them, from either side, within 0.6 of it, in their own scene: the lock turned, then the door swings open.
- **As data:** on the plan, `keys` with each key's nail, room, hands and door (in `doors`, with `lock: 'key'`); the beat that brings it to the last `leaves` a fact that the beat needing the door `needs`, 30 s slower without it, for forcing the lock. `HeistPlay.keys` gives how many hands each key has reached.
- **Words:** "Mouse takes a key, so that Dog can open a door." on the beat that takes it, and "Bat brings Dog the key." on Bat's ("I bring Dog the key.", "Bat brings me the key."). The goals of the new beats say the same in the change's form. Within 4 grid units of the nail, on its floor, "Take the key."; within 4 of whoever it goes to, with it, "Give Dog the key." ("Give me the key." to Fox); within 4 of the door, with it, "Unlock the door." Each is said in place of the way's line.

In the four castles of the tests, there is a key in all four: in two it goes through Bat, from Fox and from Mouse; in the other two Bat needs it.

**Link 3, the lamps out** (`withDarkLink` in `links.ts`, `games.ts`, the `lamps` feature):
- **The room.** A shot in a room with lamps that a bolt can put out, that a later beat of another of the crew goes through or into. `games.ts` puts each round's shot, where it can, in such a room first, at any of its rounds of difficulty, before any other room.
- **In play:** once the beat with the shot is done, the room's lamps are out, and stay out until *Start again*: their flames gone, and their light (`CastleLight.putOut`). A fire, which no bolt puts out, still burns. The other crosses it dark.
- **As data:** `darks` on the plan, with the room, the beat with the shot and the beat that crosses it; the fact `dark <room>`, 20 s slower without it, for creeping. `HeistPlay.dark` gives the rooms dark so far.
- **Words:** "Bat shoots out the lamps, so that Mouse can cross unseen." ("I shoot out the lamps, so that Bat can cross unseen.")
- It belongs with the guards' scene (#158): once guards are put there, the dark is what lets the next one past them unseen.

In the four castles of the tests, two have the lamps out: the gate hall in one, a room with a torch and a candelabrum in another. The other two have no shot in a lit room that another crosses later.

## Rounds: leave or go deeper

Ed, 2026-12-27, on #94: "It's the whole heist. Encounters get faster and harder. Leave early with smaller loot or keep going for bigger loot but more risk." The plan is three rounds, each deeper in the castle and with less time for each beat (`ROUNDS` in `measures.ts`); the crown is the last round's prize. First build: walking and picking up only.

- **The offer** (`rounds.ts`, played by `play.ts`), after each round but the last, for the crew as a whole, made by the one being played, and taken by walking (`offerTaken`): by the first room on one way and not on the other; or, where all of one way is the beginning of the other, by going up to the way out itself, or by stopping at the place further in. The clock waits. It is the biggest choice in the game, so it is shown larger than a line, at the top in the middle, clear of the cog and of the thumbs on a phone held sideways: *Leave now, or go deeper?*, then side by side what leaving keeps (*The silver ewer, worth 10*) and what going deeper is for (*The reliquary, worth 35 more*), the time in hand, and the way to each. When both ways begin through the same door, it is said once: *"Just here on your left: the door, into a room. Then: out by the gate; or deeper, to the chapel."* No markers on the doors. The first room that is on one way and not the other takes it; a way out that the way deeper goes on through (out by a window the way deeper passes) is taken by going up to the way out itself, within 2 m. There is no offer while a minigame plays: the offer comes only once a round's last beat is done, and a minigame is played within its beat.
- **Leaving** is a last short round: a beat of the new kind `out` for each of the crew who has left their way out, the one being played first, then the rest in the plan's order. Each goes from where they stand to their way out after that round (the gate, or the way they came in); one still standing at it is simply gone. The target is the walk and 6 s to find it. As each is out they are seen to get away (*Getting away*).
- **Blown** is not the end but the same way out, as a scramble: the beat it was blown on is over as long as it took, the line starts *"Blown!"*, and the clock cannot blow again.
- **The end** says what was got away with and what was left: *"Out after round 1 of 3, away with the silver ewer, worth 10. Left further in: the reliquary and the crown."*, *"Blown in round 1, but away with nothing. …"* or *"We have the crown. Away with … and the crown, worth 245."*. What each thing is worth is `LOOT` in `loot.ts` (the crown 200). *Start again* starts the whole plan again.
- **Home** (`src/tavern/`): leaving, the scramble and the crown all end at the table, which shows what came of it, what was carried out with each thing's worth and the worth of it all, and what each of the crew did (*"Fox took the silver ewer, went ahead to one place, and got out by the gate."*). After a scramble with something carried out they are glad, not sorry: with rounds a blown plan need not mean an empty table. Before home each of them is seen to get away.
- **The end, as data** (`endOf` in `rounds.ts`, `HeistPlay.end`), for the escapes the scenes draw: which end it was (`crown`, `left early` or `blown`), and for each of the crew `{ who, by, room, carrying }`: their way out after the last round played, the room they got out from, and what they themselves carried out.
- **The minigames** keep to their rounds: the opening climb is before round 1, before the clock starts; a shot is placed in a room of its own round's beats; and a way out has none.

## The plan, as data (`src/heist/`)

| File | What it is |
|---|---|
| `plan.ts` | A **plan**: its seed, its crew, its beats, where each of the crew starts and their ways out. A **beat**: who, in which round, where (a room and its floor), the hour, its kind, the thing to pick up if any, the way there on the guards' graph, a target time, the facts it needs and leaves, a slower way for each fact it needs, and its words |
| `beats.ts`, `beats/` | The kinds of beat, each a file and a line in the list: what rooms it fits, its words there, and when it is done. `walk`, `pick up`, and `out` for leaving |
| `places.ts` | What each room is called, by what can be seen in it, from the castle's own furniture: a kitchen by its big hearth, a chapel by its altar, a library by its tall bookcases, and so on. A name used twice gets its floor; still twice, it is "a" one |
| `route.ts`, `words.ts` | The way from one place to the next on the guards' navigation graph (`src/guards/navigation.ts`), and the whole of it in one sentence, for the timeline page: at most two things named on the way, climbs first, then rooms the castle has only one of |
| `rounds.ts` | The heist in rounds: where the offer is made, its words, the beats of leaving and the words at the end |
| `cuts.ts`, `cutView.ts` | Which transition a cut between the crew is, by the moment; and drawing it over the castle's picture, from a copy of the last one |
| `guide.ts` | The line for where the player is, as they go: the way in rooms (each with the floor it is entered and left on and the door it is left by), each room's ways out, which way out and on which side as the player faces, stairs, going wrong, hesitating; and the lines a player who follows them is given along a whole way, for the timeline page and the checks. `stages.ts` has only the rooms a way goes through |
| `signs.ts` | The signs at the forks: where each hangs, and its colour |
| `ask.ts`, `writeAsk.ts`, `fromAnswer.ts` | What a heist asks of a castle, and the plan told from what it gave: see *The heist first, then its castle* |
| `beatMaker.ts` | One beat, by a way that is found for it: its end, its words and its target |
| `makePlan.ts` | A plan for a castle that was not built round one: about six of its rooms, the crown last, each next one of the three nearest to where the last ended, chosen by the seed, so that a heist keeps to part of the castle. A thing to pick up is asked for only where it can be walked up to with nothing in the way |
| `checkPlan.ts` | What is wrong with a plan: a room that does not exist, a way that is broken, a thing not where it says, words that name something not on the way, a fact needed before it is left without a slower way |
| `clock.ts`, `countdown.ts` | The clock: it waits for the fox to set out, and keeps each beat's time, for the results. The countdown: the time in hand, each scene's time added as it starts, and the plan blown at zero |
| `measures.ts` | Every number: the walking pace targets are worked out at (1.4 m/s), each kind's allowance (12 s to walk, 18 s to pick up, 6 s to find the way out), the time in hand to begin with (30 s), the reach, how many beats, the rounds,  |
| `play.ts`, `hud.ts`, `live.ts`, `heist.css` | On the page: the switch, the plan made once the castle can be walked in (its graph cleared of furniture a few milliseconds a picture, as the guards' is), the clock, things taken by walking up to them, the one line at a time |
| `spoken.ts` | What Fox says of it aloud: which step a line is about, and the brief line for one who walks ([NARRATOR.md](NARRATOR.md)) |
| `src/castle/features/heist.ts` | Draws the things to pick up where the plan says, and takes them away once taken. The crown is the castle's own |

**Target times** come from the castle: the length of the way on the graph at the walking pace, plus the beat's allowance. A player who runs has time in hand.

**Facts** are in the data and checked for order, but no beat leaves or needs one yet: that waits for "a castle that remembers" (#94, system 2).

## Minigames

At most one beat in each round has a shot ([MINIGAMES.md](MINIGAMES.md)) on its way: `games.ts` takes a finished plan and gives it back with them, each in a room that the beat goes through or ends in and that has a place for one. It is a part of the beat (`beat.game`) and not a kind of beat, for halls and courts are walked through, and most rooms walked *to* are too small. The heist's rounds ask for the minigame's rounds 2, 3 and 4, and for easier ones where the rooms are too small.

- **It begins as the player comes into the room,** and the heist's words go away. The clock stands, and then goes on by what the shot took, and 3 s more for each bolt gone wide (`HEIST.hush`). The beat's target has the shot's own time added.
- **Then the same beat goes on,** from where the shot was taken. However badly it goes, the heist does. One who gets there without coming through the room has no shot.
- **They are placed while the player walks,** a few milliseconds in each picture, for the search takes up to two seconds in all on a computer. A beat already begun is left as it is.

Of 16 castles, as the page rolls them, 15 have at least one, and most have two.

**The scenes past the guards** (`watches.ts`, [MINIGAMES.md](MINIGAMES.md)) come after the shots: at most one in each round, and no more in all than the recipe's `watches` (0 to 3; 3 if it is left out), the later rounds before the earlier, never in the first beat, nor in one with a shot or the bat's flight, and only in a room that the beat goes through and that a way past has been found for. Which of the crew has it is as it falls out: all four can. `beat.game.watch` is the whole scene as it was found. It begins as the player comes within 2 m of its start, a little before the room, where the guards can be watched from; or as they come into the room close by it. Whoever comes in by some other way has no scene, for its beginning would snatch them across the room. The clock goes on by what it took, being caught included, and the beat's target has the time it is meant to take instead of that part of the walk. Of 48 castles (seeds 100 to 147), 35 have at least one, 63 in all.

**The opening climb** (`openingClimb.ts`): the flight from the tavern ([TAVERN.md](TAVERN.md)) closes in on the fox part of the way up a tall wall, and the climb, at the minigame's round 1, takes it in at an open window ([MINIGAMES.md](MINIGAMES.md), *The climb*). `startsOf` has the fox start behind that window. In a castle with none, or whose window cannot be climbed to, it is a climb over the battlements: the one whose top is the shortest walk from the fox's first beat, or the first that adds less than 20 m to it. The fox's start is then moved to its top, and the plan's way and times go from there. A castle with neither keeps the plain climb of `src/tavern/foothold.ts`.

- **The clock starts as the fox is in,** and each noise on the way up has cost 3 s already.
- **If the first beat is somebody else's,** the change to them is by the plan once the fox is in (*Scenes*).

**The bat's flight in** (`batFlight.ts`): the bat's first scene begins in the sky, with the glide ([MINIGAMES.md](MINIGAMES.md)), at the round of the heist that it is in (`Beat.comesIn`).

- **The cut goes to the sky.** The glide is held still, as it will begin, until the cut is over. Then the beat's clock goes on by what the flight took, and 3 s for each time it was noticed; the beat's target has the flight's own time added.
- **Its window:** the one by the room that the ask starts the bat in often looks on to a court too narrow to fly in. So the plan's way goes from another window, the one whose walk to the bat's first beat is nearest in length to the planned one; never the crown room's or the first beat's own.
- **Too far to walk:** in 3 castles of 16 none is within 80 m of that length. Then the bat flies in at the best there is, and the picture cuts from the window to where the ask had it.
- **It is looked for after the opening climb and before the plan is told,** 9 ms in each picture, while the crew talk at the table. All of 16 castles tried have one. It took 0.1 to 1.8 s in all on a computer.

## The signs

`signs.ts` hangs them once the beats' ways are known, for the forks those ways pass; `Plan.signs` holds them, `marksOf` gives them to the guide, and the lines are told again. The shield itself is `src/props/signShield.ts`.

- The colours are red, blue, green, gold, black and white, dealt by the seed (`signColours.ts`). Two in one room always differ in how light they look, by 12 at least of the 100 from black to white, by day and by candlelight, to usual eyes and to those that cannot tell red from green. So red and blue, which are as light as each other, never hang in one room.
- A sign hangs on flat, bare wall, so much nearer its own way out than any other (1 m) that nobody can take it for another's, 1.2 m from the next sign, and clear of the castle's own arms, which have shields too.
- One by a wrong way out, which the words never name, need only be nearest to its own.
- It is never round a corner from its way out: from before the sign some of the doorway is in plain view. Two playtesters saw a shield on a wall whose door was round the corner.
- The player must be able to see all of it without looking far up or down: on coming in, a step or two inside, or from the floor before the way out.
- If the right way out has no such place, that fork has no signs, for the others alone would mislead; nor has one where only the right way out has a place, for one shield alone would be an arrow. The line is then what it was. That is so of 178 of the 326 forks that need one, in 48 castles as the page rolls them (seeds 100 to 147, with 1,278 forks passed in all); most are in corridors, with doors side by side.
- They are for the beats' ways, not for the ways out after each round.

## The timeline page

`heist.html` shows a castle's plan as a timeline, for any seed (`heist.html?seed=12`, and the castle page's recipe in the address): each beat as a bar as long as its target, then each beat's whole sentence, its lines as a player who follows them is given them room by room, and how often a walker who knows only those words would have to guess, its kind, place, hour, target, the length of its way, and anything the check finds wrong. *Play it* opens the castle with the heist on.

## Checks

- `test/heist.test.ts`: floors as a Briton counts them, written out by hand; the stages, in the way's order, short, the last the place; going on a stage, and a new way from a room off it; an instrument that counts how often a walker who knows only the words has to guess (over six castles: 45 guesses in 33 beats and 402 rooms passed, between 4.5 ways on average, against 204 with only the last line), asserting only that the stages make it guess less; the clock by hand-worked numbers; over six castles of different shapes, every plan passes the check, names only what is on its way and never a turn or a distance, is the same for the same seed, and can be carried out within its targets by a walker who moves as the player does and never runs; and the check finds what is wrong with a broken plan.
- `test/heistScenes.test.ts`: when each part of a change is; what is on the plan, by hand, and never the way to come; the goals of 48 heists, each short and only of what its scene has; the pencil lines, the same each time and near their walls; the table's camera, and a picture of the table laid just under what is drawn on it; and in a real castle that no closing or opening shot goes through stone in any room, that the opening shot ends exactly at the page's own camera, and that each escape is seen all the way and is outside.
- `test/heistLinks.test.ts`: in four castles, the door on both ways, barred on the opener's side and gone through by nobody before. Walked as the player walks: the opener comes within reach of it while it is shut, and the other is stopped by it until it is open. Its link and fact are on the plan, and the plan's check passes. The key: its hands in turn, through Bat where Bat is neither the first nor the last; the first going into the place it hangs by, where nothing stands in front of it; each after walking from where the one before was left to where the next is; its locked door stops the last of them until it is open. The lamps out: a shot in a lit room that another crosses later, with its link and fact.
- `test/heistRounds.test.ts`: where the offer is made, what things are worth, and the words of the offer and the end, by hand.
- `test/heistCastle.test.ts`: the ask over 300 seeds (its rounds, turns, depths, and no room twice); castles of every symmetry; the seed's own castle unchanged; and in four castles, one with a way through an open stairwell and one whose furniture used to stand in the fox's way, a beat for each stop given, everybody's start, every beat walked within its target by one who never runs, every way out walked, and leaving after any round, or blown before anyone has moved, by each of the crew once, from where they stand, within its target.
- `test/heistWords.test.ts`: in three castles as the page rolls them, the words held to the castle itself: where a spiral stair's steps begin and wind, by their heights; left-hand and right-hand only of two in the picture, and never swapped by turning; what a room is told by is in it.
- `test/signs.test.ts`: in four castles as the page rolls them, that signs are only at forks that need them and always by the right way out there, unlike each other in a room, nearer their own way out than any other and never round a corner from it, flat on bare wall, in colours that differ in lightness, named in the words, and change no other line.
- `node test/browser/heist.ts [folder]`: in the built page at the size of a phone held sideways, the plan, the fox on the wall-walk, the clock as they set out, each line in turn and a step ticked, a wrong turn said at once, a beat's place reached, the cues for sounds, each next one of the crew where they are, the offer after each round taken by walking further in, the result, *Start again*, leaving at the first offer by walking out, a blown plan scrambled out of, and the timeline page. `node test/browser/iphone.ts [folder] heist`: the switch, and the words, at their tallest too, clear of the cog, the stick and the buttons. CI runs neither.

## Playtests

Ed found the first directions impossible to follow, so they were tried by fresh eyes: agents who were given only what a player has, the picture on a phone's screen held sideways and the words on it, and played by turning and walking a command at a time (`node test/browser/heistPlaytest.ts`, which holds the castle still between commands so that thinking costs no time on the clock). Each had 160 commands, from just inside the gate, in the demo's castles of seeds 1 to 10, before and after this change, on the same castles.

- **Before** (the stages at forks): 0 beats done in 10 heists. Every tester said the same: the lines name scenery found all over the castle and never say which way; off the way the line silently changes, which reads as a new instruction rather than "wrong way"; and nothing says where a beat is going.
- **After** (the guide): 21 of 60 beats done, one to three in every heist, taking 7% longer than their targets in all. No heist was finished in 160 commands, at 50 to 75 commands a beat. Testers rated the words 2 or 3 out of 5, up from 1 or 2; the ticks, *Not that way* and the floors on a stair were what they liked most.
- What they still found hard, and was not changed: a way out among several alike, a step or two apart; open door leaves and pillars that the fox catches on; the camera in a narrow place, filled with wall. Almost every tester asked for a mark on the door meant, which Ed's ruling keeps out.

The results, round by round, are on PR #110.

**With the signs** (PR #133), ten more fresh players had 160 commands each in the castles of seeds 1 to 10: **29 of 69 beats**, one to four in every heist, taking 3% longer than their targets. Nine rated the words 4 out of 5, and one 3.5. This is not the signs' doing alone: since the rounds above, those seeds' castles are built round their heists, and a player starts on the wall-walk, not at the gate.

- Of their seven wrong turns, one was in the 22 rooms with a sign they were told, and three in the 46 told by a "left-hand", "right-hand" or "nearer" one. That is too few to say how much a sign helps. Five of the ten asked for every door to have something to see at it or through it, four of them giving the shields as the example.
- What loses the commands now is not which way but getting through: a quarter of them went on spiral stairs, whose line does not say which side the steps begin or which way they wind; and many at a doorway, against an open door leaf, a jamb or a pillar, with the line still saying *"Just here ahead"*.
- *"The left-hand door"* turns into *"the right-hand door"* as the player turns, and is said when only one is in view. *"Go right to the end"* was read by two as "all the way to the end". *"Into a room"* and *"into a corridor"* tell nobody what to look for.

**With the words that those ten drove** (PR #145: where a stair's steps begin, hands only for two in view, something to look for in every room), three more players had castles 1, 5 and 7: **5 beats**, against 7 before, all three rating the words 4 out of 5. So the new words won no beats that three runs could show. Two of the three named the stairs' new line among what helped most, but stairs took as many commands as before (150, against 143 in the same castles). What they found was wrong, and is put right since, but not played again:

- The first line, before the player sets out, was told as if they faced along the way, when the fox stands facing into the castle: *"Straight on"* sent one of them, and two of the ten, through the wrong door at the first step.
- One door was *"the farther"* and then *"the nearer"* as the player walked.
- *"Then left: the door"* of a door that was several corners further on.
- *"A room with a couch"* whose couch could not be seen from the door.

What is left: *"a dark corridor"* and *"a corridor with a window"* fit too many places to tell one by, and the camera shows mostly wall on a spiral stair.

## Springing a friend

Ed, 2026-12-27: "we start with fox, he springs mouse from the mouse castle to join the crew, etc?" A recipe with `frees` (`mouse`, `bat` or `dachshund`; in an address `&frees=mouse`) has somebody locked up in its [dungeon](UNDERGROUND.md), and **round 1 ends in that jail**. The first three castles of the campaign ask for it. Other recipes have `null`, and their heists are as they were.

- **Seeing them:** they hold on to the bars, and wave through them to whoever comes within 12 m and in sight; a small light at the bars, the one that faces have in the shots between scenes, shows them for as long as they see one; the first time, they whisper (*"“Psst! In here!” whispers Mouse."*).
- **Letting them out** (`friend.ts`): by walking up to things and nothing more. Within 1.1 m of the ring of keys it is taken; then within 1.3 m of the door it swings open in 1.1 s. The line says which is next: *"find the keys, and let Mouse out"*, *"you have the keys. Now Mouse’s door"*. The keys hang on the gaoler's board, or on the bars beside the first cell where there was no wall for one. What opens a cell knows nothing of who is in it, so that one of the crew who is caught can be sprung the same way.
- **Free:** they walk out, Mouse and Dog hug whoever came and Bat bows ([CREW.md](CREW.md), `hug` and `bow`), they say one line, and a bundle of their things is gone from the gaoler's table. The camera (`shotOfTwo` in `scenes/shots.ts`) looks for a place that sees both faces. Then on the plan their pawn is put down for the first time, over *"Mouse is with us."*, and the offer begins with them: *"Leave now with Mouse, and the silver ewer, worth 10, or …"*.
- **With the crew:** from that beat on `crewAfter(plan, done)` counts them: a pawn, an escape of their own at the end, and a line at home. They are never asked to walk out. They play the first beat of round 2, from the jail, where that round has more than one (in 226 castles of 240).
- **Not left behind:** the offer comes only after the jail, so whoever leaves at it, takes the crown or is blown in round 2 has them along. Blown in round 1, they are still inside: `HeistPlay.story.freed` is false, and home says *"Mouse is still in the dungeon."*
- **In the plan:** a beat of the kind `spring` with `friend: { who, cell, by: 'keys', node }`, and `plan.friend`; `plan.crew` stays those who came in. `checkPlan` knows it.
- **Every castle has it:** the jail is asked for as a *must*, and a castle that has none is passed over for the next seed's, up to twelve. Of 240 castles, 80 seeds of each of the first three, every one could be won by the player's own movement. That took three things, all only with `frees`: nothing stands in the ways of the jail, a cell high up is never beyond the crown room, and the graph of places goes round a court's outside stair (`navigation.ts`), which had shut the way in 5 castles of 90.

## The campaign

Seven castles on a road, from small to large, each opened by winning the one before: [CAMPAIGN.md](CAMPAIGN.md). What a heist came to there is `verdictOn` in `src/campaign/verdict.ts`, from this heist's end and its plan.

## The heist first, then its castle

Ed, 2026-12-27: "The heist decides the critical route(s), the generator fills in the rest." With the heist on, the page makes the seed's heist first, then the castle round it, then the plan from what the castle gave. The same seed gives the same heist again. With it off, a seed's castle is as it always was, so the two are different castles, and the switch in the cog makes the castle anew.

1. **`writeAsk(seed, crew, rounds)`** (`src/heist/writeAsk.ts`) says who goes where in which round, before there is a castle:
   - Each of the crew has a **way in**: the fox by a window that it climbs to, the mouse in a chest, the bat from above, the dachshund underneath.
   - Three **rounds** of two or three beats, dealt round the crew in turn, the fox first, so that the picture cuts at every beat. Each round is deeper: the ground floor, the low floors, the high ones. Whoever came in high up stays there. The crown is the last beat of the last round. A recipe's `rounds` can ask for the first one or two only.
   - No room is asked for twice, and most of the rooms that have something to pick up are asked for it: at least one in every round. A heist of all three rounds still has nothing in its first for 6 to 8 seeds in 100, those that drew the stables and the guard room: another room would make another castle of a seed that people have. A recipe with `loot: 'everyRound'` (in an address `&loot=everyRound`), as the campaign's have, is given that room.
   - `ROUNDS` in `measures.ts` is the table to tune: how many beats, how high, which rooms, and how much of each beat's allowance is left (all of it, then 80%, then 60%). The walk itself is always given its whole time.
2. **`heistRecipe(recipe, seed)`** puts that in the castle's recipe as its `criticalRoute` ([CRITICAL_ROUTE.md](CRITICAL_ROUTE.md)). The crew are as many as the castle has paths to its top room, four at most. A castle the same all round its middle has no path for one of the crew alone, so in a heist **a symmetry holds for the outline only**.
   In two kinds of castle something grand gives way to the heist's rooms, whatever was asked for: **great towers inside two rings of walls**, and **great arches as well over a river**. With them, a castle with two rings gave about 35% of its beats, and without, 97%; one over a river 24%, and 95%.
3. **`firstHeistPlan`** (`src/castle/createCastle.ts`) makes the castle. One that has fewer than half of its beats, or no window to climb to, is passed over for the next seed's, up to five. If none has both, it is the first that has its beats. A castle of four floors or fewer never has the window, and is not passed over for that.
4. **The dressing** keeps every way that was given clear of furniture, and the ways out (`walksOf`, `src/castle/askedRooms.ts`).
5. **`planFromAnswer(castle, graph, level)`** (`src/heist/fromAnswer.ts`) tells the plan from `plan.critical`, without searching: a beat in each room given, by the way given, kept to its rooms, and else by the shortest way round the crown room. It gives back the plan, the stops `dropped`, and what else is not as asked (`unkept`). In the plan:
   - `starts`: for each of the crew, the way in, the room, the place, its height and the way they face. The fox's is behind the open window (`dressed.climbTo`), facing in from it.
   - `waysOut`: for each round and each of the crew, the way out from where they are then, by what, through which rooms, and how long the walk takes. For the offer to leave or go deeper, which is not made yet.
   - Each beat has its `round`.

**What there is to take** (`src/heist/loot.ts`), one prize for each sort of room, worth more than anything in the round before. The worths are what the offer between rounds and the end count (`rounds.ts`); the weights nothing uses yet.

| Round | Prizes, with their worth and weight |
|---|---|
| 1 | silver ewer in the kitchen (10, 1.5 kg), golden salt cellar in the great hall (15, 1 kg) |
| 2 | golden chess king in the games room (25, 0.8 kg), jewelled book in the library (30, 2.5 kg), reliquary in the chapel (35, 3 kg) |
| 3 | scent bottle in the bath room (45, 0.3 kg), astrolabe in the study (60, 1.5 kg), jewel casket in the best bedchamber (80, 4 kg), the crown (200, 2 kg) |

Each stands at a bare, flat place on top of a piece of furniture, `SPOTS` in the same file: found by letting rays fall on the piece as it is made, as `test/loot.test.ts` does again for every size. The plan's last steps go straight to where the thing is in reach, on whichever side of its table, or round the table if they must (`bends`). In 104 castles, 5 of about 310 things besides the crown could not be reached, and those beats are walks.

**Until the ways in can be played,** each of the crew starts inside, where their way in leads, and the clock starts as the fox sets out. The dachshund starts in the cellar at the inside end of the secret passage ([UNDERGROUND.md](UNDERGROUND.md)), or, in a castle that has none, in a room on the ground floor about 30 m from their first beat. When the next beat is somebody else's, the player is put where that one is, as that animal, and the one before stays where they were.

`makePlan` still makes a plan for a castle that was built round none. Only the tests use it now.

**What castles give** (108 castles as the page rolls them, of every symmetry, wall and site): 94% of the beats asked for, four at least and mostly seven or eight, the crown last in every one, and everyone a place to start. With the old stages, a walker who knew only the words guessed 756 times in 770 beats, at one in nine of the rooms they passed; following the guide's lines (guide.ts), it never has to. Signs at the forks come next.
