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
| `rate` | how far it moves in a second: radians, one way or the other |
| `to` | for a rope, a chain or a pipe: where it comes from. `at` is its end |
| `ends`, `back` | it moves from 0 to 1 and stays: a bridge, a basin. With `back` it goes back when nothing drives it |
| `fault` | why it does not go: *missing*, *broken*, *jammed* or *shut* |

`machineRefusals` says what is wrong with a machine as written; a castle is not made with one that it refuses.

## Going (`src/machines/run.ts`)

`startMachine` gives a machine as one finds it: all that nothing stops has been going all along. Then `mend(id)`, `fail(id, fault)` and `tick(seconds)`, and to read: `stateOf` (*going*, *still*, *broken*, *shut*), `movedOf`, `speedOf` and `happenings` (*goes*, *rests*, *mended*, *fails*, *there*, *back*), numbered, for sounds.

- **A puzzle** finds the castle's machines with `machinesInPlay(castle.dressed)` (`live.ts`), and what is wrong with them with `outOfOrder(runs)`: the part, its room and its fault. It plays its own game there and calls `mend`. The machine does the rest.
- **What a machine works** is a part of the kind `works`, whose `what` names it. Whoever draws that thing reads `movedOf`, from 0 to 1.

## In a castle

The recipe's `machine` asks for one by name, or for `all` (`&machine=clock` in the address). The feature `machines` lays it as the castle is dressed (`dressed.machines`), and its view keeps it going and draws it.

**A new machine:** a file in `src/castle/machines/` with a `MachineMaker`, whose `make` gets the castle as every feature does and gives the parts, or nothing where there is no space; and one line in `makers.ts`.

Its view puts what moves in its place by hand (`placeByHand`), for the castle's objects are otherwise kept where they were built.

**A new kind of part's shape:** its geometry in `src/props/`, and one line in `src/castle/machines/drawn.ts`: an object about the part's middle, and `show(moved)`, which is called only while it moves and can be seen.

It is made after the doors, the entrances, the furniture and the garden, so it can read where all those are (`castle.made`).

## The water

Shapes in `src/props/waterWorks.ts`: a **water wheel**, a **sluice** with its windlass, a **tank** (a `basin`), an **upright pipe** and a **panel** of pipes over carved squares, one piece of which can be out of its place. All are copper (Ed, 2026-12-27: "make them pretty copper ones, maybe with a bit of green on them"), from `src/props/copperWork.ts`: runs and bends of pipe, turned collars, goose's feet to hold them, rivets, and a goose's head. The fountain is the garden's own (`isFed` in `garden.ts`); the machine draws its water, and a copper goose that sings it out.

- **Waterworks** (`waterworks.ts`, Goosemere): tank upstairs → pipe → panel in the cloister's walk → the fountain in the cloister's garden. Of 20 heists' castles 14 have all of it, one a fountain that goes by itself, and in 5 the cloister's garden is under 4 cells and has no space for one. It has no drain: with doors, barrels and wine racks, no cellar has a free wall and floor for a sluice.
- **The mill** (`mill.ts`, Bearbridge): a sluice lets the river on to a wheel 7 m across against the wall of a room on the bank. Its axle comes in and turns a **pit wheel**, whose 24 pegs turn a lantern pinion of 9 staves on an **upright shaft**; that turns the **millstones** on their frame, and works a **sack hoist** (`src/props/millWorks.ts`). `millPlace.ts` chooses the room from the plan alone, so that nothing is stood where the works are, and it has torches. Of 20 heists' castles 8 have a place for it, and 5 of those have floor for the hoist too; elsewhere the river's walls are under vaults, or the rooms are too shallow.

**The rooms they want,** to be asked for in the plan: a cloister with a garden of 3 cells by 3; beside its walk, under it, a sluice room of 4 cells by the moat with nothing stored in it; and by a river, a mill of 4 cells on the bank with one wall on the water, and two cells of river before it with nothing built over them.

## The treadwheel (`treadwheel`)

A wheel 3 m across with one of the house's guards walking in it, in the open in the gate hall, beside the line in from the gate. Its drum winds a chain that goes up over everybody's heads to a pulley on the wall over the gate, for the drawbridge, and along to a second, for the portcullis.

- **Where** (`src/castle/machines/wheelPlace.ts`): the hall's middle row, one cell to the left or right of the gate, wherever none of the castle's ways goes. In Houndsmoor's castles that is 43 of 45, and the campaign's Houndsmoor asks for it. Nothing is stood there, and no banner or chandelier hangs in its cell or in the chain's way.
- **The wheel** (`src/props/treadwheel.ts`) has spokes on one side alone, so that one sees who is in it and can get in. Its drum is on its axle and drawn with it.
- **The guard** (`wheel guard`, `src/castle/features/wheelGuard.ts`) walks as fast as it turns, by the movement `treads`, with his halberd and his lantern on the floor behind.
- **What it works** is the front gate's own: the drawbridge (`src/props/drawbridge.ts`) and both portcullises, which the entrance's stone and the doors leave out in such a castle. 1 is the bridge down and the grilles up, which is how one finds them; at 0 the bridge stands up before the arch.
- **What is solid** (`gateWorks.ts`): the wheel on its trestles, and the bridge's deck. Each grille shuts its way while it is not up, and nobody is let on to the bridge's place while it is not down. The moat can be waded, so what keeps the castle shut is the grilles.
- **Not yet:** nothing in the game shuts the gate, it makes no sound, and a guard on his round does not know that a way is shut.

## Tests

`test/castleWater.test.ts`: the water's way from part to part, and the wheel's place in the river. `test/machines.test.ts`: what is refused; a change that runs along a machine part by part, and back; the same on a slow phone; and that a castle which asks for none has none.
