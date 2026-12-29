# Asleep by day

Why a castle is mostly empty (Ed, 2026-12-28, issue #429: "makes a lot of sense to heist during the day if the inhabitants are nocturnal! I assume the bedrooms will have curtains drawn in these cases."). Where the house sleeps by day, a few of them are asleep in their bedchambers, behind drawn curtains, and the rest of the castle is full of daylight. Whoever creeps by is never heard. Nobody asleep is ever hurt, carried off or searched.

**Which castles:** a recipe with `household: 'asleep by day'`: Belfry Crag, in a hazy autumn afternoon, for the day ends with its bell at dusk, and Owlscar, in falling snow, until the sun goes down. `SLEEPS` in `src/castle/sleepers.ts` says how each house sleeps: the bats hang, the owls sit up in bed. Bearbridge's bears are asleep [until spring](#until-spring).

## What there is
- **Who** (`sleepersIn`, `src/castle/sleepers.ts`): two or three in a castle (`ASLEEP`), each in a room with a proper bed. The best bedchamber that the heist is sent to comes first, then other rooms on its way. A room with a way straight into the open has one only if there would be fewer than two without it, and one with an open window never. The bats hang from a bar on two chains under the ceiling, as near to their bed as there is room for, clear of the walls, the open doors, the lamps, and anything over 1 m tall. The owls sit on the covers of their beds, their heads on one side.
- **Curtains** (`src/props/curtains.ts`): red velvet over every window of those rooms, 5 cm apart in the middle, for a line of daylight. They are props, so they are lit where they hang; nobody bumps into them. `isCurtained` on a window lets 5% of its light into the room (`ASLEEP.letsIn`), and the line of sun in place of a shaft.
- **Nothing burns there** (`createSnuffed`): no candle and no torch, not even once the castle's lights are all lit again, and a fire is banked to 30%.
- **Light by day** (`DAY_INDOORS`, `castleLight.ts`): in these castles, while the sun is up, 2.6 times as much of the sky's light is let in by the windows. It is the one number for it.
- **Dark** (`ASLEEP.dark`): of all the light that gets into such a room, by its doors too, 22% is left. The sun falls in as a line: `curtainsInTheSun` hangs the cloths in the sun's own map of the glass, for furniture casts no shadow. Where the castle's own walls stand in the sun's way outside, the line is there all the same, as every window's shaft is.
- **By the bedside** (`isAsleep`, `writeAsk.ts`): the last round's first stop is the best bedchamber, for the bishop's hat on its vanity, or in Owlscar for the hourglass of diamond dust (`loot.ts`). In Belfry Crag whoever has just been sprung goes there: Bat, past his own jailers. Of seeds 1 to 24, 22 have it, each with somebody asleep there; in the other 2 the castle has no space for that room. Of Owlscar's seeds 1 to 16, 14 have it with an owl in the bed.
- **In the briefing** *They’re all asleep, until the bell at dusk* is told over one of the bats, upside down on his bar, by the shot that Bearbridge has of its bears (`shotOfSleeper`): two strangers crept by, and one of them never knew where to look.
- **Bat's swoop is never in such a room** (`findHall`), for its candles would light it.
- **What is said** (`BY_DAY`, `src/narrator/crew.ts`): by day nobody of the crew speaks of the night.
- Without a heist, the plan, the furniture and the windows are the same as in a castle where nobody sleeps.

## Waking them
They are the gaoler of [heist/jail.md](heist/jail.md) (*A gaoler who can be woken*) in another place: `createGaoler` with a way of sleeping, `HOW_ASLEEP` in `src/guards/gaoler.ts`.

| `how` | Asleep | Disturbed | Awake |
|---|---|---|---|
| `seated` | on a stool, head on the table | his own movement | sits up |
| `lying` (the owls, in bed) | as their house drops off when it is knocked down: an owl sits, a mouse is on their back | turns to and fro | gets up beside themselves, and drops off again |
| `curled` (the goose of Goosemere, `src/castle/sittingGoose.ts`) | on a cushion, her head under her wing | lifts her head a little way | looks about her |
| `onBack` (mice) | on their back in a very small bed | turns to and fro | never |
| `inBed` (bears) | on their front on the covers, chin over the foot of the bed | turns to and fro | sits up in it, legs under the covers |
| `hanging` (bats) | from the bar, by one foot | swings to and fro | hangs awake |

A run is heard from 9 m and a walk from 3.5 m; creeping never, and nobody through a wall: whoever is told *He stirs* is to be able to see who. A crash near by counts too (`heist-noise`), through walls as well. Fox says so of each of them as one comes into their room: *This one sleeps lightly. So nobody runs.*, or where the sun comes in, *Asleep. So nobody runs, and nobody steps in that line of sun.* They stir first, and if it goes on they wake for 9 s; if they see anybody then, it takes 12 s off the countdown. In their own room, to 7 m, they see whoever stands, whatever furniture is between, and whoever crouches behind it they don't. 
**Daylight wakes them too** (`stirCurtains`, `lightSleeper.ts`): whoever moves within 75 cm of a drawn curtain, creeping or not, brushes it; it swings for 1.6 s, the day blazes in, and that rouses them. One touch has them stir, and more of them wake. It is told once: *Mind the curtains. It is the day that wakes this one.*

**The line of sun wakes them** (`SUNBEAM`, `isInSun`, `sunBetween`): whoever goes through the line that falls in between the curtains, creeping or not, makes it flicker. Through it once is nothing, and is told once: *Not through the line of sun. This one feels it flicker.* Twice has them stir (*He stirs. That was the light on him. We keep out of it.*, as for a curtain), and standing in it wakes them. It is drawn as it counts (`lineOfSun`): lit air down from the curtains and a stripe on the floor, as far as the room's wall, flickering while somebody is in it. The lit air fades for an eye close beside it, for it is not to cut a picture in two. It is over one's head by the window, in one's way further in, and in the floor beyond. The sun is on one side of the castle only, so in Belfry Crag's afternoon 15 of 20 castles have a sleeper's room with one, and in 4 of those it is the room that the heist is sent to. Under cloud, as in Owlscar's snow, there is none.

Their snoring is heard from as far as the gaoler's. `asleepIn(dressed)` in `src/guards/live.ts` is who they are, for whoever wants to listen to them or wake them.

## Until spring
Bearbridge, in winter at dusk: `household: 'asleep until spring'` in a recipe. The same rooms, curtains, dark and waking as above, but for these:

- **On their own beds** (`onBed`, `sleepers.ts`), the widest in the room: a bear lies the wrong way round on his front, so that his face is what is seen from the door. Three in 37 of seeds 1 to 40, two in the others.
- **It is not the day that wakes them.** Their curtains can be brushed past.
- **Put up for the winter** (`putUpForWinter`, `src/castle/furnish.ts`): a dust sheet over every trestle table, with whatever was left standing making lumps in it (`src/props/tables.ts`), and no candles on them; honey pots in rows of seven, five or three with another row on top (`src/props/honeyPots.ts`, sized in `src/potsFitting.ts`), one in the larder and up to four where they are before the eyes of whoever goes by (`aheadOf`): on a wall ahead of a way and square to it, first on the ways that have none yet, and never by a bridge, whose lever wants the wall. Of seeds 1 to 24 all have some on somebody's way, and two ways in three go by one; and by each bed an empty pot with the spoon in it (`potBy`).
- **Something says so on every way** (`src/castle/winterSeen.ts`): honey or a dust sheet in sight of whoever comes in at one of its doors, ahead of them or close beside it. Where the honey and the tables leave a way with none, a sheet goes over something that stands or hangs there already (a globe, a dresser, a stable’s cart, a painting that is not of a portrait gallery), or else a chair under one is stood by the wall. All are put where they will still be when the doors and levers are in. Of seeds 1 to 40 not one of 235 ways has nothing. No room is named by what is under a sheet (`nameRooms`), but for a long table. The rugs stay down: directions go by them.
- **Its lamps are mostly out** (`src/castle/shutUp.ts`): night lights are left along the ways, as few as leave no place on them further than 8 m from one that had a lamp so near, and none in the other rooms; so the lights show the way as well. That is about half of the lamps. Fires are out but for their embers (`EMBERS`, `snuffed.ts`): a cold hearth, with a few red spots under burnt logs, and neither flame, lamp nor crackle; only one in a guard room burns on (`watchIn`), for whoever is up, and none of seeds 1 to 24 has that. No table has a candle, and nobody's hall is candlelit, so Bat has no swoop there. It is one answer, `burnsLowIn`, for the flames, the light on the stone and the guards' eyes, and what is out from the start is out again when the castle's lights are all lit anew. The snow lends its own light: twice as much of the evening is let in by the windows (`SNOW_INDOORS`, `castleLight.ts`).
- **In the briefing** the last line, how long there is, is told over a shot of one of them asleep (`shotOfSleeper`, `src/heist/scenes/lootShots.ts`), as Goosemere's is over its geese.
- **As the plan is blown all of them wake** (`wakeAll`, `src/guards/live.ts`), in any castle that has sleepers, and Fox says nothing then of each. Whoever has the crew by the collar in such a castle has just got up: no helmet, no halberd, only his lantern.
- **What Fox says** of one: `BEAR_SAYS` (`lightSleeper.ts`).

## By night
Mousehold: `household: 'asleep by night'`. *"Small castle, small beds, good silver."* It is the first castle of all, so its sleepers are there to be smiled at, and to teach nothing yet: nothing wakes them.

- **Every bed in it is very small** (`makeBedsSmall`, `src/castle/furnish.ts`): 60% of its size (`SMALL_BED`), four-posters too, where it stood, with its head to the wall.
- **In two or three of them a mouse of the usual size** (`onBack`, `sleepers.ts`), on his back in his nightcap (`src/props/nightcap.ts`), his feet over the end.
- **A night light by each** (`src/props/nightLight.ts`), a stub of candle on a stool: the one thing that burns there. The curtains are drawn as in the others.
- **What Fox says** (`MOUSE_SAYS`): *Fast asleep, and nothing wakes him. Look at the size of that bed.*, and of one who hears a run, *He turns over, and that is all he does.*
- **In the briefing** the last line is told over one of them, as over Bearbridge's bears.
- **Not there yet:** the kitchen that gets up to bake is heard as the time runs out, and not seen.

## Putting one somewhere else
Give it to what `make` returns in `src/castle/features/sleepers.ts`, in `asleep`:

```ts
{ room, at: [x, y, z], facing, how: 'lying' }
```

`isGuest: true` is one of the family and no guard: without a halberd, and nothing wakes them (Foxhall's cousin, [STRONGROOM.md](STRONGROOM.md)). `at` is in plan coordinates, its `z` the height of what they lie on, and `facing` the way they face, anticlockwise from the plan's x. Drawing, snoring and waking come with it, for any house that has a guard's model. The curtains and the dark are of a room in `drawn` there, and nobody else needs them.

**The guards who nod off** in any house are not of these: see [heist/rounds.md](heist/rounds.md) and `src/heist/dozing.ts`.

## Checks
- `test/asleep.test.ts`: how each stirs, wakes and drops off, and that each house has the movements; three castles by day, and the same castles otherwise.
- `test/shutUp.test.ts`: which lamps burn in a house shut up, and that the drawing and the guards agree on it.
- `test/untilSpring.test.ts`: the bears on their beds, all up as the plan is blown, the shot of one, and three castles put up for the winter, with something that says so on every way.
- `node test/browser/asleep.ts [folder] [owlscar]`, in Belfry Crag or there: in the page, whoever creeps is not heard, whoever runs costs 12 s, a curtain brushed past or the line of sun has one stir, and he sees whoever stands in his room but nobody who crouches behind his bed.

## Playtests
Four strangers in Belfry Crag by day (2026-12-28), each as Bat on the way to what lay by the bed, which was a pair of earrings then. Two set out from the jail and ran out of time on the way, without seeing a sleeper; two began a room away and took them.

- **Dark and day read at once.** From the corridor the bedchamber was "a black hole with one white slash of light across it": "someone has shut the day out". Both knew the bat for asleep, and that it is the household that sleeps by day.
- **Nobody had been told that they could wake one:** it was said once in a heist, and the gaoler had used it up. Now it is said of each.
- **"I did not know what I had done wrong":** he stirred for the light on him, and was said only to stir. Now the light is named.
- **"Waking him doesn't matter":** the furniture hid them from him from three quarters of the floor in most of these rooms. Now he sees whoever stands there.
- **"He's awake!" with nobody in sight:** a sleeper heard them through a wall. Now none does.
- **The light looked like "a pane of glass or a sail"** to one. Its edges are soft now.
- **"The night has arrived"** was said in broad day.
- **Not done:** a lever by the vanity that does nothing for them there; the curtains cannot be drawn by hand.
