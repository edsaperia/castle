# The combined castle

The whole pipeline in one castle you can walk through: `index.html`, the site's front page (`castle.html` sends older links there, address and all). A recipe and a seed become a topology, a floor plan and a terrain; `src/castle/` dresses the plan as solid stone, puts it on the land and draws it. You start outside the front gate, and the crown is in the top room.

Every visit makes another castle from the same recipe. The recipe and the seed can be set in the address: `?seed=12&floors=5&paths=3&rooms=6&symmetry=mirror&site=crag`, and so can the sky: `&season=winter&weather=snow&time=dusk`. What the address leaves out of the sky is rolled from the seed, the six times of day at equal chances. The seed shown on the page is a link to that very castle. A seed with no floor plan is passed over for the next one.

## From plan to stone

| File | What it does |
|---|---|
| `storeys.ts` | Reads the floor plan: what is at each cell of each floor, and what stands on each of its sides |
| `dressCastle.ts` | Goes through every cell of every floor and gives it its walls, piers, floor, ceiling, windows, roof |
| `halfWall.ts`, `ceilings.ts`, `stairs.ts`, `roofs.ts` | The shapes |
| `meshData.ts` | Collects the faces as plain arrays, by material |
| `daylight.ts` | Works out how much soft light reaches each corner of each room |
| `lamps.ts`, `lampsView.ts` | Where the candles, torches and fires are, and their drawing |
| `glassTiles.ts`, `glassSheet.ts` | Which stained glass is in which window, and its pictures |
| `castleLight.ts` | The shader that lights the stone |
| `shafts.ts` | Light shafts from the windows near the player |
| `cloths.ts`, `clothsView.ts` | Its flags, pennants and banners, and their drawing ([FLAGS.md](FLAGS.md)) |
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

## Light

Ed asked for a dim castle, helped by candles, where "daylight through stained glass is the brightest light". Everything that lights a stone is one of these.

- **The sky's soft light** comes in by the windows and the ways out, and spills on from room to room. How much gets to each corner of each face is worked out when the castle is made.
- **The sun or moon** shines in through the windows by the scene's one shadow map: the glass throws no shadow. What it lights takes the glass's colours from a second map, drawn once from where the sun is, with only the glass in it. So coloured light falls on floors, walls, columns and stairs in every room, for one more look-up in a picture.
- **Lamps**: chandeliers in halls, torches in corridors and on stairs, candelabra in corners, and fireplaces. About half the rooms have one. Each stone is lit by the lamps of its own room only, at most 6, worked out for each pixel. They are looked up by the room's number, which each corner carries, so 100 lamps cost no more than 6, and none shines through a wall.
- **Shafts** come from the nearest 6 windows that the light shines through, 3 on a phone, by `src/lighting/` with its pools left out.
- **Eyes** get used to the dark: indoors, light from outside counts for more under a dim sky, so that moonlight shows.
- **From outside**, the glass is dark by day, and by night the candles show through it.

**The glass** is the glazing and branching tracery of `src/props/` (docs/FURNISHINGS.md). A castle has three of its designs, one to a room. All its pictures are on one sheet, so all its windows are one material.

## Speed

- Only the rooms in sight are drawn. `sight.ts` looks out from the player's cell through each way in turn, in plan, whichever way the head is turned. The outside and the land are drawn only when a way out is in front of the player. The windows are not seen through.
- Each room is one mesh for each material, and the outside is patches of 14 units.
- The sky's light in the rooms is worked out once, for each corner of each face, so that it costs nothing to draw.
- Shadows are drawn once for each castle.
- Lamps of one kind are drawn all at once: the nearest 3 in full, and the rest in a far simpler shape.
- While the player stands still, only 24 pictures a second are drawn, for the flames, the cloths and the dust.
- If pictures come slowly, they are drawn with fewer pixels, as on `walk.html`.

## Known limits

- The page stands still while a castle is made: about 5 s for the first on the build machine and 3 s for the next. Half of the first is painting stone and glass.
- Lamps throw no shadows.
- Light through two windows in a row takes the colours of the first only.
- `sight.ts` thinks in plan, so it draws some rooms that a floor hides.
- Doors in the open that are more than 18 units off, or on another side, look dark inside.
