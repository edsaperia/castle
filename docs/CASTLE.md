# The combined castle

The whole pipeline in one castle you can walk through: `castle.html`. A recipe and a seed become a topology, a floor plan and a terrain; `src/castle/` dresses the plan as solid stone, puts it on the land and draws it. You start outside the front gate, and the crown is in the top room.

Every visit makes another castle from the same recipe. The recipe and the seed can be set in the address: `castle.html?seed=12&floors=5&paths=3&rooms=6&symmetry=mirror&site=crag`. The seed shown on the page is a link to that very castle. A seed with no floor plan is passed over for the next one.

## From plan to stone

| File | What it does |
|---|---|
| `storeys.ts` | Reads the floor plan: what is at each cell of each floor, and what stands on each of its sides |
| `dressCastle.ts` | Goes through every cell of every floor and gives it its walls, piers, floor, ceiling, windows, roof |
| `halfWall.ts`, `ceilings.ts`, `stairs.ts`, `roofs.ts` | The shapes |
| `meshData.ts` | Collects the faces as plain arrays, by material |
| `daylight.ts` | Works out how much of the sky's light reaches each corner of each room |
| `sight.ts` | Which rooms can be seen from a place |
| `ground.ts` | Turns the land so that the gate faces the easiest way up, and levels it under the walls |
| `createCastle.ts` | All of that together, with the player's level and starting place |
| `castleView.ts`, `castleMaterials.ts` | The drawing |

It reads the floor plan only through what `FloorPlan` promises.

## Rules it follows

- **Half a wall to each cell** (Ed's ruling A3). Each cell draws its own half, 0.12 thick, of every wall round it. Open air has cells too, and they draw the outer halves. So the same code makes the inside and the outside, and every wall is 0.24 (48 cm) thick.
- **A pier at every corner where walls meet.** It covers the walls' ends, and carries the vault's ribs. Where a wall just runs straight on there is none, unless it carries a rib.
- **One agreed arch for each shared edge.** Its size comes only from the edge's length and what kind of way it is (`wayThrough` in `measures.ts`), so both halves always match. Vaults that are open to each other meet along the same arch.
- **Beside an octagon**, a cell has one side pushed in and a corner of 45°. Its vault is the plain square one, cut short there, and an arcade next to such a corner is narrower.
- **The top room is two floors high.** Nothing stands over it. Roofs beside it stay low, so it has windows all round.
- **Towers:** an octagon that stands out from what is beside it rises a bare storey or two over the roofs, to a battlement and a spire. Tower and turret roofs flare at the foot, as in the Holyrood painting.
- **Roofs** rise from every free edge of a stretch of roof, up to 1.8, and so make their own hips and valleys.
- **What has nothing under it**, a bridge or an overhanging room, stands on round arches and on piers down to the first thing that can carry them.

## Speed

- Only the rooms in sight are drawn. `sight.ts` looks out from the player's cell through each way in turn, in plan, whichever way the head is turned. The outside and the land are drawn only when some of the outside is in sight. The windows are not seen through.
- Each room is one mesh for each material, and the outside is patches of 14 units.
- The sky's light in the rooms is worked out once, for each corner of each face, so that it costs nothing to draw.
- Shadows are drawn once for each castle.
- If pictures come slowly, they are drawn with fewer pixels, as on `walk.html`.

## Known limits

- The page stands still while a castle is made: about 1.5 s on the build machine.
- `sight.ts` thinks in plan, so it draws some rooms that a floor hides.
- Doors in the open that are more than 18 units off, or on another side, look dark inside.

## Light

In progress: stained glass, light shafts and pools, candles, and a random sky at each visit.
