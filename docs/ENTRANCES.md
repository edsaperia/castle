# The castle's entrances

Ed, 2026-12-26: "The entrance to the castle seems strangely flat, any ideas here?" Offered four ideas, he chose all four, for each castle's seed to pick what suits it. The gatehouse and the porch are here; the moat, the barbican and the approach follow.

`src/castle/entrances.ts` works out what stands before each gate, as plain data, from the finished floor plan alone. So the thread that makes the stone and the one that makes the land agree without a word between them. `entranceStone.ts` cuts the stone. Everything is in a gate's own frame: `along` the wall, `out` from it, and 0, 0 in the middle of the gate's edge.

## Which kind

`entrance` in the recipe, `?entrance=` in the address and *Entrance* in the form:

| Value | What it is |
|---|---|
| `any` | The seed decides; the demo asks for this |
| `gatehouse` | Two round towers forward of the wall, with a vaulted passage between them |
| `porch` | A tall carved porch at the head of a wide flight of steps |
| `plain` | A gate in the flat wall; what a recipe that says nothing gets, so old recipes mean what they did |

With `any`, a castle on a crag or by a gorge, or behind two rings, is a fortress and always has a gatehouse. Of the others 28% have a porch, or 55% if they are symmetric, for those read as palaces. All of a castle's gates have the same kind, and the front one is the largest.

## Sizes

In grid units, 2 m each. The second number is for gates other than the front one.

| Gatehouse | |
|---|---|
| Passage | 1.8 wide, 2.6 high, 3 (2.4) long, under a ribbed pointed vault |
| Front arch | 1.5 wide, 2.35 high, stepped in three orders |
| Block over the passage | 1.6 lower than the storeys at the gate, from 3.4 to 5.2 high (0.3 lower) |
| Towers | 2.3 (1.9) across, 2.6 (2.16) at the foot, and 1.7 (1.1) higher than the block |

| Porch | |
|---|---|
| Porch | 3.5 wide, 2.3 deep, 5.3 (4.7) to the top of its gable |
| Front arch | 1.9 wide, 2.95 high, stepped in four orders |
| Steps | 10 (8) of 0.16, each 0.3 deep, 6 (4.8) wide |

- **Machicolations:** the battlements of the towers and the block stand out 0.27 on small stones, with dark holes between them.
- **A gatehouse's towers** have pointed roofs inside their battlements in 55% of castles, at the front gate only.
- **The doors** stand straight out along the passage's walls. One portcullis hangs in the gate's own arch as before, and another in the front arch. A porch has no portcullis, and its doors open as the castle's others do.
- **The two torches of each gate** light the passage, or stand either side of the porch's door.

## The wall behind

- A gate is either in a straight wall, or in the face of an octagon with the walls 0.35 further back on both sides (`back`). The stone goes back to the wall in either case, and round the octagon.
- **No window** is behind a gatehouse or a porch, and no ivy, arrow slit or banner (`wallCoveredTo`).
- **The sky's light** is worked out with the entrance in it (`fillsStorey`), so a passage is dark.
- No grass stands under it (`isUnderEntrance`).

## The ground

The steps need lower ground at their foot. `groundFall` says how far the land falls before a porch: by 1.6 (1.28), beginning 1.2 before the steps do, so that it is always under them. The low ground is 12 wide and 7 deep, and runs out into the land over 7 more. `ground.ts` takes it from the levelled land.

The player starts 10 out from a gatehouse and 11.5 from a porch, which is on the paving at the foot of its steps.

## Known limits

- The gatehouse's rooms are solid: its slits lead nowhere, and nobody can go up its towers.
- The blueprint doesn't show entrances.
