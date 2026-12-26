# Iron railings and gates outside

Outside areas are partly walled with tall iron railings, with tall gates in them (Ed, 2026-12-26: "outside areas can have walls that are (partly or fully) fences with gates in them (tall metal ones)"). The player sees through railings and can't pass them. Every gate in them stands open, for each is on a way through.

| File | What it does |
|---|---|
| `src/doorFitting.ts` | `RAILINGS`, their sizes, and `fitRailings`, how many bars a bay has |
| `src/props/railings.ts` | The shapes: a bay of railings, by itself or filling an arch; a post; a bay of stone |
| `src/castle/railings.ts` | Where they go in a castle, as plain data |

## Sizes

In grid units, 2 m each.

| Piece | Size |
|---|---|
| Railings | 1.7 high (3.4 m) to the points of their spears; a bar about every 0.075 |
| Post | carved stone, 0.2 square and 1.9 high, with a pointed cap |
| Low base | 0.4 high and 0.15 thick |
| Stone bay | 1.55 high |
| Forecourt gates | two leaves in a bay of 1.707, 1.4 high at the posts and 1.85 in the middle |
| Gates across a court | the same, in a way 1.2 wide between posts, 1.8 high in the middle |
| In an arch | 1.207 wide and 1.66 high, a little narrower than an arcade, to cover the feet of the corridor's shafts |

## Where they are

- **Forecourts.** Two castles in three have the land before each gate railed in: five cells wide and three deep, about 17 by 10 m, with a post at every corner of the grid and tall gates on the paved way. The road up to the gate begins just outside them. The rails meet the castle's own wall at both ends, and go round a gatehouse. There are none before a porch, whose steps go down there, or before a moat ([ENTRANCES.md](ENTRANCES.md)).
- **Round courts.** Three courts in five have railings in arches where a corridor runs beside them, in place of the wall. They are openings of `Storeys` (`railing` and `railingOnBase`), like the grilles in [DOORS.md](DOORS.md), so `sight.ts` sees through them both ways and light comes in by them. Such a court has no lowered portcullis besides.
- **Across courts.** Where a court is one cell wide between two walls, tall gates may stand open across it, at least 12 m from any others. They open to whichever side leaves the doors in its walls free; where neither does, there are none, so only about one castle in three has them.

Each forecourt and each court has one of three **styles**: *iron* from the ground, *on a base*, a low stone wall, or *alternate*, with every other bay of stone.

## The land

The land is made on another thread from the stone, so `forecourtsOf` works from the plan's ground floor and the seed alone, and both threads find the same forecourts. `layGround` makes the land level under them, as it does under the castle.

## Known limits

- They throw no shadows, like the furnishings and the doors.
- Each bay takes one light, shaded with the stone round it (`skyShade.ts`).
- The curtain wall itself is always stone: it is solid, and the wall-walk stands on it.
