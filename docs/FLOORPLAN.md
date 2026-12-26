# Topology to floor plan

The second stage of the [generator](GENERATOR.md): a recipe's [topology](TOPOLOGY.md), a seed and a footprint go in, and a castle laid out on the sketch grid comes out, floor by floor. `floorplan.html` draws it as plain blocks; `floorplan.html?seed=12` opens a given seed. The code is `src/floorplan/`, plain data with no Three.js; the drawing is `src/render/floorPlanBlocks.ts` and `floorPlanView.ts`.

## What comes out (`floorPlan.ts`)

- **floors**: the cut of every grid square, and the cells that are solid masonry. A cell has the same cuts on every floor, so walls stand on walls.
- **rooms**: groups of cells, each with its kind, its floor, how many floors high it is, whether it is open to the sky, and the topology place or connection it stands for.
- **openings**: every way through a shared edge. `open` is inside one room, `arcade` joins two stretches of corridor, and `doorway` is any other. An edge with no opening is a wall. Edges of 0.5 never have one.
- **stairs**: a spiral stair in an octagon, or a straight one over two tilted squares. Each joins one floor to the next.
- **gate**, **crown** and **routes**: the front gate's edge and the way in, the middle of the top room, and for each of the topology's paths the cells it walks through from the gate to the crown.

The footprint is a disc of radius 24 units unless another is asked for (22 to 32). Everything is centred on (0, 0).

## The grid as a lattice (`lattice.ts`)

Main and gap cells together are a plain square lattice turned by 45°, and two cells next to each other share exactly one grid square, whose cut is the edge between them. So a castle can be laid out on squares. Any cell becomes an octagon tower by changing the four cuts round it, as long as no two octagons are next to each other. Two octagons diagonally next to each other share an edge of 1.

## How it is made

`createFloorPlan.ts` tries with random choices from the seed. If a try reaches a dead end, or no route passes over another where one could, it tries again with the next choices.

1. **The castle's parts** (`layOut.ts`). A curtain wall one cell thick, near square, with octagon towers at its corners, along its sides and either side of the gate. The gate hall is behind the gate, two floors high from 3 floors up. With 7 or 8 paths the gate hall is wider and the top room longer, so that there is a way in for each. The keep stands round the top room, sized for what has to fit on its top floor, with a lower step round it. From 5 paths the keep is larger, and may stand over the ranges at its sides, or its corridors would spill out over long bridges. Lower ranges stand against the curtain wall. Courts are what is left between.
2. **Stairs**, one for each path and climb, chosen floor by floor just before that floor's corridors. If a floor cannot be finished with them, others are tried, and then the floor below is laid out again. They like the outside corners of what is built, and to stand on another stair's tower. On the ground floor and the top floor they stand round the gate hall and the top room in the paths' own order. Otherwise a link between two paths could shut a third one in.
3. **Corridors**, floor by floor (`corridors.ts`). All the paths' corridors on a floor are found at once: they may overlap at first, and shared cells get dearer each round until none are shared. Running beside another corridor costs a little more too, which leaves space between them for rooms. This is how circuit boards are routed ("negotiated congestion").
4. **Junctions, links and side rooms** then hang on those corridors. A junction takes its place on its path's corridor when something needs it, in the topology's order.
5. **The castle's own rooms** (`fillIn.ts`) fill whatever is built and still empty: a great hall, chambers, tower rooms and the wall-walk. Ground that is not built on becomes courts. Each is given one way in, never through the top room, so these rooms add places to explore and no new way round. A part of a floor that nothing reaches gets a stair of its own.

A corridor over open air is a **bridge**; one on top of the curtain wall is part of the **wall-walk**.

## When no castle is found

The generator counts its corridor searches and stops after 20,000 for one castle, about 4 seconds on the build machine. It counts work rather than time, so a castle comes out the same on a slow phone. It then throws `NoFloorPlan`, whose message says to try another seed, or fewer paths or other rooms. This is rare, and only with many paths: see the pull request for the measured rates.

## Promises, each tested

- Every room can be reached from the gate.
- The number of separate routes from the gate hall to the top room is exactly what the recipe asks for. It is counted on the plan by a maximum flow, cell by cell and again room by room.
- Without symmetry, the plan joins the places the topology joins, and no others.
- With 2 or more paths and 3 or more floors, one route passes straight above another somewhere. With mirror symmetry this needs 4 or more paths (below).
- A mirrored recipe's plan is its own mirror image.

## The mirror

The mirror line is the diagonal x = y, through the gate. The grid mirrors across its axes and its diagonals, and long straight walls follow the diagonals, so this puts the gate in the middle of a straight wall. Half the castle is laid out and the other half is its image.

- **A route cannot cross the mirror line**, because it would meet its own mirror image there. So with 2 or 3 mirrored paths there is one route on each side (and one along the line), and none of them can pass over another. That is geometry, not a limit of the generator.
- The middle path of an odd number runs along the line itself, so its rooms and stairs stand in a row there.
- A room of the castle's own that lies across the line can have a door on each side. It then joins the two halves, which the topology does not show. The number of separate routes stays the same.

## Known limits

- Most cells are chambers, and many are small. A default castle has over 300 rooms and corridors, counting each stretch of corridor.
- There are no roofs, and towers do not yet rise over what is beside them.
- Floors of the curtain wall under its wall-walk are solid.
- Recipes with 7 or 8 paths and no symmetry can take a second or more, and are sometimes refused.
