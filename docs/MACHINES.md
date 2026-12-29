# Machines

Castles have working machinery (Ed, 2026-12-27, [#263](https://github.com/edsaperia/castle/issues/263): "clocktowers, water mills, machinery that drives things like drawbridges, plumbing, chimneys, etc"). A machine is a list of **parts**, and which of them drives which, from a source (a weight, water, a fire) to what it works. It is there whether or not anybody plays with it, and one can follow it from room to room by eye.

Ed's rule holds for every part: "A game is elegant when features or mechanics are re-used, and inelegant when there's a feature or mechanic that's only used once." A kind of part is used in at least two castles, and what a machine works is what the castle has already.

## A part (`src/machines/machine.ts`)

| | |
|---|---|
| `id`, `kind` | its name in its machine, and one of `PART_KINDS`, each of which **gives** one thing: turning, pulling, water, heat, smoke or sound |
| `room`, `at`, `yaw`, `size` | its room (null in the open), its middle, the way it faces and how large it is, in the drawing's coordinates |
| `by`, `needs` | the parts that drive it, and what it wants of them. It goes only while **all** of them go |
| `after` | seconds until it answers: so a change runs along the machine, and can be followed |
| `gives` | what it gives, where that is not what its kind gives: a drum that a weight pulls round gives turning |
| `reach` | how far what it moves goes: a weight down, a rope up, the arm of a pulley or an axle |
| `rate` | how far it moves in a second: radians, one way or the other |
| `to` | for a rope, a chain or a pipe: where it comes from. `at` is its end |
| `ends`, `back` | it moves from 0 to 1 and stays: a bridge, a basin. With `back` it goes back when nothing drives it |
| `rests` | with `ends`: it goes to and fro between them for as long as it is driven, waiting so many seconds at each: a dumb waiter, a lift |
| `fault` | why it does not go: *missing*, *broken*, *jammed* or *shut* |

`machineRefusals` says what is wrong with a machine as written; a castle is not made with one that it refuses.

## Going (`src/machines/run.ts`)

`startMachine` gives a machine as one finds it: all that nothing stops has been going all along. Then `mend(id)`, `fail(id, fault)` and `tick(seconds)`, and to read: `stateOf` (*going*, *still*, *broken*, *shut*), `movedOf`, `speedOf` and `happenings` (*goes*, *rests*, *mended*, *fails*, *there*, *back*, *rings*), numbered, for sounds. `ring(bell)` strikes a bell, whoever does it, and `rungAgo` says how long since. `put(id, moved)` sets where a part has got to.

- **A puzzle** finds the castle's machines with `machinesInPlay(castle.dressed)` (`live.ts`), and what is wrong with them with `outOfOrder(runs)`: the part, its room and its fault. It plays its own game there and calls `mend`. The machine does the rest.
- **What a machine works** is a part of the kind `works`, whose `what` names it. Whoever draws that thing reads `movedOf`, from 0 to 1.

## In a castle

The recipe's `machine` asks for one by name, or for `all` (`&machine=clock` in the address). The feature `machines` lays it as the castle is dressed (`dressed.machines`), and its view keeps it going and draws it.

**A new machine:** a file in `src/castle/machines/` with a `MachineMaker`, whose `make` gets the castle as every feature does and gives the parts, or nothing where there is no space; and one line in `makers.ts`. What it does by itself besides going round, such as striking the hour, is its `tends`.

Its view puts what moves in its place by hand (`placeByHand`), for the castle's objects are otherwise kept where they were built.

**A new kind of part's shape:** its geometry in `src/props/`, and one line in `src/castle/machines/drawn.ts`: an object about the part's middle, and `show(moved, run)`, which is called only while it moves and can be seen; one that looks otherwise for another reason says for what in `follows(run)`. The shapes there are: cog, shaft, drum, pulley, weight, pendulum and a clock's face with its hands (`src/props/machineParts.ts`), all with teeth of one size, so that any two cogs meet: `meshedTurn` gives a wheel's `starts` for its teeth to stand in another's gaps.

It is made after the doors, the entrances, the furniture and the garden, so it can read where all those are (`castle.made`).

**What stands on the floor** is best a piece of furniture, as the clock's frame is (`src/furnitureFitting.ts`, and `wantsOf` in `src/castle/chambers.ts`): then the room keeps clear of it, people walk round it, and it is lit like the rest. The machine reads where it was put.

**What is heard:** `src/machines/ears.ts`: a pendulum in its room, a bell all over the castle, a treadwheel and its chain, a mill's axle, shoe and hoist, a lift's rope and its floor, and a bridge or a grille as it comes to its end. They are sounds that the castle has already, played lower: a bridge lands as a sack and a stone do, and a grille falls as armour does. What goes on without a break, as millstones and the water at a wheel's foot do, is a loop of the world's sounds, as loud as its part goes (`src/castle/toHear.ts`). **What hides a noise** (`cover.ts`, one rule for all): for 2 s after a bell's stroke a noise carries a quarter as far, anywhere; within 6 m of a treadwheel that turns, half as far, within 12 m of a water wheel, a third, and within 14 m of millstones, a quarter. The gaoler and the guards of a scene hear by that. In a scene past the guards nobody hears whoever walks or runs while a bell does so.

## The clock

Belfry Crag has it (`machine: 'clock'`), and any castle with a great tower as its grand feature could. `src/castle/machines/clock.ts` lays it, `src/machines/clock.ts` strikes it.

*Weight → pulley → drum → great wheel → second wheel → crown wheel → pendulum*, in an iron frame at the foot of the bell tower; and from the second wheel a shaft down behind the plate and under it, Mouse's train that lies flat on the plate, a shaft from under that up past the bells, and one across to the *hands* outside. The tower's three bells are its own (`bells.ts`).

- **The face** is chosen before the windows (`src/castle/clockFace.ts`): on the tower's highest two storeys, on the side that whoever comes to the gate sees best. There is no window behind it.
- **The hour** is that of the castle's sky as one comes, and goes four times as fast as a watch: an hour of the clock is 15 minutes. So in a heist one sees the minute hand move and hears a quarter every 3¾ minutes: two small bells for each quarter gone, and the great bell for the hours.
- **`untilItStrikes`** says how many seconds until then, and `hastenTo` puts the clock on to strike a quarter in so many. The first scene past the guards does so, to give the chance ([minigames/evade.md](minigames/evade.md)).
- **Blown,** it is the great bell that tolls, where the castle has a clock.
- **For Mouse:** her clockwork ([minigames/cogs.md](minigames/cogs.md)) lies on the frame's plate, as one part of the clock, the *going train* (`src/castle/machines/clockTrain.ts`, drawn by `drawnTrain.ts`): the works that `layWorks` makes for the castle's seed, whole and turning for anybody who walks by. In a heist with a scene past the guards (`src/heist/clockwork.ts`) its cogs lie beside it from the start: the pendulum goes on, and the hands and the bells stand still. She mends it, it goes on with the cogs where she put them, the picture goes up along the shaft, and it strikes the next quarter. If she leaves it, it stays still, and hides nobody.
- **It is mended first.** The castle is built with a stop of hers in the bell tower in the first round, before the jail (`writeAsk.ts`), so that round always has three beats. Of seeds 1 to 40, 37 have it to mend; the other three have no great tower.
- **For Bat:** `dressed.bells` has the bells, their beams and their ropes; `ring` swings a bell, sounds it and hides a noise.
- **For Fox:** `dressed.clockFace` has the middle, the way it faces and the radius; `movedOf('hands')` is the hour, so the minute hand is at that share of a turn.
- **The bells** are cast in `src/props/bell.ts`, the shot's small one too.
- Of seeds 1 to 40, 37 have it. Three have no great tower.

## The water

Shapes in `src/props/waterWorks.ts`: a **water wheel**, a **sluice** with its windlass, a **tank** (a `basin`), an **upright pipe** and a **panel** of pipes over carved squares, one piece of which can be out of its place. All are copper (Ed, 2026-12-27: "make them pretty copper ones, maybe with a bit of green on them"), from `src/props/copperWork.ts`: runs and bends of pipe, turned collars, goose's feet to hold them, rivets, and a goose's head. The fountain is the garden's own (`isFed` in `garden.ts`); the machine draws its water, and a copper goose that sings it out.

- **Waterworks** (`waterworks.ts`, Goosemere): tank upstairs → pipe → panel of pipes in the cloister's walk → the fountain in the cloister's garden, or a copper goose who sits under the panel, the pipe in her back, and lets the water fall from her beak into a copper bowl. Which of the two it is goes by how the pipes on the panel are turned (`pipeWall.ts`): each is a piece of its own, with a round glass that is blue while water is in it. They run to the fountain until Mouse turns them ([minigames/pipes.md](minigames/pipes.md)); without a heist too. With no water the fountain's basin sinks. In a small garden, under 4 cells, there is no fountain and none of this; in some there is no wall free for the panel or the tank, and the fountain goes by itself. It has no drain: with doors, barrels and wine racks, no cellar has a free wall and floor for a sluice.
- **The mill** (`mill.ts`, Bearbridge): a sluice lets the river on to a wheel 7 m across against the wall of a room on the bank. Its axle comes in and turns a **pit wheel**, whose 24 pegs turn a lantern pinion of 9 staves on an **upright shaft**; that turns the **millstones** on their frame, and works a **sack hoist** (`src/props/millWorks.ts`). In a heist its room is laid out for it, as a stop of Dog's ([CRITICAL_ROUTE.md](CRITICAL_ROUTE.md#the-mill)): 79 of 80 heists' castles have all of it. In any other castle `millPlace.ts` chooses one from the plan alone that has space. Either way nothing is stood where the works are, and it has torches.
- **The mill is heard:** the stones rumble, through walls too, the shoe clacks against the shaft three times a turn, the wheel splashes and its axle groans, and the hoist creaks and sets its sack down. **Shut the hand wheel** (`run.fail('hand wheel', 'shut')`) and within two seconds it all stops, part by part, and so does what it hid; `mend` winds it up again. Dog does that in *the sluice* ([minigames/sluice.md](minigames/sluice.md)).
- **The hand wheel** stands on the floor beside the stones, on the sluice's side where there is floor for it and else on the other. Its chain goes up over a pulley and out through the wall, down to the sluice. In all of the 8 castles that have a mill there is floor for it, and for whoever hauls on it; the mill keeps that clear.
- **The wet cellar** (`src/castle/wetCellar.ts`; `wetCellar: 1`, `&wet=1`): what stands before Bearbridge's vault ([STRONGROOM.md](STRONGROOM.md), *Bearbridge's, behind the water*; [#407](https://github.com/edsaperia/castle/issues/407)). A straight stair goes down from the mill's own room, or from a chamber near it that gives up a corner (`digWetCellar`, `underground.ts`), to a bare cellar of two cells, 4 m down. While the sluice lets the river in, its water stands there as high as the river, half way up the stair, and nobody wades: from the stair's head, by torchlight, one sees the top of a drowned doorway over it. It is a part of the mill, `standing water`. With the sluice shut it runs off in 14 s, a step at a time, and one can go down; `mend` lets it in again. As Dog stops the mill the picture goes on from the stones to that. `strongroom: 'mill'` asks for it and the vault behind it together, as Bearbridge does. Of its seeds 1 to 20, 19 have space, 7 of them with the stair in the mill itself, 6 within 15 m of it and 6 within 28 m.
- **A mill's room has a timber ceiling,** for a vault's pillars would stand in the frame.
- **The hoist's hook can be bare** (`run.bare('sack hoist', true)`): the sack then stands further in, for somebody else to go up.
- **The still wheel is a way up:** `wheelHolds(run)` (`src/castle/machines/wheelHolds.ts`) gives its paddles as holds for a climb, the lowest first, from the water to 4.1 m over the floor inside; none while it turns.

**The rooms they want,** to be asked for in the plan: a cloister with a garden of 3 cells by 3; and beside its walk, under it, a sluice room of 4 cells by the moat with nothing stored in it. The mill has its own (below).

### The guard goes up with the hoist

The second use of [the wheel that stopped](#the-wheel-that-stopped): a guard goes to see why something has stopped, and it takes him along. `src/minigames/hoist/`, `hoist` in the heist's list. **Rough.** Nobody can lean on the millstones, 2.3 m up on their frame; so it is the hoist's rope that he hangs on.

- **The button** hauls the hand wheel in, and lets it go. While it is let go the sluice is down and the mill stands; hauled in, the river turns it all. Either takes the machine's own two seconds to reach the hoist.
- **What he does** (`hoist.ts`, plain data): he wonders, comes, and looks up, looks round or steps up to it, in an order that is never the same; the very first time only one of them, so that he is on the rope in some five seconds. Then his lantern and halberd go down on the floor and he hangs on the rope with all his weight (`hauls`), always longer than the river takes to come (`HAULS_FOR`).
- **Up he goes** (`dangles`) if it goes while he has hold of it; what counts is the machine, not the button, so she can haul a little before. **Let go while he is high** (`HIGH`), and it leaves him there. When is read from him alone: he holds tight, his knees round the rope, and he kicks for just as long as letting go would leave him up there (`isKicking`). The river takes its two seconds to stop, too, and the hoist turns faster each round.
- **Otherwise:** hauled too soon, it only goes again, he thinks. Let go too low, he drops off and sits there. Never let go, it lets him down again. Nobody is caught.
- **After it** he hangs there for as long as the mill stands, which it does: the fact is the sluice's, `mill stopped`.
- **Where** (`place.ts`): where the sluice has a place for her, he has floor by the rope, and somewhere sees them both, him from the floor to the top. 19 of Bearbridge's heists 1 to 22 have it, the rest the sluice.
- **To play:** `?minigame=hoist&castle=bearbridge&seed=1&heist&tavern=no`.

## The treadwheel (`treadwheel`)

A wheel 3 m across with one of the house's guards walking in it, in the open in the gate hall, beside the line in from the gate. Its drum winds a chain that goes up over everybody's heads to a pulley on the wall over the gate, for the drawbridge, and along to a second, for the portcullis.

- **Where** (`src/castle/machines/wheelPlace.ts`): the hall's middle row, one cell to the left or right of the gate, wherever none of the castle's ways goes. In Houndsmoor's castles that is 43 of 45, and the campaign's Houndsmoor asks for it. Nothing is stood there, and no banner or chandelier hangs in its cell or in the chain's way.
- **The wheel** (`src/props/treadwheel.ts`) has spokes on one side alone, so that one sees who is in it and can get in. Its drum is loose on the axle, and held to it by a catch until all the chain is out. Then the wheel turns by itself, and the catch clacks over its teeth.
- **The guard** (`wheel guard`, `src/castle/features/wheelGuard.ts`) walks as fast as it turns, by the movement `treads`, with his halberd and his lantern on the floor behind. When it stops he gets out to look ([GUARDS.md](GUARDS.md), *The guard in the wheel*).
- **What it works** is the front gate's own: the drawbridge (`src/props/drawbridge.ts`) and both portcullises, which the entrance's stone and the doors leave out in such a castle. 1 is the bridge down and the grilles up, which is how one finds them; at 0 the bridge stands up before the arch.
- **What is solid** (`gateWorks.ts`): the wheel on its trestles, and the bridge's deck. Each grille shuts its way while it is not up, and nobody is let on to the bridge's place while it is not down. The moat can be waded, so what keeps the castle shut is the grilles.

### The gate found shut

In a heist whose Dog is locked up in a castle with this wheel, which is Houndsmoor, the bridge is down in the first round, and whoever leaves then can leave by it. As they go deeper it has been wound up for the night: the grilles are down, and nobody is in the wheel (`comes`, in `src/minigames/standing.ts`). Her first work once she is out is to have the bridge down again, for their way out: by the guard who is at it still (below), or where there is no room for that, by walking it down herself.

- **The ask** (`src/heist/writeAsk.ts`): the beat that she has as she is sprung is a stop in the gate hall.
- **The minigame, where nobody is at it** (`src/minigames/wheel/`, `wheel` in the heist's list): she gets in and walks, by the button or the stick, and the castle's own machine does the rest. The bridge is hard to start. From a quarter of the way down it pulls, more and more, and she has to ease off: let go, and she digs in. Set down slowly it lands *softly*; quicker, *heavily*, with a thump; and past a pace of 2.6 it runs away with her, tumbling, and lands *with a bang*, which is a noise and leaves her sitting there, dizzy. The last of the way pulls hardest. It always comes down, so nobody is stuck. The meter is how near it is to running away. The first of it only asked for the button to be held for 11 s; a fresh player called that thin. Its numbers are in `wheel.ts`, and none has been ruled on by Ed.
- **A crash brings somebody** (`visit.ts`, `comesBy.ts`; a stranger asked for it, for it had cost next to nothing). One of the house comes in by the nearest door of the hall that leads on indoors, looks at the bridge and then at the wheel, and goes, in 8 to 15 s by how far it is. She sits in it and keeps still till he has gone: the countdown runs. If she stirs, by the button or the stick pressed anew, the wheel creaks: the first time he looks again for 2.6 s, and the second he has her, as past the guards (`evade/caught.ts`): led off where one of the others can come for her, and else held up by the scarf, 6 s the worse. Where no way in is clear, nobody comes, and she sits there dizzy for 5 s.
- **How it is shut** (`setGate`): the run stands as if nobody had been in the wheel all along (`standWith`), so everything that has ends is at its near one. `gateWorks.ts` keeps it solid, as it always does.
- **What it leaves:** the way out, and a link on the plan for whoever has the last beat (`opens`, in what a game gives the heist).
- **Whoever leaves before she has walked it** has it opened for them: its guard is back in it.
- **By itself:** `?minigame=wheel`, in any castle with the wheel.
- **Its ways go round it:** where two of the castle's ways would take both cells it can stand in, those through one of them go round (`walkRound`, `src/castle/askedRooms.ts`). So Houndsmoor's seeds 1 to 20 all have it.

### The wheel that stopped

A guard is winding the bridge up for the night, and it is half up as they come to it. Dog is behind the wheel and has hold of it, so that it stops; he gets out to see why; and in the end he lets the bridge down himself, by his own running. `src/minigames/stopped/`, `stopped` in the heist's list, before `wheel`.

- **First the bridge is seen,** going up, until she takes hold or 1.4 s have gone: that is what it is about.
- **What he does** (`stopped.ts`, plain data): he wonders in the wheel, gets out, and then looks at it, smells it, or tries it with a foot, in an order that is never the same. At last he lays his lantern and halberd on the floor, climbs in with empty paws and pushes with all he has.
- **The button** holds it and lets go of it. Let go as he pushes, it whips round under him, its catch jumps, and the bridge's own weight has it (`pace` of the machine's run, below 0 and then above): he turns and runs, and it is down.
- **When to let go is read from him alone:** his things on the floor, then how he leans. No light and no word says it. The first round's first push is slow, 3.6 s, for a stranger to see it come; after that 2.4 s, and less each round (`HEAVES`). From the second round he may first only tread at it, upright, once or twice, and step back to think: let go then, and it is too soon.
- **Too soon,** the wheel only gives a turn; it goes again, he thinks, takes his things and winds on. He is slower to leave it each time after. **Too late,** he gives it up and looks at it again. Nobody is caught, and nothing is lost but time.
- **Where he falls** he stays, asleep in his wheel, his lantern and halberd before it.
- **Room** (`hasRoom`): for her behind the wheel, for his things, and for the eye over her shoulder, with no pillar between. Without it she walks the bridge down.
- **Left before it is down,** it is opened for whoever leaves, as it is for her walk.
- **By itself:** `?minigame=stopped`.

## A floor that carries

A lift, a sack hoist and a waiter have one floor between them, which takes whoever stands on it.

- **`createRide(seconds)`** (`src/machines/ride.ts`) says when it goes, as plain data. Step on, and after 1.1 s it goes to its other end. Wait 0.8 s at a door of it, and it comes. There is nothing to press. It stops over somebody's head, and wherever its drive is out of order.
- **`withCarriers(level, carriers)`** (`src/castle/carriers.ts`) puts such floors in a level: the boards, their underside, rails on the closed sides, a door at each end that is open only while the floor is there, and a gate at the head while it is not. The player's movement knows nothing of them: a paw is lifted by what rises under it, as on a step.
- **A machine that has one** gives a `Carrier` (where, how far up, half its side, its doors) in `carriersIn`, and moves its parts with it in `moveCarriers` (both in `src/castle/machines/lift.ts`), which the page calls before the player's own step.
- **The camera** (`src/castle/rideShot.ts`) stands beside the way while such a floor takes the player along it: in one place, about half way up, that sees them for most of it, turning after them. It goes out there and back in 1.3 s. Where no place sees enough, it stays behind them, as it does in first person and while aiming.

## The lift (`lift`)

Owlscar has it, up the open middle of its stairwell: *weight → far wheel → wheel → lift*. A floor of boards with rails, hung by four ropes from a ring (nothing stands over the rails, where the camera looks through), on a rope over two small wheels on a beam under the vault, and a lead weight on the rope's other end that goes down as it goes up, at 1.1 m a second.

- **Where** (`liftPlace.ts`, from the plan alone): one gets in on the bottom floor, on the side away from the first steps, and out by a deck laid beside the topmost landing. The stairs, the lamps and the machine all read it there. No chandelier hangs in such a stairwell: it has torches in its place.
- **At most 0.2 m a picture,** so that on a page that stutters nobody is left standing under a floor that went too far at once.
- **Out of order,** it stands where it is: `run.fail('wheel', 'jammed')`, and `mend`.
- **The star clock turns its wheel** (`isDriven`): while that stands, so does the lift.
- In 20 of 20 heists' Owlscars.

### The lift found stuck

In a heist the star clock has stopped, and the lift stands at its head and comes to nobody. Mouse sets it going, and it comes down for whoever is next: that is the link (`src/heist/liftLink.ts`).

- **The ask** (`stairwellFor`, `writeAsk.ts`): with a lift, the way up the stairwell is Dog's, or else Fox's, never Mouse's, and does not begin a round.
- **Mouse's scene** (a beat of the kind `mend`) is put in before that one, between two scenes of others where there is such a place (`comesBefore`). It begins no more than 40 m from the clock (`endOfWay`), for a long walk with nothing on it is dull; where she goes on from a scene of her own she walks all of it, by the shortest stair. On the deck she plays the clockwork, round 3, on the clock's own shelf. Then the picture goes to the lift as it sinks (`callLift`).
- **The clock strikes** as whoever it was sent for comes up.
- **For whoever rides,** the plan's way is still by the stairs, for the graph knows no lift. The words send them to it once it goes (`lineAtLift`), and the guide picks up the way at the top.
- **Left undone,** the lift stays where it is, and there are the stairs, in most of these castles with a guard on the landing ([heist/guards.md](heist/guards.md), *The guard on the landing*).
- **How often:** 18 of heists 1 to 20. In the other two, which are one castle, the rider's own room had nothing to tell it by, and so the lift goes as ever. It costs the plan some 30 ms.

## The star clock (`star clock`)

At the head of the lift, on the wall of the deck there, which is kept free of windows, torches and paintings for it (`isAtLiftHead`); and it comes with the lift. Any castle with a stairwell can ask for it by itself, and then it hangs on the wall that is best seen.

- **It is the tower clock again, small:** *weight → drum → great wheel → second wheel → crown wheel → pendulum*, and from the second wheel the *hands*, with the shapes that the tower's has. New is only the plate of stars in its dial, which goes round once in twelve hours.
- **Beside a lift it has Mouse's train** on a shelf under it, as the tower's has on its frame, and from there shafts go up and across to the lift's wheel. The hands go by that train too.
- **It strikes as the tower's does,** by the same rule (`strikes`), on three small bells like the kitchen's dinner bell: they swing as that does, and hide only a noise made within 10 m.
- The scenes past the guards and the toll of a blown heist go by a clock that all the castle hears, which is the tower's (`clockAmong`).
- In 20 of 20 heists' Owlscars.

## The great spit (`spit`)

Mousehold has it (`machine: 'spit'`), in the great kitchen that its heist goes to. It fills a wall, and all it roasts is one small piece of cheese.

*Kitchen fire → flue → fan → small cog → great cog*, and from that two ways: *spit chain → spit wheel → great spit*; and *waiter rope → winder → dumb waiter*, which goes up into the hall over the kitchen, waits there, and comes down again for as long as the fan turns. Each time it is up it rings the *dinner bell* in the hall (`ringsForDinner`), which is a small bell: it is heard a room or two away, and hides only a noise made within 10 m of it. The *lever* on the breast leans out, and over towards whoever pulls it; it stays as it was left.

- **Where** (`src/castle/machines/spitPlace.ts`): on two walls chosen from the plan alone, before windows, lamps and furniture. Both are clear of every doorway and of the ways between them. The hearth is on the one that whoever comes in sees best, near the waiter; the waiter's is one that the kitchen and the hall both have, one over the other. The wheels are laid the other way round where the waiter is to the left.
- **Of seeds 1 to 40** all have the spit, and 24 have the waiter. In the others the hall is not over the kitchen, or a doorway is beside each wall that they share.
- **The hearth** is the kitchen's own piece of furniture in a larger design, *Great spit* (`src/props/kitchen.ts`), so that it is lit, solid and known to the heist as *the big hearth*. It goes up to the ceiling, which is of timber there and not a vault.
- **Its sizes** are in `src/spitMeasures.ts`: one side of a cell is 3.4 m, and its piers leave 2.6 m.
- **In a heist it is found shut** (`src/machines/levers.ts`, as any machine with a `lever`): what drives the lever, here the flue, is shut, and the waiter is below. Whoever has the kitchen's scene comes within 1.4 m of the lever, and drags it over by its button, *Pull* ([DEEDS.md](DEEDS.md)); anybody else has to go right up to it, within 0.95 m (`src/heist/leverScene.ts`): up they jump to its knob and dangle there, it is stiff, a few kicks, and over it goes with their weight. Then they look on as it all goes, wheel by wheel. Last is seen what it is all for, if that is on another wall: the dinner's lift, as it begins to rise. It takes some 6 seconds, with nothing more to press; broken off, it is thrown all the same. Dinner is up in the hall some 10 seconds later. The scene knows nothing of the spit: it is for any lever that leans out from a wall, by `knobOf`. Another go shuts it again; without a heist it goes. In some heists somebody in the hall waits for it ([heist/guards.md](heist/guards.md), *A dinner sent up*).
- **What is heard** (`ears.ts`): a tooth's click for each quarter turn of the spit, the waiter's rope as it goes, its tray set down at each end, and the bell.
- **What is on a part** can be taken off it for a scene that has it in hand (`bare` of a `MachineRun`): the waiter's cover, and the cheese from the spit. The cover is large enough for Mouse, who goes up under it in some heists ([heist/guards.md](heist/guards.md), *A dinner sent up*).
- **In the hall** a ledge before the hatch is laid for one: a plate, a knife and fork, and a mug. It is there from the first round, before anybody waits at it. No long table lies in that cell (`furnish.ts`).
- **While the flue is shut** the fire has no draught: it burns down to some two fifths of its height and its light (`hearthFire.ts`), and its smoke comes out under the breast, goes up its front and spreads under the ceiling (`smoke.ts`). So the kitchen is darker, for the guards' eyes too (`src/guards/howLit.ts`), and what is wrong is to be seen before the lever is. Once it is opened the fire flares up within 2 seconds and the smoke clears. Both are any machine's with a fire and a flue. How low a fire burns is kept with which candles are out (`burn` and `shareOf` in `src/castle/snuffed.ts`).
- **From outside** the kitchen's chimney tells of it: it smokes well while the flue draws, and only a little while it is shut ([CASTLE.md](CASTLE.md), *The kitchen's chimney*).

## Tests

`test/carriers.test.ts`: a floor that carries: ridden up and down, called, its rails, doors and gate, and that it stops over a head.

`test/lift.test.ts`, in four Owlscars: the lift ridden up, off by the deck and down again by whoever walks as the player does; that it meets no stone; what is heard of it; and that the star clock goes, hangs on a clear wall, and hides a noise made near it.

`test/wheelStopped.test.ts`: the guard and his wheel: that the bridge comes down whenever she lets go as he pushes, half a second late too, and at no other time.

`test/gateShut.test.ts`: the gate found shut, in two of Houndsmoor's heists. `test/browser/gateShut.ts` plays one of them up to it on the built page.

`test/greatSpit.test.ts`: that its teeth meet and its wheels are between the piers; what stops when the flue is shut or a cog is gone; the waiter's way up and down, with one stroke of the bell for each; and in six castles, that nothing else is where it stands.

`test/hoist.test.ts`: the guard and the hoist, in two of Bearbridge's heists: that he goes up only as he hangs on it, and is left up there, half a second late too.

`test/fountain.test.ts`: the pipes turned on the castle's own wall, and what they do to the fountain. `test/castleWater.test.ts`: the water's way from part to part, the wheel's place in the river, the mill's gearing, what is heard of it, what it hides, and that shutting the sluice ends all of that.

`test/machines.test.ts`: what is refused; a change that runs along a machine part by part, and back; the same on a slow phone; and that a castle which asks for none has none.

`test/clock.test.ts`: what is struck and when, heard and hidden; and in eight castles, that the clock is whole and goes, its teeth meet, its shafts stay inside the tower and clear of the beams, and its face is on a clear wall with no window behind.

`test/liftLink.test.ts`: who is asked to go up the lift's stairwell, at 200 seeds; and in five castles, Mouse's scene and all that moves one later for it, that the lift comes to nobody until she has been, comes down then and takes them up, and is still stuck if she leaves it.

`test/clockTrain.test.ts`: that Mouse is in the tower in the first round at 200 seeds; and in five castles, that its train is hers to mend once, before anybody goes past the guards, that the clock stands still from the heist's start until she has, and that it strikes then.

## High bridges (`src/castle/drawnBridges.ts`)

Every castle of a heist has them, whatever machine its recipe asks for, and no other castle: one machine for each high bridge that can have a timber middle, named *high bridge 1* and so on. A drum (the `winch`) holds the chains of its two halves (`bridge leaf`), and a lever `on a post` at either side works it. What it is for is in [WAYS.md](WAYS.md).
