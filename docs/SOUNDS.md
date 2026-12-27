# The sounds of the world

What is heard in the castle besides the music ([MUSIC.md](MUSIC.md)): the player's own paws, climbing, the hook, the crossbow, things picked up, fires and torches near by, the wind, and birds. All of it is made by code: no recordings. It has its own switch and volume, *Sounds* in the cog, kept on the device and on at first. The tavern's fire and voices follow it too.

An iPhone lets no sound out before the first tap, and none of this is heard with its silent switch on.

## What is heard

| Sound | When | What changes it |
|---|---|---|
| A step | a foot comes down in the walk that is drawn (`steps` in `src/crew/motion.ts`) | **the floor**: stone, tile, wood, rug, grass or gravel. **The pace**: creeping is hardly heard and running carries, as for the guards ([GUARDS.md](GUARDS.md)). **The animal**: the mouse is light and high, the dachshund heavy with claws, the bat between, the fox soft |
| A board creaks | about one step in 14 on wood | however softly one goes |
| Landing, jumping | after 0.18 s off the ground | how hard the fall was, and the floor |
| Climbing | every 0.6 m along a wall or a ceiling | |
| The hook | thrown, bites, and then the rope creaks | |
| The crossbow | looses, and is wound again | a bolt strikes stone or a target, where it strikes |
| Something taken or put down | carried, or taken in the heist | |
| Fires, torches | the nearest two fires (14 m) and three torches (7 m) | how far, which side, and duller through a wall |
| The wind | always, but in a mist | the weather, how high the player is, and whether indoors |
| Birds | blackbird, sparrows and rooks by day, and a tawny owl by night | the season and the weather: none in a storm, the blackbird most at dawn and dusk and not in autumn or winter |

In a minigame ([MINIGAMES.md](MINIGAMES.md)) those of the player's own give way to the minigame's. In the climb:

| Sound | When |
|---|---|
| Paws catch | on every hold, with a step on a ledge, a rustle in ivy and grit on a loose stone |
| A leap, a clean spring | a clean spring is a bright breath of air that goes up, a little higher with each in a row |
| Paws scrabble | a fumble, a slip |
| A loose stone | it breaks away, and lands at the foot of the wall after as long as that fall takes |
| Ivy tears | root by root, and then all of it |
| The hook, the rope | thrown, bites, and creaks at each end of a swing. The rope let down to help falls, and creaks as it pulls |
| The guard | his boots, before his light is seen; and when he has heard something, a grunt that asks *Who's there?* without a word |

In the shot:

| Sound | When |
|---|---|
| The breath | drawn in as the bow steadies, let go with the bolt, and a gasp when it runs out. While it is held the heart beats, quicker as the breath runs out: how long is left can be heard |
| The bow | looses, is wound for just as long as that takes, and clicks when it is ready |
| A lantern | its glass breaks, and the flame goes out |
| The rope | snaps, and the sack lands on the floor below as it is seen to |
| The bell | rings for five seconds, with a bell's own tones |
| A bolt wasted | strikes stone, where it does |

Each is heard from where it is. Dead centre is a little louder.

Indoors, the player's own sounds have an echo that grows with the room.

**Not there yet:** doors, which don't move in the castle; guards' steps, but in the climb; water; rain.

## The parts of `src/sounds/`

| File | What it is |
|---|---|
| `effects.ts` | The sounds as samples, a few versions of each, and the loops of the fire, a torch and the wind |
| `ears.ts` | What the player does in each picture, to what is heard of it. Plain data, with no browser |
| `places.ts` | How loud a sound is from where the player is and on which side, and which lamps are heard |
| `nature.ts` | The birds' schedule and the wind's strength, from the sky |
| `worldSizes.ts` | How loud each sound is, in decibels: the place to change the balance |
| `world.ts`, `worldWorker.ts` | Plays them. They are made once, on another thread, after the first tap |
| `soundSwitch.ts` | A switch and a volume in the cog, kept on the device; the music has the same |
| `speaker.ts` | The page's one way out for sound |

`src/castle/underfoot.ts` says what is under the player's feet, from the same rule that draws the floors (`floorOf.ts`), and `src/castle/toHear.ts` which lamps, wind and sky a castle has.

**Adding one:** for something that happens in one place, add it to `effects.ts` and `EFFECT_LEVELS`, and call `sounds.at(name, { x, y, z })`. For something the player does, add it to `ears.ts`. A minigame gives its own through `heard` in `src/minigames/minigame.ts`, as `src/minigames/climb/sounds.ts` and `src/minigames/shot/sounds.ts` do.

## Checking it

It was made by an agent that cannot hear. What is measured is that each sound is as loud as it is meant to be, comes when it should and from the right side, and that floors differ (a rug is dull, grass is bright).

- `test/worldSounds.test.ts`, `test/underfoot.test.ts`, `test/climbSounds.test.ts` and `test/shotSounds.test.ts`.
- `node test/browser/sounds.ts [folder for pictures]` walks in the real castle and measures what goes to the speaker. CI does not run it.
- `node test/music/sounds.ts <folder>` makes a file of every sound, one after another.
