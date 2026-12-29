# Guards (prototype)

Ed's words: "guards that patrol the castle and can spot you / chase / catch / lose you / stunned by crossbow hits". The game itself is undecided: this is a prototype to try in the real castle. It is **off by default**, and on in the prototype mode: `?play` in the address, or the cog's *Prototypes* switch (brought by the player-abilities prototype; `src/prototypes/mode.ts` is shared by both).

## What the player sees

- **A handful of guards**, one for every 70 places to stand in the castle, at least 2 and at most 6, each walking a round between two or three posts: corridors, courts, halls, wall-walks and bridges, up and down the stairs. Each is a simple low-poly figure in a kettle hat and a tabard of the castle's own arms (its first house's, as on its banners), with a halberd, and a lantern at night.
- **What a guard has in mind** shows over its head: a yellow **?** when it is unsure or searching, a red **!** when it gives chase, and stars when it is down. There is no sound: the castle has no audio yet.
- **Caught!** When a chasing guard is within 1 m of the player on the same level, with nothing between, "Caught!" shows over the view for 1.8 s, the player is put back at the start on the road, and every guard goes back to its round calm.

## The houses' guards

A castle can be somebody's (Ed, 2026-12-27: "How about each castle has a different animal, and that's also the livery?"). Its house's animal then walks its rounds in the full dress of the Pope's Swiss Guard, in the house's two colours, and the house's arms are on the flags, banners, shields and portraits, and on its glass where that is of the *House arms* pattern (the *Shields* pattern is the same glass in every castle). **One plain colour for the crew, two stripes for a guard**: that is how a mouse on guard is never taken for Mouse.

**Whose castle it is** is `house` in the castle recipe, or `?house=crumb` in the address: `crumb` (mice), `dangle` (bats), `drool` (hounds), `honk` (geese), `scratch` (bears), `hoot` (owls), `swank` (foxes), `nod` (cats), `fleece` (sheep), or `none`, which is what it is if nothing is said: arms rolled from the seed and the plain guards, as before. All nine have their arms, and **the campaign's seven have their guards**; Nod's and Fleece's castles, for free play, have the plain ones until theirs are made. The plan of a castle is the same whoever's it is.

`src/houses.ts` keeps whose the castle of a seed is. Everything with arms on it asks `housesOf(seed)` (`src/materials/flags.ts`), and every order to another thread takes the names along. The colours and beasts are in `src/materials/houseArms.ts`, which `art/guards/livery.py` writes from the guards' own.

**To change a colour, a name or a hat:** colours are in `HOUSES` in `art/guards/houses.py` and hats in `morion` in `guard.py`; then make the file and the arms again (that folder's README). What a player would read as a house's name is written nowhere in the game yet.

### Their files

`src/guards/storybook/<house>.glb`, some 230 KB each, made by [art/guards](../art/guards/README.md): one skinned mesh of about 3,600 triangles with the helmet, the halberd and the lantern in it, on bones of their own, so a guard is one draw and his shadow another. A castle fetches only its own house's, and draws the plain guards until it is there, or if it never comes.

| File in `src/guards/storybook/` | What it is |
|---|---|
| `houses.ts` | Which houses have a file. |
| `acting.ts` | Which movements play, the face, and what is put down: plain numbers. |
| `view.ts` | Draws them, with the crew's own `createModelFigure`, a mark over the head and the lantern's glow. |

### Their movements

They walk, run, turn, wonder, search, fall and get up by themselves, as their bodies go (`GuardBody`). A scene asks for the rest with `act: { clip }` in the body, once; what follows of itself follows. With `at`, from 0 to 1, the scene keeps the time.

| `clip` | Seconds | What he does |
|---|---|---|
| `stand`, `walk`, `run`, `turn` | round | Paces go with the ground, so his feet stay where he puts them. |
| `wonder` | round | Leans out, lantern to his face, head on one side. |
| `alarm` | 0.6 | A jump, and the halberd levelled. |
| `hold up`, then `holding` | 0.45 | Somebody held out by the scruff at arm's length; the halberd stands by itself. |
| `treads` | round | Walking in a treadwheel, bent forward, his halberd and lantern on the floor behind it. |
| `lead` | round | Walking with them so, the halberd on his back. |
| `fall`, then `asleep` | 1.3 | Round and round, and down: Crumb and Dangle on their backs with their helmets beyond them, Drool on his nose like a tree. Honk sits, his neck in a knot; Scratch goes down like a rug, everything out to the sides; Hoot sits, and his head runs down; Swank sits in his ruff. |
| `get up` | 1.2 | And everything picked up again. |
| `lays down` | 0.9 | Stoops, and puts his halberd and lantern on the floor; up again with empty paws. Whoever has a `laidFrom` has them lie there, whatever he does after, until it is gone again. |
| `heaves` | 1.1, round | His whole weight against the wheel's floor before him, his feet sliding. |
| `hauls` | 1.0, round | Both paws on a rope 0.2 m before him, all his weight on it, sinking at the knees. |
| `holds tight` | 1.6, round | On the same rope, off the floor: his knees wrapped round it, his eyes on the top. |
| `dangles` | 2.4, round | The same rope has him: he hangs back from it by his paws, looks to one side and the other for somebody, and runs on nothing. |
| `drinks` | 2.4 | His halberd stands by itself, his lantern goes down, and his mug up in both paws, till his head is right back (`cup` of a `GuardBody` says where the mug is: on his belt, in his paws or on the floor). `fall` can follow. |
| `habit begins`, then `habit` | 0.3 to 0.9 | Crumb sets down his lantern and eats a biscuit; Dangle goes up to hang from a bar 2.6 m up; Drool follows his nose. Honk stretches out his neck and honks; Scratch goes up and down with his back against whatever is behind him, his eyes shut, and hums; Hoot's head goes right round, to his left, in 7 s, stopping before and after; Swank struts, his nose too high to see what is under it. |
| `habit ends` | the same | Back to his post. |
| `begs`, then `begging` (Crumb) | 0.35 | Eyes shut and nose up, his right paw out for his dinner, which beckons. |
| `asleep hanging` (Dangle) | round | Knocked out where he hangs: he holds on by one foot. |

| `seated asleep`, `seated`, `stirs`, `snorts`, `nods off`, `slumps`, `rises` | | The gaoler's, below. |

- **`head`** in the body turns his head from the way he faces, and **`isBareheaded`** leaves his helmet off, as a gaoler's. **`hasKeys`** hangs a ring of keys on his belt, and **`isByCandle`** lights him as his lantern would.
- **What he puts down** stays where it was put while the clip lasts, and is back in his hand when it is over. `at('lantern')` of a `HouseGuard` says where it is.
- **Where his fist is**, and how high his helmet: `src/guards/storybook/holds.ts`, for whoever he has by the scruff and whoever bonks him ([CREW.md](CREW.md), *Movements for the scenes*).
- **What Scratch scratches on** is upright, 0.34 m behind his place, and he has his back to it: a wall, a pillar or a door-post (`RUBS` in `art/guards/acts.py`). `habit begins` takes him back to it, and `habit ends` home again.
- **`hasNapkin`** ties a napkin round his neck, for one who is at his dinner or waits for it. Its size is a mouse guard's. **`hasCheese`** gives him a wedge of cheese, in his right paw until he eats, and then in place of his biscuit; it gets smaller as he does.
- **Who does his habit:** the guard who has his dinner, in Mousehold ([heist/guards.md](heist/guards.md), *A dinner sent up*). Nothing else makes them do theirs yet.
- **Dangle's bar** (`src/props/hangingBar.ts`) comes with him: give his body a `bar`, the place on the floor under its middle, facing away from the wall, which is 0.45 m behind it. It is 2.6 m up, and drawn whether he hangs from it or not. For the habit he has to stand at that very place, facing that way.

### The guard in the wheel

A castle with a treadwheel ([MACHINES.md](MACHINES.md)) has one of its house's guards walking in it (`src/guards/wheelGuard.ts`, plain data; drawn by the `wheel guard` feature). When it stops he gets out, looks at it from its open side and then from the drum's, and waits by it. Once it can go he gets in again: it does not go without him, and what is then `missing` of it is he.

**Gone for the night** (`setWheelLeft`, `src/guards/live.ts`), he is not there at all, and the wheel stands: so a heist has it where its gate is shut ([MACHINES.md](MACHINES.md), *The gate found shut*).

He sees nobody yet. **A shut gate** stops no guard on his round, for none goes by the front gate; one who gives chase is stopped by it as the player is.

### The gaoler

The castle's own house's guard, without his helmet, sits on the stool at the dungeon's table ([UNDERGROUND.md](UNDERGROUND.md)) with his head on his arms, asleep. The `gaoler` feature (`src/castle/features/gaoler.ts`) draws him in every castle that has a dungeon and is somebody's. He is at `castle.dungeon.gaoler`, which is where he stands when he has got up: his movements reach over to the stool from there, 0.51 m.

**A scene takes him over** with `setGaolerInPlay(castle.dressed, gaoler)` (`src/guards/live.ts`), where the gaoler is a `createGaoler({ at: castle.dungeon.gaoler, soundness, hasKeys })` (`src/guards/gaoler.ts`): plain data, whose `tick` the scene calls. `undefined` gives him back, asleep.

| State | What he does | What changes it |
|---|---|---|
| asleep | `seated asleep` | `hears(loud)`, 0 to 1: noises add up, and are forgotten in some seconds. At half of what wakes him, he stirs. |
| stirring | `stirs`: lifts his head, looks at nothing, and lays it down | More noise wakes him; otherwise he is asleep again. |
| awake | `snorts`, then `seated` | 9 s with nothing to hear, and he nods off; `rise()`: up. |
| up | `rises`, then stands | He is any guard now, and the scene's to move. |
| down | sleeps on, `slumps` or falls | Only `reset()`. |

`soundness` is how much of a noise he misses. At 1 nothing wakes him, ever: he only stirs. What comes of his waking is the scene's to say.

**A crash** (the page's `heist-noise`, `{ at, carries }`) within its reach is a noise to him, as loud as it is near (`loudnessOf`). Asleep by himself he hears it without being told; a scene that has him passes it on. **He is solid**, for the table is, as far as his stool.

## How a guard behaves

| State | What it does | What changes it |
|---|---|---|
| patrolling | walks its round, stopping 2.5 s at each post to look about | sees or hears something: suspicious |
| suspicious | stands and turns to where it saw or heard something | sure enough (0.65): searching; forgets: returning |
| searching | walks to the last place it saw or heard the player and looks about for 8 s once there | sure (1): chasing; time up: returning |
| chasing | runs after the player, along the paths, or straight at them once it sees them near with nothing in the way | catches them; out of sight for 5 s: searching |
| returning | has lost the player and walks back to the nearest place of its round | there: patrolling |
| stunned | a bolt hit it: down for 6 s | gets up searching where the shot came from |

**Awareness** grows while a guard sees the player, faster the nearer they are, and fades when it sees and hears nothing. **Sight** is a cone 50° each side of the way it faces, 18 m long; stone in the way blocks it, railings and grilles do not. Right beside a guard it knows the player is there whichever way it faces.

**In the dark that cone is much smaller** (Ed, 2026-12-27: "In the dark, guards vision cone is much smaller"): in full dark two fifths as long and 65% as wide, and smoothly between the two (`inDark` in `tuning.ts`).
- **What counts** is the light where the guard is looking, on the whole (`lightBefore`): the lamps, candles and fires of each room, and the sky through its windows (`howLit.ts`). A wall torch makes it light for about 4 m round. Whatever has been put out counts no more, at once: one flame by `castle.snuffed.put`, or a whole room, its tables' candles too, by `putRoom`. A fire on a hearth burns on, so a room with one is never quite dark. The player's own light does not count, nor does the guard's lantern.
- **What is drawn is what he sees.** `coneOf` alone says how large the cone is, and both `sightOf` and the lantern's light on the floor (past the guards, the bonk) ask it.
- **Close by he still notices,** as fast as in the light, and he hears as well as ever. One who gives chase sees no better in the dark than any other.

**Hearing**: running is heard 11 m off, through walls at half that; walking only within 2.5 m. Hearing alone makes a guard look and search, but never chase: it chases only what it has seen. **Crouched** (`player.crouching`, which the fox's crouch brings), the player is seen 65% as far off and looked for lower down, at 0.8 m, and creeping is heard only within 1 m; the guards read it only if the player has it.

**Fairness on a phone.** The player runs at 3.5 m/s and a chasing guard at 2.9 m/s, so a player who runs gets away. A guard needs some 0.7 s close up in daylight to be sure, and longer further off. All these numbers are in one place, `src/guards/tuning.ts`, for tuning.

## Code

| File | What it does |
|---|---|
| `src/guards/navigation.ts` | The graph of where guards can walk, from the floor plan alone: the middle of each cell, of each way between cells, and points up each stair, as the castle's route checks walk them. No join crosses a wall, a railing or a closed grille, for those are none of the plan's openings. `clearJoins` then takes away the joins that furniture, a fountain or the crown stands on, a few milliseconds a picture. Paths by A* |
| `src/guards/wayRound.ts` | Places round what stands on the middle of a room. The joins are straight, so a table there cuts the graph though the player walks round it. Only where that would cut the jail off from the gate, the few cells on the way get one to three such places (`round`), or a join straight from one way to another past a middle that is shut in: a bed is hollow, and its inside is as free as a floor (Owlscar 68); every other castle keeps the graph it had |
| `src/guards/patrols.ts` | How many guards, and each one's round |
| `src/guards/howLit.ts` | How light it is at any place of a castle, by its lamps that burn and its windows |
| `src/guards/senses.ts` | Sight and how large its cone is by the light, hearing, and where a bolt meets a guard's body |
| `src/guards/brain.ts` | What a guard has in mind, and how it changes: one pure function |
| `src/guards/guards.ts` | The guards at work: walking, sensing, catching. On their rounds and paths they move from place to place of the graph; running straight at the player they move by the player's own rules (`tick`), so they meet every wall the player meets |
| `src/guards/tuning.ts` | Every number |
| `src/guards/play.ts`, `live.ts`, `guards.css` | On the page: set going once a castle can be walked in, "Caught!", and the link to their drawing |
| `src/guards/view.ts`, `src/materials/tabard.ts` | The drawing: eight instanced meshes for all of them (body, head, tabard, legs, lantern, glow, and two kinds of mark at a time), and the tabard's picture |
| `src/castle/features/guards.ts` | The castle feature: paints the tabard with the flags, and draws the guards with the room they are in, or with the outside |
| `src/prototypes/mode.ts`, `hits.ts` | Shared with the player-abilities prototype: the mode switch, and the targets a crossbow bolt can strike (`TARGETS.shoot(ray, stoneDistance)`) |

**Speed.** The graph takes some 5 ms to make on the page; clearing it of furniture some 160 ms on a laptop, spread over pictures 4 ms at a time, so the guards start a second or so after the castle can be walked in. The senses run ten times a second, and only for guards within 60 m of the player.

## Checks

- `test/houseGuards.test.ts`: every movement in every file, rounds that close, feet on the floor and nobody under it, falling and getting up, what is put down, and whose arms a castle has.
- `node test/browser/houseGuards.ts crumb <folder> night`: pictures of a house's guards on their rounds and doing their movements in a real castle, and of its flags.
- `test/guardsNavigation.test.ts`: the graph reaches the top room up every route, crosses no grille, and has nothing solid on any level join once cleared; the paths finder on a graph drawn by hand; the patrols.
- `test/jailWay.test.ts`: a table on the only way to a jail is walked round, a wall or a hole is not, and a graph that needs none of it stays as it is; and in three castles whose jail was cut off, the player’s own movement walks each way round, there and back.
- `test/darkHides.test.ts`: how light a castle is, and what the dark is to the guards. `test/guardsSenses.test.ts`: sight, the cone, hearing, bolts and every change of mind, with values worked out by hand.
- `test/guards.test.ts`: guards in a real castle walk their rounds standing on the floors, spot and catch a player who stands before one, lose one who gets away, and fall to a bolt.
- `node test/browser/guards.ts [folder] [time]`: the same in the built page, with pictures from the player's eye.
