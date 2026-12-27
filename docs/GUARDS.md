# Guards (prototype)

Ed's words: "guards that patrol the castle and can spot you / chase / catch / lose you / stunned by crossbow hits". The game itself is undecided: this is a prototype to try in the real castle. It is **off by default**, and on in the prototype mode: `?play` in the address, or the cog's *Prototypes* switch (brought by the player-abilities prototype; `src/prototypes/mode.ts` is shared by both).

## What the player sees

- **A handful of guards**, one for every 70 places to stand in the castle, at least 2 and at most 6, each walking a round between two or three posts: corridors, courts, halls, wall-walks and bridges, up and down the stairs. Each is a simple low-poly figure in a kettle hat and a tabard of the castle's own arms (its first house's, as on its banners), with a halberd, and a lantern at night.
- **What a guard has in mind** shows over its head: a yellow **?** when it is unsure or searching, a red **!** when it gives chase, and stars when it is down. There is no sound: the castle has no audio yet.
- **Caught!** When a chasing guard is within 1 m of the player on the same level, with nothing between, "Caught!" shows over the view for 1.8 s, the player is put back at the start on the road, and every guard goes back to its round calm.

## How a guard behaves

| State | What it does | What changes it |
|---|---|---|
| patrolling | walks its round, stopping 2.5 s at each post to look about | sees or hears something: suspicious |
| suspicious | stands and turns to where it saw or heard something | sure enough (0.65): searching; forgets: returning |
| searching | walks to the last place it saw or heard the player and looks about for 8 s once there | sure (1): chasing; time up: returning |
| chasing | runs after the player, along the paths, or straight at them once it sees them near with nothing in the way | catches them; out of sight for 5 s: searching |
| returning | has lost the player and walks back to the nearest place of its round | there: patrolling |
| stunned | a bolt hit it: down for 6 s | gets up searching where the shot came from |

**Awareness** grows while a guard sees the player, faster the nearer and better lit they are, and fades when it sees and hears nothing. **Sight** is a cone 50° each side of the way it faces, 18 m in full light and less in the dark (35% of that in pitch dark); stone in the way blocks it, railings and grilles do not. Right beside a guard it knows the player is there whichever way it faces. **Light** is the sky's by day or night, less indoors; the player's own candle makes them easier to see the darker it is, and so does a guard's lantern within 5 m. **Hearing**: running is heard 11 m off, through walls at half that; walking only within 2.5 m. Hearing alone makes a guard look and search, but never chase: it chases only what it has seen. **Crouched** (`player.crouching`, which the fox's crouch brings), the player is seen 65% as far off and looked for lower down, at 0.8 m, and creeping is heard only within 1 m; the guards read it only if the player has it.

**Fairness on a phone.** The player runs at 3.5 m/s and a chasing guard at 2.9 m/s, so a player who runs gets away. A guard needs some 0.7 s close up in daylight to be sure, and longer further off or in the dark. All these numbers are in one place, `src/guards/tuning.ts`, for tuning.

## Code

| File | What it does |
|---|---|
| `src/guards/navigation.ts` | The graph of where guards can walk, from the floor plan alone: the middle of each cell, of each way between cells, and points up each stair, as the castle's route checks walk them. No join crosses a wall, a railing or a closed grille, for those are none of the plan's openings. `clearJoins` then takes away the joins that furniture, a fountain or the crown stands on, a few milliseconds a picture. Paths by A* |
| `src/guards/patrols.ts` | How many guards, and each one's round |
| `src/guards/senses.ts` | Sight, hearing, the light on the player, and where a bolt meets a guard's body |
| `src/guards/brain.ts` | What a guard has in mind, and how it changes: one pure function |
| `src/guards/guards.ts` | The guards at work: walking, sensing, catching. On their rounds and paths they move from place to place of the graph; running straight at the player they move by the player's own rules (`tick`), so they meet every wall the player meets |
| `src/guards/tuning.ts` | Every number |
| `src/guards/play.ts`, `live.ts`, `guards.css` | On the page: set going once a castle can be walked in, "Caught!", and the link to their drawing |
| `src/guards/view.ts`, `src/materials/tabard.ts` | The drawing: eight instanced meshes for all of them (body, head, tabard, legs, lantern, glow, and two kinds of mark at a time), and the tabard's picture |
| `src/castle/features/guards.ts` | The castle feature: paints the tabard with the flags, and draws the guards with the room they are in, or with the outside |
| `src/prototypes/mode.ts`, `hits.ts` | Shared with the player-abilities prototype: the mode switch, and the targets a crossbow bolt can strike (`TARGETS.shoot(ray, stoneDistance)`) |

**Speed.** The graph takes some 5 ms to make on the page; clearing it of furniture some 160 ms on a laptop, spread over pictures 4 ms at a time, so the guards start a second or so after the castle can be walked in. The senses run ten times a second, and only for guards within 60 m of the player.

## Checks

- `test/guardsNavigation.test.ts`: the graph reaches the top room up every route, crosses no grille, and has nothing solid on any level join once cleared; the paths finder on a graph drawn by hand; the patrols.
- `test/guardsSenses.test.ts`: sight, light, hearing, bolts and every change of mind, with values worked out by hand.
- `test/guards.test.ts`: guards in a real castle walk their rounds standing on the floors, spot and catch a player who stands before one, lose one who gets away, and fall to a bolt.
- `node test/browser/guards.ts [folder] [time]`: the same in the built page, with pictures from the player's eye. CI does not run it.
