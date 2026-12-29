# The sounds of the world

What is heard in the castle besides the music ([MUSIC.md](MUSIC.md)): the player's own paws, climbing, the hook, the crossbow, things picked up, fires and torches near by, rain and thunder, water, the wind, birds, and the guards. All of it is made by code: no recordings. It has its own switch and volume, *Sounds* in the cog, kept on the device and on at first. The tavern's fire and voices follow it too.

An iPhone lets no sound out before the first tap. From then on it is heard in silent mode too, as a video is (Ed, 2026-12-28): the heist is told by a voice. The switches in the cog turn it off.

## What is heard

| Sound | When | What changes it |
|---|---|---|
| A step | a foot comes down in the walk that is drawn (`steps` in `src/crew/motion.ts`) | **the floor**: stone, tile, wood, rug, grass or gravel. **The pace**: creeping is hardly heard and running carries, as for the guards ([GUARDS.md](GUARDS.md)). **The animal**: the mouse is light and high, the dachshund heavy with claws, the bat between, the fox soft |
| A board creaks | about one step in 14 on wood | however softly one goes |
| Landing, jumping | after 0.18 s off the ground | how hard the fall was, and the floor |
| Climbing | every 0.6 m along a wall or a ceiling | |
| The hook | thrown, bites, and then the rope creaks | |
| The crossbow | looses, and is wound again | a bolt strikes stone or a target, where it strikes |
| A grunt, a gasp | whoever is played, at most once in half a minute: a grunt at a crate or a hard landing, a gasp at a slip or when a guard near by has heard something (`smallSounds.ts`) | who it is: the mouse and the dachshund high, the fox low |
| Something taken or put down | carried, or taken in the heist | |
| Fires, torches | the nearest two fires (14 m) and three torches (7 m) | how far, which side, and duller through a wall |
| The wind | always, but in a mist | the weather, how high the player is, and whether indoors |
| Rain | in the rain, and harder in a storm. Snow falls without a sound | under a roof, quieter and dull |
| Thunder | in a storm, 14 to 48 s apart | how near it is: the nearer, the sharper. There is no lightning to go with it |
| Water | a river 52 m off or nearer, the sea 220 m, a moat or a lake 16 m, a fountain 22 m | how far the nearest place on it is, and which side. A river rushes, still water laps now and then, waves break, a fountain splashes |
| Guards | with the prototypes on, or wherever guards are | their boots, on whatever they walk on, louder as they run. On their rounds they mutter; *Who's there?*, a shout as they give chase and every few seconds of it, a grumble when they have lost the player, a groan when a bolt hits; a hollow bonk and then a snore with each breath when another of the crew has come up behind him. Each has a voice of his own, never a word, and a wall takes most of it |
| Geese on the lake | in Goosemere: a word along their line now and then, out of doors; and all the way home once the countdown has run out ([heist/at-home.md](heist/at-home.md)) | coming home they are heard through every wall, 260 m off, the small ones higher |
| A house's guards | they are asleep, or at their habit | **a snore of their own**, one for each breath that is seen: Crumb's whistles, Dangle's squeaks on the way out, Drool's shakes his lips, Honk's ends in a small honk, Scratch's comes from the back of a cave, Hoot's is *hoo*, Swank's is in tune. **Their habits**: Crumb's biscuit, Dangle's claws on the bar, Drool's sniffing, Scratch's back on the stone, and his humming, the clicking of Hoot's neck, Swank's humming; and **Honk's honk**, three at a time with a rest after, heard further off than anything else a guard does, and which no wall keeps in. The dungeon's gaoler is heard snoring too |
| Machines | the castle has one ([MACHINES.md](MACHINES.md)) | a clock ticks in its room and strikes over all the castle; a treadwheel creaks three times in its turn, with the steps of whoever walks in it; its chain clinks while it goes; a drawbridge groans, and lands; a portcullis falls. No sounds are made for them: they are others, played lower |
| Birds | blackbird, sparrows and rooks by day, and a tawny owl by night | the season and the weather: none in a storm, the blackbird most at dawn and dusk and not in autumn or winter |

In a minigame ([minigames/shared.md](minigames/shared.md)) those of the player's own give way to the minigame's. In the climb:

| Sound | When |
|---|---|
| Paws catch | on every hold, with a step on a ledge, a rustle in ivy and grit on a loose stone |
| A leap, a clean spring | a clean spring is a bright breath of air that goes up, a little higher with each in a row |
| Paws scrabble | a fumble, a slip |
| A loose stone | it breaks away, and lands at the foot of the wall after as long as that fall takes |
| Ivy tears | root by root, and then all of it |
| The hook, the rope | thrown, bites, and creaks at each end of a swing. The rope let down to help falls, and creaks as it pulls |
| The guard | his boots, before his light is seen; and when he has heard something, a grunt that asks *Who's there?* without a word |

In the glide, with sounds from the others until it has its own:

| Sound | When |
|---|---|
| A clean spring | a ring through its middle, a step of the scale higher with each in a row, up to an octave; quieter and lower just inside its edge |
| Leaves | a ring missed, and a gust |
| A leap | a flap, low; scrabbling paws when there is none left |
| Paws scrabble, a little stone breaks | flying at stone |
| *Who's there?* | in the lantern's light |

In Fox's three games, with sounds from the others until they have their own:

| Sound | When |
|---|---|
| A lid rings, armour clinks | the bank shot: a bolt off a shield, a note higher at each one |
| A rope cut, a sack lands, a bell | what the bolt gets to; on stone, it strikes stone |
| A deep breath in and out | the steady paw: the sleeper's, as his hook heaves |
| Armour clinks, high | the ring touches the hook |
| The heart, a guard's mutter | he is near to stirring; he stirs |
| A rope creaks | the sweep: a lantern turns back at the end of its swing |
| A leap, paws catch | a dash, and where it lands |
| *Who's there?* | Fox is in the light |
| A clean spring | by a whisker, in all three |

On the beam and the ledge: steps on wood or stone, a board that creaks now and then, leaves for a gust, paws that catch as Fox gets down, and scrabbling paws and a gasp for a slip.

In the drop, with sounds from the others until it has its own:

| Sound | When |
|---|---|
| A leap, low | a wingbeat |
| A breath out | something is let go |
| *Taken*, a clean spring | a friend catches it |
| A bolt in a target, a guard's groan | it lands on a guard's head; a flowerpot breaks as well |
| Armour clinks, a rope falls, a sack lands, a vase breaks | keys, a rope, a ham or flour, or a flowerpot on the floor |
| *Who's there?* | a guard near by looks up |
| Leaves | a draught |

At Mouse's lock, with sounds from the others until it has its own:

| Sound | When |
|---|---|
| Claws | a piece is taken, or drawn in to its place |
| The bow is ready | a quarter turn, low and small; a piece home, higher for a small one, with the hook's bite under it; and four of them, quicker and quicker, as the works run round |
| A bolt on stone, soft | a piece slides back |
| The bow winds, the hook bites, the sack lands | the bolt goes back, and its clunk |
| A board creaks, three times | the door |

Mouse's other games borrow in the same way until they have sounds of their own (each one's `sounds.ts`): on the trap floor a click for every false stone that is heard; at the puzzle box a click for every square a bolt goes over, and a knock where it is stopped; at the clockwork its ticking, the louder the more of it turns; at the recipe a note for every bottle that is right, higher for one in its place.

In the shot:

| Sound | When |
|---|---|
| The breath | drawn in as the bow steadies, let go with the bolt, and a gasp when it runs out. While it is held the heart beats, quicker as the breath runs out: how long is left can be heard |
| The bow | looses, is wound for just as long as that takes, and clicks when it is ready |
| A lantern | its glass breaks, and the flame goes out |
| The rope | snaps, and the sack lands on the floor below as it is seen to |
| The bell | rings for five seconds, with a bell's own tones |
| A bolt wasted | strikes stone, where it does |

By a mill (`docs/MACHINES.md`), with the crew's and the clock's sounds and one of its own:

| Sound | When |
|---|---|
| Millstones | a loop, its own: stone on stone, coming and going once a turn, through walls too |
| The fountain | the water at the foot of the wheel |
| A rope creaks, very low | the wheel's axle, four times a turn |
| The bow is ready, low | the shoe against the shaft, three times a turn |
| A rope creaks, put down | the hoist with its sack at the top, and on the floor |

Each is as loud as its part goes: a mill that is stopped is silent.

As a campaign castle's time runs out ([CAMPAIGN.md](CAMPAIGN.md), *Why each is empty*), what ends it is heard: far off at a half and a quarter of the scene's time, nearer at half a minute left and at ten seconds, and all through the scramble. Most are sounds that there are already (the bell, geese, an owl, a lid, a guard's shout played low). *Horn calls* is made for it, and only in Houndsmoor.

Each is heard from where it is. Dead centre is a little louder.

Indoors, the player's own sounds have an echo that grows with the room.

**Not there yet:** doors, which don't move in the castle; rain is heard but not drawn; wells and troughs.

## The parts of `src/sounds/`

| File | What it is |
|---|---|
| `effects.ts` | The sounds as samples, a few versions of each, and the loops of the fire, a torch and the wind |
| `ears.ts` | What the player does in each picture, to what is heard of it. Plain data, with no browser |
| `houseSounds.ts` | The sounds of each house's guards, with how many versions, how loud and at what rate |
| `shaping.ts` | What the sounds are shaped with: bursts, rings, grains, whistles, creaks, breaths and grunts |
| `places.ts` | How loud a sound is from where the player is and on which side, and which lamps are heard |
| `nature.ts` | The birds' schedule, the wind's strength, the rain's and the thunder, from the sky |
| `worldSizes.ts` | How loud each sound is, in decibels: the place to change the balance |
| `world.ts`, `worldWorker.ts` | Plays them. They are made once each, on another thread, after the first tap, and only when a castle or a moment has something to make them (`loopsFor`, `effectsIn`) |
| `soundSwitch.ts` | A switch and a volume in the cog, kept on the device; the music has the same |
| `speaker.ts` | The page's one way out for sound |

`src/castle/underfoot.ts` says what is under the player's feet, from the same rule that draws the floors (`floorOf.ts`), and `src/castle/toHear.ts` which lamps, water, wind and sky a castle has. `src/castle/waters.ts` finds the water in the land, on the land's own thread. `src/guards/sounds.ts` listens to the guards, and `src/guards/storybook/heard.ts` says when each thing a house's guard does is heard.

**Things that can fall** (`src/clatter/sounds.ts`) have five of their own, made only in a heist: *armour clinks*, *armour lands*, *vase chinks*, *vase breaks* and *lid rings*. One sound is played for each piece as it lands, so that a suit of armour takes a while to finish.

**Adding one:** for something that happens in one place, add it to `effects.ts` and `EFFECT_LEVELS`, and call `sounds.at(name, { x, y, z })`. For something the player does, add it to `ears.ts`. A minigame gives its own through `heard` in `src/minigames/minigame.ts`, as `sounds.ts` in the folder of each does.

## What it costs a phone

| | |
|---|---|
| Download | 3 KB more than without the weather, the water and the guards, packed: there are no files of sound, only the code that makes them |
| Memory | about 8 MB for a dry castle, and 1 to 2 MB more for each of rain, a river, a fountain and the sea. A minigame's sounds are 3 MB and the guards' 1 MB, made when the first is met, with up to 0.6 MB more for the castle's own house |
| Time | about a second on another thread of a computer, after the first tap; the picture does not wait. Each picture's own work is under a third of a millisecond |

Those with nothing high in them are kept at half the sampling rate or less (`rateOf`).

## Checking it

It was made by an agent that cannot hear. What is measured is that each sound is as loud as it is meant to be, comes when it should and from the right side, and that floors differ (a rug is dull, grass is bright).

- `test/worldSounds.test.ts`, `test/underfoot.test.ts`, `test/climbSounds.test.ts`, `test/shotSounds.test.ts`, `test/guardSounds.test.ts` and `test/waters.test.ts`.
- `node test/browser/sounds.ts [folder for pictures]` walks in the real castle and measures what goes to the speaker.
- `node test/browser/weather.ts` does the same for a storm by a river and for the guards, and prints what was made, how long it took and what it holds. CI does not run it.
- `node test/music/sounds.ts <folder>` makes a file of every sound, one after another.
